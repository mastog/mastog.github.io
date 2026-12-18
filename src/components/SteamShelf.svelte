<script lang="ts">
import { onMount } from 'svelte'

interface Achievement {
  name: string
  desc: string
  icon: string
}
interface AchievementSet {
  id: number
  name: string
  dlc: number | null
  total: number
  done: number
  completed: boolean
  owned: boolean
  since: string | null
  missing: Achievement[]
}
interface Game {
  appid: number
  name: string
  cover: string | null
  completedAt: number
  rarest: { name: string; percent: number } | null
  sets: AchievementSet[]
}
interface Snapshot {
  steamid: string
  checkedAt: string
  failed?: number
  games: Game[]
}

const ENDPOINT = '/api/steam-achievements'
const STORE = 'steam-achievements'
// One fixed zone, so the server-rendered dates and years match the ones in every browser.
const timeZone = 'Europe/London'

let { snapshot }: { snapshot: Snapshot } = $props()

let data = $state.raw(snapshot)
let status: 'idle' | 'checking' = $state('idle')
let message = $state('')
let open: Record<number, boolean> = $state({})
let active: Record<string, number> = $state({})

const dayFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone })
const timeFormat = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone,
})
const yearFormat = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone })

const left = (set: AchievementSet) => set.total - set.done
const pendingSets = (game: Game) => game.sets.filter(set => left(set) > 0)
const ownedLeft = (game: Game) =>
  pendingSets(game)
    .filter(set => set.owned)
    .reduce((sum, set) => sum + left(set), 0)
const latestChange = (game: Game) =>
  pendingSets(game).reduce((latest, set) => ((set.since ?? '') > latest ? set.since! : latest), '')

const setName = (set: AchievementSet) => (set.id === 0 ? '基础合集' : set.name || '新成就合集')

const quoted = (name: string) => (name.includes('《') ? name : `「${name}」`)

function reason(game: Game) {
  const sets = pendingSets(game)
  if (sets.length > 1) return `${sets.length} 个合集还没完成`
  const [set] = sets
  if (set.id === 0) return `基础合集完成后又加了 ${left(set)} 个成就`
  if (!set.owned) return `新 DLC ${quoted(setName(set))}，还没入手`
  return `${set.dlc ? '新 DLC ' : '更新'}${quoted(setName(set))}`
}

const pending = $derived(
  data.games
    .filter(game => pendingSets(game).length > 0)
    .sort(
      (a, b) =>
        latestChange(b).localeCompare(latestChange(a)) || ownedLeft(a) - ownedLeft(b),
    ),
)

const shelves = $derived.by(() => {
  const years = new Map<string, Game[]>()
  for (const game of data.games) {
    const year = yearFormat.format(game.completedAt * 1000)
    years.set(year, [...(years.get(year) ?? []), game])
  }
  return [...years].map(([year, games]) => ({
    year,
    games,
    shown: games.find(game => game.appid === active[year]) ?? games[0],
  }))
})
const longest = $derived(Math.max(...shelves.map(shelf => shelf.games.length)))

const achievementsUrl = (appid: number) =>
  `https://steamcommunity.com/profiles/${data.steamid}/stats/${appid}/achievements/`

function describeChange(before: Snapshot, after: Snapshot) {
  const known = new Map(before.games.map(game => [game.appid, game]))
  const finished = after.games.filter(game => !known.has(game.appid))
  const grown = after.games.filter(game => {
    const old = known.get(game.appid)
    if (!old) return false
    const total = (g: Game) => g.sets.reduce((sum, set) => sum + set.total, 0)
    return total(game) > total(old)
  })
  const parts = []
  if (finished.length) parts.push(`新增全成就：${finished.map(g => g.name).join('、')}`)
  if (grown.length) parts.push(`加了新成就：${grown.map(g => g.name).join('、')}`)
  if (after.failed) parts.push(`有 ${after.failed} 项没查到，沿用上次的结果`)
  return parts.join('。') || '查完了，没有变化'
}

function accept(next: Snapshot) {
  if (!next?.games?.length || next.checkedAt <= data.checkedAt) return
  data = next
  try {
    localStorage.setItem(STORE, JSON.stringify(next))
  } catch {}
}

async function load(url: string): Promise<Snapshot> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

async function check() {
  if (status === 'checking') return
  status = 'checking'
  message = ''
  try {
    const before = data
    const next = await load(`${ENDPOINT}?fresh=1`)
    accept(next)
    message = describeChange(before, next)
  } catch {
    message = '没能连上 Steam，下面是上次的结果，过一会儿再试'
  }
  status = 'idle'
}

function pick(event: MouseEvent, year: string, shown: Game, game: Game) {
  // With a finger there is no hover: the first tap pulls the game out, the second one opens it.
  const touch = (event as PointerEvent).pointerType === 'touch'
  if (touch && shown.appid !== game.appid) event.preventDefault()
  active[year] = game.appid
}

onMount(() => {
  try {
    accept(JSON.parse(localStorage.getItem(STORE) ?? 'null'))
  } catch {}
  load(ENDPOINT).then(accept, () => {})
})
</script>

<section class="steam" aria-labelledby="steam-title">
  <header>
    <div>
      <h2 id="steam-title">全成就游戏</h2>
      <p class="intro">在 Steam 上完成了基础合集的 {data.games.length} 款游戏</p>
    </div>
    <div class="check">
      <button class="btn-regular" type="button" onclick={check} disabled={status === 'checking'}>
        <svg class:spin={status === 'checking'} viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z" />
        </svg>
        {status === 'checking' ? '正在查询' : '立即查询'}
      </button>
      <p class="status" role="status">{message || `${timeFormat.format(new Date(data.checkedAt))} 查过`}</p>
    </div>
  </header>

  {#if pending.length}
    <div class="pending">
      <h3>又有新成就可以补了</h3>
      <ul>
        {#each pending as game (game.appid)}
          {@const sets = pendingSets(game)}
          {@const missing = ownedLeft(game)}
          <li>
            <button
              class="row"
              type="button"
              aria-expanded={Boolean(open[game.appid])}
              aria-controls={`steam-${game.appid}`}
              onclick={() => (open[game.appid] = !open[game.appid])}
            >
              {#if game.cover}<img class="thumb" src={game.cover} alt="" width="300" height="450" loading="lazy" />{:else}<span class="thumb"></span>{/if}
              <span class="what">
                <span class="name">{game.name}</span>
                <span class="reason">{reason(game)}</span>
              </span>
              <span class="left">{missing ? `还差 ${missing} 个` : '未入手'}</span>
              <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" /></svg>
            </button>
            <div class="fold" class:open={open[game.appid]} id={`steam-${game.appid}`}>
              <div class="fold-inner">
                {#each sets as set (set.id)}
                  <div class="set" class:dlc={set.dlc} class:unowned={!set.owned}>
                    <div class="set-head">
                      <span class="set-name">{setName(set)}</span>
                      {#if set.since}
                        <span class="set-note">{dayFormat.format(new Date(set.since))}{set.dlc ? '上线' : '新增'}</span>
                      {/if}
                      <span class="set-count">{set.owned ? `${set.done} / ${set.total}` : `未入手，共 ${set.total} 个`}</span>
                    </div>
                    <div class="bar" class:ticks={set.total <= 40} style={`--total:${set.total};--done:${set.done}`}></div>
                    {#if set.owned && set.missing.length}
                      <ul class="missing">
                        {#each set.missing as achievement}
                          <li>
                            <img src={achievement.icon} alt="" width="64" height="64" loading="lazy" />
                            <span><b>{achievement.name}</b><small>{achievement.desc || '隐藏成就'}</small></span>
                          </li>
                        {/each}
                      </ul>
                    {/if}
                  </div>
                {/each}
                <a class="out" href={achievementsUrl(game.appid)} target="_blank" rel="noopener">在 Steam 查看全部成就</a>
              </div>
            </div>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  <div class="shelves" style={`--longest:${longest}`}>
    {#each shelves as { year, games, shown } (year)}
      <section class="shelf" class:short={games.length <= longest / 2} style={`--games:${games.length}`} aria-label={`${year} 年完成`}>
        <ul class="row-of-games">
          {#each games as game (game.appid)}
            <li class:pulled={game.appid === shown.appid}>
              <a
                href={achievementsUrl(game.appid)}
                target="_blank"
                rel="noopener"
                aria-label={game.name}
                onpointerenter={event => event.pointerType === 'mouse' && (active[year] = game.appid)}
                onfocus={event => event.currentTarget.matches(':focus-visible') && (active[year] = game.appid)}
                onclick={event => pick(event, year, shown, game)}
              >
                {#if game.cover}
                  <img src={game.cover} alt="" width="300" height="450" loading="lazy" draggable="false" />
                {:else}
                  <span class="no-cover">{game.name}</span>
                {/if}
                {#if pendingSets(game).length}<i class="bookmark"></i>{/if}
              </a>
            </li>
          {/each}
        </ul>
        <div class="edge">
          <span class="year">{year}</span>
          <span class="count">{games.length} 款</span>
          <span class="shown">
            <b>{shown.name}</b>
            <span>{dayFormat.format(shown.completedAt * 1000)}完成</span>
            {#if shown.rarest}
              <span>最稀有的成就「{shown.rarest.name}」，{shown.rarest.percent}% 的玩家拿到</span>
            {/if}
          </span>
        </div>
      </section>
    {/each}
  </div>
</section>

<style>
  .steam {
    --dlc: oklch(0.68 0.14 calc(var(--hue) + 55));
    --ink: oklch(0.28 0.02 var(--hue));
    --ink-soft: oklch(0.5 0.02 var(--hue));
    /* Set in from the page like the credits quote below it: the same rule, the same indent. */
    position: relative;
    margin: 2.25rem 0 2.5rem;
    padding-left: 1.25rem;
    color: var(--ink);
  }
  .steam::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 0.25rem;
    border-radius: 9999px;
    background: var(--btn-regular-bg);
    transition: background-color 0.15s;
  }
  :global(:root.dark) .steam {
    --dlc: oklch(0.75 0.12 calc(var(--hue) + 55));
    --ink: oklch(0.92 0.01 var(--hue));
    --ink-soft: oklch(0.7 0.02 var(--hue));
  }
  ul { list-style: none; margin: 0; padding: 0; }
  p { margin: 0; }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem 1.5rem;
  }
  h2 {
    font-size: 1.5rem;
    line-height: 2rem;
    font-weight: 700;
  }
  .intro, .status { color: var(--ink-soft); font-size: 0.875rem; line-height: 1.5rem; }
  .check { display: flex; flex-direction: row-reverse; align-items: center; gap: 0.875rem; }
  .check button {
    flex: none;
    gap: 0.375rem;
    height: 2.25rem;
    padding: 0 0.875rem 0 0.625rem;
    border-radius: 0.5rem;
    font-size: 0.875rem;
    font-weight: 700;
  }
  .check button:disabled { cursor: progress; }
  .check svg { width: 1.125rem; height: 1.125rem; }
  .spin { animation: spin 0.9s linear infinite; }
  @keyframes spin { to { transform: rotate(1turn); } }

  .pending {
    margin-top: 1.25rem;
    padding: 1rem 0.5rem 0.5rem;
    border-radius: 0.75rem;
    background: var(--btn-card-bg-hover);
  }
  h3 { padding: 0 0.75rem 0.375rem; font-size: 1rem; font-weight: 700; }
  .row {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    width: 100%;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    text-align: left;
    transition: background-color 0.15s;
  }
  .row:hover { background: var(--btn-plain-bg-hover); }
  .thumb {
    flex: none;
    width: 2.5rem;
    height: 3.75rem;
    border-radius: 0.25rem;
    object-fit: cover;
    background: var(--btn-regular-bg);
  }
  .what { flex: 1; min-width: 0; display: grid; gap: 0.125rem; }
  .name { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .reason { font-size: 0.875rem; color: var(--ink-soft); }
  .left { flex: none; font-size: 0.875rem; font-weight: 700; color: var(--btn-content); }
  .chevron { flex: none; width: 1.25rem; height: 1.25rem; color: var(--ink-soft); transition: transform 0.25s; }
  .row[aria-expanded='true'] .chevron { transform: rotate(180deg); }

  .fold { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0.3s; }
  .fold.open { grid-template-rows: 1fr; visibility: visible; }
  .fold-inner { overflow: hidden; padding: 0 0.75rem 0 4.125rem; }
  .set { --fill: var(--primary); padding: 0.375rem 0 0.875rem; }
  .set.dlc { --fill: var(--dlc); }
  .set-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.75rem; font-size: 0.875rem; line-height: 1.5rem; }
  .set-name { font-weight: 700; }
  .set-note, .set-count { color: var(--ink-soft); }
  .set-count { margin-left: auto; font-variant-numeric: tabular-nums; }
  .bar {
    height: 0.375rem;
    margin-top: 0.25rem;
    border-radius: 0.1875rem;
    background: linear-gradient(to right, var(--fill) calc(100% * var(--done) / var(--total)), var(--btn-regular-bg-active) 0);
  }
  /* One segment per achievement while they are few enough to tell apart. */
  .bar.ticks {
    --step: calc((100% + 2px) / var(--total));
    mask: linear-gradient(to right, #000 calc(100% - 2px), transparent 0) 0 0 / var(--step) 100%;
  }
  .unowned .set-name { color: var(--ink-soft); }
  .missing {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
    gap: 0.625rem 1.25rem;
    margin-top: 0.75rem;
  }
  .missing li { display: flex; gap: 0.625rem; align-items: center; min-width: 0; }
  .missing img { flex: none; width: 2.5rem; height: 2.5rem; border-radius: 0.25rem; }
  .missing span { min-width: 0; display: grid; font-size: 0.875rem; line-height: 1.25rem; }
  .missing small { font-size: 0.8125rem; color: var(--ink-soft); }
  .out {
    display: inline-block;
    margin-bottom: 0.875rem;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--btn-content);
    text-decoration: underline dashed var(--link-underline) 2px;
    text-underline-offset: 0.25rem;
  }
  .out:hover { text-decoration-color: currentColor; }

  .shelves {
    --height: 12rem;
    --wide: 8rem;
    --gap: 3px;
    container-type: inline-size;
    display: flex;
    flex-wrap: wrap;
    gap: 1.75rem;
    margin-top: 1.75rem;
  }
  /* Every spine is equally wide, so a shelf is as long as its year was good; short years share a row. */
  .shelf {
    --spine: clamp(1.375rem, (100cqw - var(--wide) - (var(--longest) - 1) * var(--gap)) / (var(--longest) - 1), 2.75rem);
    flex: 1 1 max(18rem, var(--wide) + (var(--games) - 1) * (var(--spine) + var(--gap)));
    min-width: 0;
    max-width: 100%;
  }
  .row-of-games {
    display: flex;
    gap: var(--gap);
    height: var(--height);
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
  }
  .row-of-games::-webkit-scrollbar { display: none; }
  .row-of-games li {
    flex: none;
    width: var(--spine);
    transition: width 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .row-of-games li.pulled { width: var(--wide); }
  .row-of-games a {
    position: relative;
    display: block;
    height: 100%;
    overflow: hidden;
    border-radius: 0.25rem 0.25rem 0 0;
    background: var(--btn-regular-bg);
  }
  .row-of-games a:focus-visible { outline: 3px solid var(--primary); outline-offset: -3px; }
  /* The cover keeps its size; the spine is a window onto its middle. */
  .row-of-games img {
    position: absolute;
    left: 50%;
    top: 0;
    width: var(--wide);
    max-width: none;
    height: 100%;
    object-fit: cover;
    transform: translateX(-50%);
  }
  .no-cover { display: block; height: 100%; padding: 0.5rem 0; margin: auto; writing-mode: vertical-rl; font-size: 0.8125rem; overflow: hidden; }
  .bookmark {
    position: absolute;
    top: 0;
    right: 0.3125rem;
    width: 0.75rem;
    height: 1.5rem;
    background: var(--primary);
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%);
  }
  .edge {
    display: flex;
    align-items: baseline;
    gap: 0.625rem;
    padding-top: 0.5rem;
    border-top: 4px solid var(--btn-regular-bg-hover);
    font-size: 0.875rem;
    line-height: 1.375rem;
  }
  .year { font-size: 1.25rem; font-weight: 700; }
  .count { flex: none; color: var(--ink-soft); }
  /* One line here and room for three where it stacks: pulling out a game never moves the shelves below. */
  .shown { display: flex; gap: 0 0.875rem; min-width: 0; margin-left: 0.75rem; color: var(--ink-soft); white-space: nowrap; }
  .shown b { color: var(--ink); }
  .shown span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .shelf.short .edge { flex-wrap: wrap; }
  .shelf.short .shown { flex-wrap: wrap; white-space: normal; flex-basis: 100%; margin-left: 0; min-height: 4.125rem; align-content: flex-start; }

  @media (max-width: 640px) {
    .check { flex-direction: row; }
    .fold-inner { padding-left: 0.75rem; }
    .shelves { --height: 10.5rem; --wide: 7rem; }
    .shelf { --spine: 1.75rem; flex-basis: 100%; }
    .shelf .edge { flex-wrap: wrap; }
    .shelf .shown { flex-wrap: wrap; white-space: normal; flex-basis: 100%; margin-left: 0; min-height: 4.125rem; align-content: flex-start; }
  }
  @media (prefers-reduced-motion: reduce) {
    .row-of-games li, .fold, .chevron { transition: none; }
    .spin { animation-duration: 3s; }
  }
</style>
