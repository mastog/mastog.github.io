// Reads a public Steam profile's Achievement Sets and works out which games have a finished
// base set, and what has been added to them since. Every endpoint used here is public: no key.
// Shared by the daily sync (scripts/sync-steam.mjs) and the on-demand check (api/steam-achievements.js).

const API = 'https://api.steampowered.com'
const CDN = 'https://shared.fastly.steamstatic.com/store_item_assets'
const ICONS = 'https://shared.fastly.steamstatic.com/community_assets/images/apps'
const LANGUAGE = 'schinese'
const CONCURRENCY = 12
const MAX_MISSING_LISTED = 12

async function get(url, as = 'json') {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
      if (res.ok) return await res[as]()
      throw new Error(`HTTP ${res.status}`)
    } catch (error) {
      if (attempt >= 2) throw new Error(`${new URL(url).pathname}: ${error.message}`)
      await new Promise(resolve => setTimeout(resolve, 400 * 3 ** attempt))
    }
  }
}

async function mapLimit(items, fn) {
  const results = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  return results
}

const player = (method, params) =>
  get(`${API}/IPlayerService/${method}/v1/?${new URLSearchParams(params)}`).then(r => r.response ?? {})

async function storeItems(appids) {
  if (appids.length === 0) return new Map()
  const input = {
    ids: appids.map(appid => ({ appid })),
    context: { language: LANGUAGE, country_code: 'CN' },
    data_request: { include_assets: true, include_release: true },
  }
  const data = await get(
    `${API}/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`,
  )
  return new Map((data.response?.store_items ?? []).map(item => [item.appid, item]))
}

// Finishing a game means having played it recently, so the profile's recent games find new ones.
// steamcommunity.com turns away most servers (HTTP 429), so a Web API key, when set, is used instead
// to list the whole library.
async function discover(steamid) {
  const key = process.env.STEAM_API_KEY
  if (key) {
    const params = new URLSearchParams({ key, steamid, include_played_free_games: 'true' })
    const owned = await get(`${API}/IPlayerService/GetOwnedGames/v1/?${params}`)
    return (owned.response?.games ?? []).filter(g => g.playtime_forever > 0).map(g => g.appid)
  }
  const xml = await get(`https://steamcommunity.com/profiles/${steamid}/?xml=1`, 'text')
  return [...xml.matchAll(/<gameLink><!\[CDATA\[[^\]]*\/app\/(\d+)/g)].map(m => Number(m[1]))
}

const inPlay = group =>
  group.ispublic && !group.developeronly && !group.archived && group.completion_achievements > 0

// Some games leave the base set empty and sort their achievements into sets of their own;
// together those sets are the base game. DLC sets never are.
function baseSets(groups) {
  const all = (groups ?? []).filter(inPlay)
  const base = all.filter(g => (g.groupid ?? 0) === 0)
  return new Set((base.length ? base : all.filter(g => !g.dlcappid)).map(g => g.groupid ?? 0))
}

async function isFinished(appid, user) {
  const groups = user.groups ?? []
  const base = groups.find(g => (g.groupid ?? 0) === 0)
  if (base?.is_completed) return true
  const completed = new Set(groups.filter(g => g.is_completed).map(g => g.groupid ?? 0))
  if (base?.completed_achievements || completed.size === 0) return false
  const schema = await player('GetGameAchievements', { appid, language: LANGUAGE })
  const needed = [...baseSets(schema.groups)]
  return needed.length > 0 && needed.every(id => completed.has(id))
}

const isPending = set => !set.completed || set.done < set.total

// Changes whenever the game's achievements, the player's unlocks or the DLC they own change.
function fingerprint(user) {
  const unlocked = (user.achievements ?? []).filter(a => a.unlocked).length
  const owned = (user.groups ?? []).filter(g => g.is_achievable).map(g => g.groupid ?? 0)
  return [user.schema_hash, unlocked, ...owned].join('-')
}

async function readGame(appid, user, previous, today) {
  const schema = await player('GetGameAchievements', { appid, language: LANGUAGE })
  const unlocked = new Set((user.achievements ?? []).filter(a => a.unlocked).map(a => a.internal_key))
  const progress = new Map((user.groups ?? []).map(g => [g.groupid ?? 0, g]))
  const groups = (schema.groups ?? [])
    .filter(inPlay)
    .sort((a, b) => a.groupid - b.groupid)

  const items = await storeItems([appid, ...groups.map(g => g.dlcappid).filter(Boolean)])
  const app = items.get(appid)
  const assets = app?.assets
  const capsule = assets?.library_capsule
  const before = new Map((previous?.sets ?? []).map(s => [s.id, s]))

  const sets = groups.map(group => {
    const mine = progress.get(group.groupid)
    const old = before.get(group.groupid)
    // Counted one by one: Steam's own per-set totals lag behind when achievements move between sets.
    const members = schema.achievements.filter(a => (a.groupid ?? 0) === group.groupid && !a.archived)
    const locked = members.filter(a => !unlocked.has(a.internal_key))
    const set = {
      id: group.groupid,
      name: (group.localized_name || items.get(group.dlcappid)?.name || '').trim(),
      dlc: group.dlcappid || null,
      total: members.length,
      done: members.length - locked.length,
      completed: Boolean(mine?.is_completed) || locked.length === 0,
      owned: Boolean(mine?.is_achievable),
      since: null,
      missing: [],
    }
    if (!isPending(set)) return set

    // When it was added: the day we first saw it, or the DLC's release for a set that predates our records.
    const grew = previous && (!old || old.total < set.total)
    const released = items.get(group.dlcappid)?.release?.steam_release_date
    set.since = grew
      ? today
      : old?.since ?? (released && !set.completed ? new Date(released * 1000).toISOString().slice(0, 10) : null)
    if (locked.length <= MAX_MISSING_LISTED) {
      set.missing = locked.map(a => ({
        name: a.localized_name,
        desc: a.hidden ? '' : a.localized_desc ?? '',
        icon: `${ICONS}/${appid}/${a.icon_gray || a.icon}`,
      }))
    }
    return set
  })

  // The hardest base achievement says how rare finishing this game is.
  const base = baseSets(schema.groups)
  const rarest = schema.achievements
    .filter(a => base.has(a.groupid ?? 0) && !a.archived && unlocked.has(a.internal_key))
    .map(a => ({ name: a.localized_name, percent: Number(a.player_percent_unlocked) }))
    .sort((a, b) => a.percent - b.percent)[0]

  const completedAt =
    Math.max(0, ...[...base].map(id => progress.get(id)?.time_completed ?? 0)) || previous?.completedAt
  return {
    appid,
    name: app?.name ?? previous?.name ?? `App ${appid}`,
    // Adult-only games come without the field, though the cover is there at its usual address.
    cover: capsule
      ? `${CDN}/${assets.asset_url_format.replace('${FILENAME}', capsule)}`
      : `${CDN}/steam/apps/${appid}/library_600x900.jpg`,
    completedAt,
    rarest: rarest ?? null,
    state: fingerprint(user),
    sets,
  }
}

/**
 * Without a key Steam won't list a library, so the snapshot remembers the games it can see that are
 * not finished yet (`watching`) and every check looks at all of them. Games hidden on the profile
 * answer with nothing and are never written down; `extra` brings them in once they are public.
 * @param {{ steamid: string, games: any[], watching?: number[] }} snapshot the last known state
 * @param {number[]} extra more app ids to look at
 */
export async function checkSteam(snapshot, extra = []) {
  const { steamid } = snapshot
  const known = new Map(snapshot.games.map(g => [g.appid, g]))
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  let failed = 0

  // Not finding new games is no reason to doubt the ones checked, so it does not count as failed.
  const recent = await discover(steamid).catch(error => {
    console.error('[steam] finding games', error.message)
    return []
  })
  const appids = [...new Set([...known.keys(), ...(snapshot.watching ?? []), ...recent, ...extra])]
  const watching = []

  const games = await mapLimit(appids, async appid => {
    const previous = known.get(appid)
    try {
      const user = await player('GetUserAchievements', { steamid, appid })
      if (previous?.state === fingerprint(user)) return previous
      // Steam keeps a finished set finished when achievements are added to it; a game we already
      // list stays listed either way, so whatever is missing shows up as something to go back for.
      const finished = await isFinished(appid, user)
      if (!finished && !(previous && user.groups?.length)) {
        if (user.groups?.length) watching.push(appid)
        return previous
      }
      return await readGame(appid, user, previous, today)
    } catch (error) {
      console.error(`[steam] ${appid}`, error.message)
      failed++
      if (!previous && snapshot.watching?.includes(appid)) watching.push(appid)
      return previous
    }
  })

  if (failed > appids.length / 2) throw new Error('Steam is not answering')
  return {
    steamid,
    checkedAt: now.toISOString(),
    failed,
    games: games.filter(Boolean).sort((a, b) => b.completedAt - a.completedAt),
    watching: watching.sort((a, b) => a - b),
  }
}
