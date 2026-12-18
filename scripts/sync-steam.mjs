// Daily refresh of src/data/steam-achievements.json, run by .github/workflows/steam-achievements.yml.
// Run it by hand to bring in games the check cannot find, such as ones that were hidden on the profile:
//   node scripts/sync-steam.mjs <appid> ...       look at these games too
//   node scripts/sync-steam.mjs --library <dir>   look at every game in a local Steam install
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { checkSteam } from '../src/utils/steam-achievements.mjs'

const file = new URL('../src/data/steam-achievements.json', import.meta.url)
const KEEP_ALIVE = 30 * 24 * 3600 * 1000 // GitHub stops schedules in repositories idle for 60 days

// App ids the local Steam client has seen for any account on this machine; the check keeps only
// the ones the profile shows publicly.
async function localLibrary(steam) {
  const ids = new Set()
  const add = (names, pattern) => {
    for (const name of names) {
      const match = name.match(pattern)
      if (match) ids.add(Number(match[1]))
    }
  }
  add(await readdir(join(steam, 'appcache/stats')).catch(() => []), /^UserGameStats_\d+_(\d+)\.bin$/)
  for (const user of await readdir(join(steam, 'userdata')).catch(() => [])) {
    add(await readdir(join(steam, 'userdata', user, 'config/librarycache')).catch(() => []), /^(\d+)\.json$/)
  }
  if (ids.size === 0) throw new Error(`No Steam library found in ${steam}`)
  return [...ids]
}

const args = process.argv.slice(2)
const at = args.indexOf('--library')
const extra = at >= 0 ? await localLibrary(args.splice(at, 2)[1]) : []
extra.push(...args.map(Number))

const snapshot = JSON.parse(await readFile(file, 'utf8'))
const { failed, ...result } = await checkSteam(snapshot, extra)

const changed =
  JSON.stringify([result.games, result.watching]) !== JSON.stringify([snapshot.games, snapshot.watching])
const stale = Date.now() - Date.parse(snapshot.checkedAt ?? 0) > KEEP_ALIVE
if (changed || stale) await writeFile(file, `${JSON.stringify(result, null, 2)}\n`)

console.log(
  `${result.games.length} finished games, ${failed} requests failed, ${changed ? 'updated' : 'no change'}`,
)
