// Still pictures for the README, the judge guide and Devpost: the big screen and the phone, caught at the same moment.
//
// As in capture.mjs, nobody plays these rounds: the game's own bots do, through the game's own input code (a scripted
// gamepad on the big screen, scripted taps on the phone page, sent through the relay). Short rounds (45 s) keep a run
// under two minutes. The initials are typed as "BOT".
//
// Usage: node scripts/stills.mjs [duo|solo]  writes out/stills/*.png
//        SPOTTER_URL=http://127.0.0.1:8788/  another copy of the game (default: the live site)
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const APP = (process.env.SPOTTER_URL ?? 'https://spotter.maatonbase.workers.dev/').replace(/\/?$/, '/')
const OUT = fileURLToPath(new URL('../out/stills/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const bots = (await build({
  entryPoints: [fileURLToPath(new URL('bots.ts', import.meta.url))], bundle: true, format: 'iife', write: false, target: 'es2022',
})).outputFiles[0].text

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

/** The bot Runner moves the scripted stick; the bot Spotter's taps wait in __taps for the phone page. */
const puppet = (withTaps) => {
  const B = window.__bots, S = window.__spotter
  let world = null, rb = null, sb = null, last = performance.now()
  window.__taps = []
  setInterval(() => {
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

async function bigScreen(seed, seconds) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
  await ctx.addInitScript(stubPad)
  const page = await ctx.newPage()
  await page.goto(`${APP}?debug=1&seed=${seed}&roundSeconds=${seconds}`)
  await page.waitForFunction(() => window.__spotter && document.getElementById('code')?.textContent?.length === 4)
  await page.addScriptTag({ content: bots })
  const flow = () => page.evaluate(() => window.__spotter.flow())
  const until = async (pred, what) => {
    for (const t0 = Date.now(); ;) {
      const f = await flow()
      if (pred(f)) return f
      if (Date.now() - t0 > 240_000) throw new Error(`timed out waiting for ${what}`)
      await sleep(80)
    }
  }
  return { page, flow, until }
}
const shot = (page, name) => page.screenshot({ path: `${OUT}${name}.png` })

async function duo() {
  const { page: big, flow, until } = await bigScreen(9, 45)
  const link = (await big.locator('#link').textContent()).trim()
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const phone = await ctx.newPage()
  await phone.goto(link)
  await until((f) => f.spotterConnected, 'the phone to join')
  await phone.addScriptTag({ content: bots })
  await sleep(500)
  await shot(big, 'lobby')
  await big.evaluate(puppet, true)
  await big.keyboard.press('Space')
  await until((f) => f.phase === 'playing', 'the round')
  let last = Date.now(), n = 0
  while ((await flow()).phase === 'playing') {
    for (const at of await big.evaluate(() => window.__taps.splice(0))) {
      const p = await phone.evaluate(([x, y]) => window.__bots.toPhone(x, y), [at.x, at.y])
      if (p) await phone.touchscreen.tap(p.x, p.y)
    }
    const good = await big.evaluate(() => {
      const w = window.__spotter.world()
      const kinds = new Set(w.pings.filter((p) => p.age < 1.6).map((p) => p.kind))
      return w.runner.frozenFor <= 0 && kinds.has('go') && kinds.has('danger')
    }).catch(() => false)
    if (good && n < 8 && Date.now() - last > 2500) {
      last = Date.now()
      n++
      await Promise.all([shot(big, `duo-${n}-big`), shot(phone, `duo-${n}-phone`)])
    }
    await sleep(15)
  }
  await until((f) => f.stage === 'replay', 'the replay')
  await sleep(6500)
  await shot(big, 'replay')
  const f = await until((f) => f.stage === 'initials' || f.stage === 'score', 'the initials')
  if (f.stage === 'initials') {
    await sleep(900)
    for (const ch of 'BOT') {
      const k = ch.charCodeAt(0) - 65
      for (let i = 0; i < Math.min(k, 26 - k); i++) await big.keyboard.press(k <= 13 ? 'ArrowUp' : 'ArrowDown')
      if (ch === 'T') await shot(big, 'initials')
      await big.keyboard.press('Space')
    }
  }
  await until((f) => f.stage === 'score', 'the score')
  await sleep(200)
  await shot(big, 'board')
}

async function solo() {
  const { page: big, flow, until } = await bigScreen(1, 45)
  await big.evaluate(puppet, false)
  await big.keyboard.press('KeyB')
  await until((f) => f.phase === 'playing', 'the solo round')
  for (let n = 0, last = 0; n < 6 && (await flow()).phase === 'playing'; await sleep(40)) {
    if (Date.now() - last < 3000 || !(await big.locator('#callout').isVisible())) continue
    last = Date.now()
    await shot(big, `solo-${++n}`)
  }
}

const only = process.argv[2]
await Promise.all([only !== 'solo' && duo(), only !== 'duo' && solo()])
await browser.close()
console.log('stills in', OUT)
