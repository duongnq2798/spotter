// Adapted from the timeline script of Burnlist's demo (the owner's Category 2 entry).
// Build src/timeline.json from the generated voice-over: each scene's length follows its clip, and each word's
// start and end (from ElevenLabs' character alignment) drive the captions and the on-screen beats.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const FPS = 30
const LEAD = 0.35 // seconds of picture before the voice starts in each scene
const GAP = 0.45 // seconds after the voice ends before the next scene
const TAIL = 3.6 // the last scene holds the closing card
const root = new URL('..', import.meta.url)
const narration = JSON.parse(readFileSync(new URL('narration.json', root), 'utf8'))

const words = (al, text) => {
  // Split the spoken characters into words; captions show the written text, so names the voice needed
  // respelled ("say") are mapped back word by word.
  const out = []
  let cur = null
  al.characters.forEach((c, i) => {
    if (/\s/.test(c)) { if (cur) out.push(cur); cur = null; return }
    if (!cur) cur = { w: '', s: al.character_start_times_seconds[i], e: 0 }
    cur.w += c
    cur.e = al.character_end_times_seconds[i]
  })
  if (cur) out.push(cur)
  const written = text.split(/\s+/)
  if (written.length === out.length) { out.forEach((w, i) => { w.w = written[i] }); return out }
  // The voice read a respelled text ("Cloud Nine", "L C S"): align written and spoken words on the words they
  // share (longest common subsequence), and spread each differing written run over its spoken run's time.
  const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')
  const a = written.map(norm), b = out.map((w) => norm(w.w))
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const res = []
  let i = 0, j = 0
  const flush = (i0, i1, j0, j1) => {
    if (i1 <= i0) return
    const s0 = j1 > j0 ? out[j0].s : out[Math.max(0, j0 - 1)].e
    const e0 = j1 > j0 ? out[j1 - 1].e : s0
    for (let k = i0; k < i1; k++) {
      const f0 = (k - i0) / (i1 - i0), f1 = (k - i0 + 1) / (i1 - i0)
      res.push({ w: written[k], s: s0 + (e0 - s0) * f0, e: s0 + (e0 - s0) * f1 })
    }
  }
  let ri = 0, rj = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { flush(ri, i, rj, j); res.push({ ...out[j], w: written[i] }); i++; j++; ri = i; rj = j }
    else if (L[i + 1][j] >= L[i][j + 1]) i++
    else j++
  }
  flush(ri, a.length, rj, b.length)
  return res
}

// The segment with real players (human.json) takes the place of one scene. It has no narration: their voices are it.
const human = JSON.parse(readFileSync(new URL('human.json', root), 'utf8'))
if (human.enabled) {
  if (!narration.scenes.some((s) => s.id === human.replaces)) throw new Error(`human.json replaces an unknown scene: ${human.replaces}`)
  const open = human.cuts.filter((c) => !c.file || /\[/.test(`${c.title}${c.quote}${c.english}`)).length
  if (open) console.warn(`human.json: ${open} of ${human.cuts.length} cuts still have placeholders. Do not publish this render.`)
}

let from = 0
const scenes = narration.scenes.map((s, idx) => {
  if (human.enabled && s.id === human.replaces) {
    const len = Math.round(human.cuts.reduce((a, c) => a + c.seconds, 0) * FPS)
    const scene = { id: 'human', from, durationInFrames: len, vo: null, voFrom: 0, voSeconds: 0, words: [] }
    from += len
    return scene
  }
  const file = `audio/vo_${s.id}.mp3`
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
    new URL(`public/${file}`, root).pathname.slice(1)]).toString().trim())
  const al = JSON.parse(readFileSync(new URL(`public/audio/vo_${s.id}.json`, root), 'utf8')).alignment
  const last = idx === narration.scenes.length - 1
  const len = Math.round((LEAD + dur + (last ? TAIL : GAP)) * FPS)
  const scene = { id: s.id, from, durationInFrames: len, vo: file, voFrom: Math.round(LEAD * FPS), voSeconds: dur,
                  words: words(al, s.text) }
  from += len
  return scene
})
writeFileSync(new URL('src/timeline.json', root), JSON.stringify({ fps: FPS, lead: LEAD, durationInFrames: from, scenes }, null, 1))
console.log('total', (from / FPS).toFixed(2), 's,', scenes.length, 'scenes')
