import manifest from '../public/captures/manifest.json'
import timeline from './timeline.json'

export type Ev = { name: string; t: number; text?: string }
type Clip = { file: string; start: number; seconds: number; events: Ev[] }
const clips = manifest.clips as unknown as { big: Clip; phone: Clip }

export const BIG = clips.big
export const PHONE = clips.phone
/** Seconds from the start of the big-screen clip to the start of the phone clip. */
export const PHONE_OFFSET = manifest.phoneOffset as number
export const RESULT = { duo: manifest.duo, solo: manifest.solo }

/** Big-clip time of the n-th event with this name. */
export const ev = (name: string, nth = 0): number => {
  const hits = BIG.events.filter((e) => e.name === name)
  const e = hits[nth]
  if (!e) throw new Error(`no event ${name} #${nth}`)
  return e.t
}

export const scene = (id: string) => {
  const s = timeline.scenes.find((x) => x.id === id)
  if (!s) throw new Error(`no scene ${id}`)
  return s
}

/** Seconds into the scene at which the n-th word starting with `prefix` begins to be spoken. */
export const wordAt = (sceneId: string, prefix: string, nth = 0): number => {
  const hits = scene(sceneId).words.filter((w) => w.w.toLowerCase().replace(/[^a-z0-9']/g, '').startsWith(prefix.toLowerCase()))
  const w = hits[nth]
  if (!w) throw new Error(`no word ${prefix} #${nth} in ${sceneId}`)
  return w.s + timeline.lead
}

// The big screen draws the arena with fitArena(width, height, 16) (src/client/runner/render.ts); arena 1600 x 900.
const [cx0, cy0, cw, ch] = (manifest.canvas as number[]) ?? [0, 0, 1920, 1080]
const scale = Math.min((cw - 32) / 1600, (ch - 32) / 900)
const ox = cx0 + (cw - 1600 * scale) / 2
const oy = cy0 + (ch - 900 * scale) / 2
type P = { t: number; x: number; y: number }
const track = manifest.track as P[]

/** Where the runner is on the big screen (CSS px) at big-clip time t, averaged over about a second. */
export const runnerAt = (t: number): { x: number; y: number } | null => {
  const near = track.filter((p) => Math.abs(p.t - t) <= 0.6)
  if (near.length === 0) return null
  const x = near.reduce((a, p) => a + p.x, 0) / near.length
  const y = near.reduce((a, p) => a + p.y, 0) / near.length
  return { x: ox + x * scale, y: oy + y * scale }
}
