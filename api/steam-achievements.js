// On-demand check of the Steam achievements shown on the About page (Vercel function).
import { readFileSync } from 'node:fs'
import { checkSteam } from '../src/utils/steam-achievements.mjs'

const snapshot = JSON.parse(
  readFileSync(new URL('../src/data/steam-achievements.json', import.meta.url), 'utf8'),
)
const REUSE_MS = 60_000
let last = null // { at, promise }: simultaneous or repeated checks share one round of Steam requests

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }
  const fresh = 'fresh' in req.query
  if (!last || Date.now() - last.at > REUSE_MS) {
    last = { at: Date.now(), promise: checkSteam(snapshot) }
  }
  try {
    const result = await last.promise
    res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${fresh ? 60 : 21600}`)
    res.status(200).json(result)
  } catch (error) {
    last = null
    console.error('[steam]', error.message)
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ error: 'steam_unavailable' })
  }
}
