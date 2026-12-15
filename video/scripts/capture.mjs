// Record the demo footage on the live site: a big screen (1920x1080) and a phone-sized page, in Edge, headless.
//
// Nobody plays these rounds. The game's own bots do, through the game's own input code: the bot Runner
// (src/sim/runnerBot.ts) moves the stick of a scripted gamepad on the big screen (navigator.getGamepads is replaced
// by one pad, as in e2e/gamepad.spec.ts), and the bot Spotter (src/sim/spotterBot.ts) picks where to ping, which
// this script taps on the phone page as touches; the taps go through the live relay like a person's. A stick and
// not the arrow keys, because rounding the bot's direction to eight keys costs it most of its score (a headless
// check of seeds 1-12 with a 20-tick ping delay: mean 7.75 cores with the stick, 3.00 with keys). The video says
// all this on screen. Start, solo and initials are keyboard presses. Initials are typed as "BOT".
//
// Each page is recorded with the DevTools screencast (JPEG frames with wall-clock times), then encoded with ffmpeg
// to public/captures/<name>.mp4. public/captures/manifest.json holds each clip's start time and the times of the
// events the video cuts on, in seconds from the start of that clip.
//
// Usage: node scripts/capture.mjs            (SPOTTER_URL overrides https://spotter.maatonbase.workers.dev/)
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = (process.env.SPOTTER_URL ?? 'https://spotter.maatonbase.workers.dev/').replace(/\/?$/, '/')
const SEED = Number(process.env.SPOTTER_SEED ?? 9)
/** A dry run of the script with short rounds; the video's capture uses the game's own 90 s. */
const ROUND = process.env.SPOTTER_ROUND ? `&roundSeconds=${Number(process.env.SPOTTER_ROUND)}` : ''
const OUT = fileURLToPath(new URL('../public/captures/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const FRAMES = mkdtempSync(join(tmpdir(), 'spotter-capture-'))

const bots = (await build({
  entryPoints: [fileURLToPath(new URL('bots.ts', import.meta.url))], bundle: true, format: 'iife', write: false, target: 'es2022',
})).outputFiles[0].text

const now = () => Date.now() / 1000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const events = []
/** Where the runner was (arena units), about 10 times a second, so the video's camera can follow it. */
const track = []
let lastSample = 0
const sample = async (which = 'world') => {
  if (Date.now() - lastSample < 90) return
  lastSample = Date.now()
  const p = await big.evaluate((k) => { const w = window.__spotter[k](); return w ? w.runner.pos : null }, which).catch(() => null)
  if (p) track.push({ t: now(), x: Math.round(p.x), y: Math.round(p.y) })
}
const mark = (name, extra = {}) => { events.push({ name, t: now(), ...extra }); console.log('event', name, JSON.stringify(extra)) }

/** DevTools screencast of one page: frames go to a temp folder as they arrive; stop() encodes the clip. */
async function record(page, name, size) {
  const cdp = await page.context().newCDPSession(page)
  const dir = join(FRAMES, name)
  mkdirSync(dir)
  const frames = []
  const writes = []
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    const file = join(dir, `${String(frames.length).padStart(6, '0')}.jpg`)
    frames.push({ file, ts: metadata.timestamp })
    writes.push(writeFile(file, Buffer.from(data, 'base64')))
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: size.w, maxHeight: size.h, everyNthFrame: 1 })
  return {
    async stop() {
      const end = now()
      await cdp.send('Page.stopScreencast').catch(() => {})
      // A frame can still arrive just after the stop: wait for it, then keep only frames written by then.
      await sleep(400)
      await Promise.all(writes)
      const done = frames.filter((f) => existsSync(f.file))
      frames.length = 0
      frames.push(...done)
      const list = frames.map((f, i) => `file '${f.file.replaceAll('\\', '/')}'\nduration ${((frames[i + 1]?.ts ?? end) - f.ts).toFixed(4)}`)
      list.push(`file '${frames.at(-1).file.replaceAll('\\', '/')}'`)
      const listFile = join(dir, 'list.ffconcat')
      writeFileSync(listFile, `ffconcat version 1.0\n${list.join('\n')}\n`)
      const mp4 = join(OUT, `${name}.mp4`)
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
        '-vf', `fps=30,scale=${size.w}:${size.h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', mp4])
      console.log('clip', name, frames.length, 'frames', (end - frames[0].ts).toFixed(1), 's')
      return { file: `captures/${name}.mp4`, start: frames[0].ts, seconds: end - frames[0].ts }
    },
  }
}

/** One scripted gamepad: navigator.getGamepads returns a pad whose stick is window.__pad (as in e2e/gamepad.spec.ts). */
const stubPad = () => {
  window.__pad = [0, 0]
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{
      id: 'scripted pad', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(),
      axes: [window.__pad[0], window.__pad[1], 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    }],
  })
}

/** The bot Runner on the big screen moves the scripted stick; bot Spotter taps are queued for the phone. */
const puppet = (withTaps) => {
  const B = window.__bots, S = window.__spotter
  let world = null, rb = null, sb = null, last = performance.now()
  window.__taps = []
  window.__puppetId = setInterval(() => {
    const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000)
    last = t
    const w = S.world()
    if (!w || S.flow().phase !== 'playing') { window.__pad = [0, 0]; return }
    if (w !== world) { world = w; rb = B.createRunnerBot(); sb = withTaps ? B.createSpotterBot(w.setup.layout) : null }
    const i = B.runnerBotInput(rb, w, dt)
    window.__pad = [i.x, i.y]
    if (sb) for (const a of B.spotterBotStep(sb, w, dt)) if (a.type === 'tap') window.__taps.push(a.at)
  }, 1000 / 60)
}

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const bigCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
await bigCtx.addInitScript(stubPad)
const big = await bigCtx.newPage()
const flow = () => big.evaluate(() => window.__spotter.flow())
const until = async (pred, what, ms = 150_000) => {
  const t0 = Date.now()
  for (;;) {
    const f = await flow()
    if (pred(f)) return f
    if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}: ${JSON.stringify({ phase: f.phase, stage: f.stage })}`)
    await sleep(100)
  }
}
const press = async (key, wait = 110) => { await big.keyboard.press(key); await sleep(wait) }
/** Types the initials when the round made the board; a round that did not goes straight to the score panel. */
async function typeInitials(word) {
  const f = await until((f) => f.stage === 'initials' || f.stage === 'score' || f.phase === 'lobby', 'initials or the score')
  if (f.stage !== 'initials') { mark('no-initials', { qualifies: f.qualifies }); return }
  await sleep(1200)
  for (const ch of word) {
    const n = ch.charCodeAt(0) - 65
    for (let i = 0; i < Math.min(n, 26 - n); i++) await press(n <= 13 ? 'ArrowUp' : 'ArrowDown', 140)
    await sleep(300)
    await press('Space', 350)
  }
  mark('initials-saved')
}

await big.goto(`${APP}?debug=1&seed=${SEED}${ROUND}`)
await big.waitForFunction(() => window.__spotter && document.getElementById('code')?.textContent?.length === 4)
await big.addScriptTag({ content: bots })
const canvas = await big.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })
const bigRec = await record(big, 'big', { w: 1920, h: 1080 })
mark('lobby')
await sleep(4500)

// The phone joins with the link the lobby shows (the same link as the QR code).
const link = (await big.locator('#link').textContent()).trim()
// Landscape: the phone page asks to be turned sideways for a bigger map.
const phoneCtx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
const phone = await phoneCtx.newPage()
const phoneRec = await record(phone, 'phone', { w: 2532, h: 1170 })
mark('phone-open')
await phone.goto(link)
await until((f) => f.spotterConnected, 'the phone to join')
mark('phone-joined')
await phone.addScriptTag({ content: bots })
await sleep(3000)

// A two-player round: the bot Runner at the keys, bot Spotter taps on the phone.
await big.evaluate(puppet, true)
await press('Space')
mark('duo-countdown')
await until((f) => f.phase === 'playing', 'the round')
mark('duo-playing')
let taps = 0
for (;;) {
  const f = await flow()
  if (f.phase !== 'playing') break
  for (const at of await big.evaluate(() => window.__taps.splice(0))) {
    const p = await phone.evaluate(([x, y]) => window.__bots.toPhone(x, y), [at.x, at.y])
    if (!p) continue
    await phone.touchscreen.tap(p.x, p.y)
    taps++
    if (taps <= 30) mark('tap', { x: Math.round(at.x), y: Math.round(at.y) })
  }
  await sample()
  await sleep(15)
}
const duo = await big.evaluate(() => ({ score: window.__spotter.world().score, lives: window.__spotter.world().lives, over: window.__spotter.world().over }))
mark('duo-over', { ...duo, taps })
await until((f) => f.stage === 'replay', 'the replay', 5000).catch(() => {})
mark('duo-replay')
await typeInitials('BOT')
await until((f) => f.stage === 'score' || f.phase === 'lobby', 'the score board')
mark('duo-board')
await until((f) => f.phase === 'lobby', 'the lobby')
mark('lobby-after-duo')
await sleep(3000)
const phoneClip = await phoneRec.stop()
await phone.close()
await phoneCtx.close()
await until((f) => !f.spotterConnected, 'the phone to leave', 30_000)
mark('phone-left')
await sleep(2500)

// Solo: B starts a round with the bot Spotter of the game itself; the script only plays the Runner.
await big.evaluate(() => clearInterval(window.__puppetId))
await big.evaluate(puppet, false)
await press('KeyB')
mark('solo-countdown')
await until((f) => f.phase === 'playing', 'the solo round')
mark('solo-playing')
const callouts = []
for (;;) {
  const f = await flow()
  if (f.phase !== 'playing') break
  const c = await big.locator('#callout').evaluate((el) => (el.hidden ? '' : el.textContent ?? '')).catch(() => '')
  if (c && callouts.at(-1)?.text !== c) { callouts.push({ text: c, t: now() }); mark('callout', { text: c }) }
  await sample()
  await sleep(60)
}
const solo = await big.evaluate(() => ({ score: window.__spotter.world().score, lives: window.__spotter.world().lives, over: window.__spotter.world().over }))
mark('solo-over', solo)
await typeInitials('BOT')
await until((f) => f.stage === 'score' || f.phase === 'lobby', 'the solo score board')
mark('solo-board')
await until((f) => f.phase === 'lobby', 'the lobby')
mark('lobby-after-solo')

// Nobody at the keys: after 20 s the lobby plays the silent demo round.
await big.waitForFunction(() => window.__spotter.demo(), null, { timeout: 40_000, polling: 200 })
mark('demo')
for (const end = Date.now() + 16_000; Date.now() < end;) { await sample('demoWorld'); await sleep(60) }
const bigClip = await bigRec.stop()

const rel = (clip) => (e) => ({ ...e, t: +(e.t - clip.start).toFixed(3) })
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({
  captured: new Date().toISOString(), app: APP, seed: SEED, duo, solo, canvas,
  track: track.map((p) => ({ ...p, t: +(p.t - bigClip.start).toFixed(3) })),
  clips: { big: { ...bigClip, events: events.map(rel(bigClip)) }, phone: { ...phoneClip, events: events.filter((e) => e.t <= phoneClip.start + phoneClip.seconds).map(rel(phoneClip)) } },
  phoneOffset: +(phoneClip.start - bigClip.start).toFixed(3),
}, null, 1))
await browser.close()
rmSync(FRAMES, { recursive: true, force: true })
console.log('duo', duo, 'solo', solo, 'taps', taps)
