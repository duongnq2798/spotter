import React from 'react'
import { AbsoluteFill, interpolate, Sequence, staticFile } from 'remotion'
import { Audio } from '@remotion/media'
import { Backdrop, BigScreen, BotTag, Captions, Card, fade, Label, Phone, Rise, useT, Wordmark, type Seg } from './components'
import { BIG, ev, RESULT, scene } from './lib'
import { c, fonts } from './theme'
import timeline from './timeline.json'
import { Human } from './Human'
import human from '../human.json'

const L = timeline.lead
const len = (id: string) => scene(id).durationInFrames / timeline.fps

// Side by side: the big screen on the left, the phone on the right, the same moment on both.
const BX = 50, BY = 150, BW = 1060
const PW = 690, PX = 1190, PY = BY + Math.round((BW * 1080 / 1920 - PW * 390 / 844) / 2)

const Split: React.FC<{ segs: Seg[]; zoom?: number | ((t: number) => number) }> = ({ segs, zoom = 1.7 }) => (
  <>
    <Label x={BX} y={BY - 62} title="BIG SCREEN" sub="the Runner sees this" color={c.runnerRing} />
    <BigScreen segs={segs} x={BX} y={BY} w={BW} zoom={zoom} />
    <Label x={PX - 20} y={PY - 92} title="PHONE" sub="the Spotter sees this" color={c.sentry} at={0.5} />
    <Phone segs={segs} x={PX} y={PY} w={PW} />
  </>
)

const Hook: React.FC = () => {
  const t = useT()
  const o = fade(t, 0.3, 1.1)
  return (
    <>
      <BigScreen segs={[{ at: 0, from: ev('duo-playing') + 22 }]} x={0} y={0} w={1920} zoom={1.9} dim={0.35 + 0.25 * o} frame={false} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34, opacity: o }}>
        <Wordmark size={190} />
        <div style={{ fontFamily: fonts.text, fontSize: 46, color: c.text, opacity: 0.92 }}>A two-player comms game for the event floor</div>
      </AbsoluteFill>
      <BotTag />
    </>
  )
}

const Join: React.FC = () => {
  const from = ev('phone-joined') - 6.5
  return (
    <>
      <Split segs={[{ at: 0, from }]} zoom={1} />
      <Rise at={1.0} style={{ position: 'absolute', left: PX - 20, top: PY + 360, width: 700, fontFamily: fonts.text, fontSize: 28, color: c.dim, lineHeight: 1.35 }}>
        The phone opens the link from the QR code: a web page, nothing to install.
      </Rise>
    </>
  )
}

const SplitScene: React.FC = () => (
  <>
    <Split segs={[{ at: 0, from: ev('duo-playing') + 2 }]} />
    <BotTag />
  </>
)

const Pings: React.FC = () => (
  <>
    <Split segs={[{ at: 0, from: ev('duo-playing') + 2 + len('split') }]} />
    <Rise at={1.2} style={{ position: 'absolute', left: PX - 20, top: PY + 360, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontFamily: fonts.text, fontSize: 30, color: c.text }}><b style={{ color: c.danger }}>Tap a sentry</b> = danger</div>
      <div style={{ fontFamily: fonts.text, fontSize: 30, color: c.text }}><b style={{ color: c.go }}>Tap the floor</b> = go</div>
      <div style={{ fontFamily: fonts.text, fontSize: 26, color: c.dim }}>3 pings at most · each fades after 3 s</div>
    </Rise>
    <BotTag />
  </>
)

const Ramp: React.FC = () => (
  <>
    <Split segs={[{ at: 0, from: ev('duo-over') - len('ramp') + 0.3 }]} />
    <BotTag strong />
  </>
)

const Results: React.FC = () => {
  const replay = ev('duo-replay')
  const saved = ev('initials-saved')
  const cut = 5.6
  return (
    <>
      <BigScreen segs={[{ at: 0, from: replay + 0.3 }, { at: cut, from: saved - 4.4 }]} x={210} y={80} w={1500} />
      <Rise at={cut + 0.4} until={len('results') - 0.6} style={{ position: 'absolute', left: 210, top: 934, fontFamily: fonts.text, fontSize: 24, color: c.dim }}>
        Initials typed by the capture script: BOT. The board keeps three letters and a score, on this screen only.
      </Rise>
      <BotTag />
    </>
  )
}

const Solo: React.FC = () => {
  const first = BIG.events.find((e) => e.name === 'callout')!.t
  return (
    <>
      <BigScreen segs={[{ at: 0, from: first - 1.2 }]} x={160} y={70} w={1600} />
      <BotTag />
    </>
  )
}

const Attract: React.FC = () => (
  <>
    <BigScreen segs={[{ at: 0, from: ev('demo') + 1 }]} x={160} y={70} w={1600} />
  </>
)

const Booth: React.FC = () => {
  const s = (w: string, n = 0) => {
    try { return timelineWordAt('booth', w, n) } catch { return 1 }
  }
  return (
    <>
      <BigScreen segs={[{ at: 0, from: ev('lobby-after-solo') + 1.5 }]} x={60} y={150} w={1100} dim={0.1} />
      <div style={{ position: 'absolute', left: 1210, top: 150, width: 650, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <Rise at={s('keyboard')}><Card big="Keyboard or gamepad" small="Move, start, solo and initials from a controller" /></Rise>
        <Rise at={s('sound')}><Card big="Sound made in code" small="Web Audio tones; no recordings, no music" color={c.core} /></Rise>
        <Rise at={s('colours')}><Card big="One theme file" small="The event's colours and name, contrast-checked by tests" color={c.sentry} /></Rise>
        <Rise at={s('played')}><Card big={'"Smooth, pings are fast"'} small="The owner's own phone on mobile data, on the live site" color={c.go} /></Rise>
      </div>
    </>
  )
}

const Built: React.FC = () => {
  const s = (w: string, n = 0) => {
    try { return timelineWordAt('built', w, n) } catch { return 1 }
  }
  return (
    <>
      <BigScreen segs={[{ at: 0, from: ev('duo-replay') + 0.3 }, { at: 9.5, from: ev('solo-over') + 0.3 }, { at: 19, from: ev('demo') + 1 }]}
        x={0} y={0} w={1920} dim={0.78} frame={false} />
      <div style={{ position: 'absolute', left: 140, top: 110, width: 1640, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
        <Rise at={s('deterministic')}><Card big="Deterministic rules, 60 Hz" small="TypeScript simulation with no DOM or network code" /></Rise>
        <Rise at={s('cloudflare')}><Card big="One Durable Object per room" small="Cloudflare Worker serves the game and relays phone and screen" color={c.sentry} /></Rise>
        <Rise at={s('206')}><Card big="206 unit tests · 52 browser tests" small="Vitest and Playwright, run before every merge" color={c.core} /></Rise>
        <Rise at={s('claude')}><Card big="Claude Code + Claude Agent in JetBrains Air" small="Air ran inside PyCharm; Claude Code planned, reviewed and did the rest" color={c.go} /></Rise>
        <Rise at={s('six')} style={{ gridColumn: '1 / span 2' }}><Card big="6 Air prompts · 13 Air commits · every one reviewed outside the IDE" small="Each prompt is saved word for word in docs/air/PROMPTS.md" color={c.danger} /></Rise>
      </div>
    </>
  )
}

const Outro: React.FC = () => {
  const t = useT()
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34 }}>
      <div style={{ opacity: fade(t, 0.2, 0.9), scale: String(interpolate(fade(t, 0.2, 1.4), [0, 1], [0.94, 1])) }}><Wordmark size={170} /></div>
      <Rise at={1.6}><div style={{ fontFamily: fonts.text, fontSize: 48, color: c.text }}>One sees everything. One runs it.</div></Rise>
      <Rise at={3.0}><div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: 54, color: c.runnerRing }}>spotter.maatonbase.workers.dev</div></Rise>
      <Rise at={4.2}>
        <div style={{ fontFamily: fonts.text, fontSize: 24, color: c.dim, textAlign: 'center', lineHeight: 1.5, maxWidth: 1400 }}>
          An original game: art drawn and sound made in code. {human.enabled ? "Rounds played by the game's own bots, except where real players are shown." : "Rounds in this video played by the game's own bots."}<br />
          Voice: ElevenLabs. Music: generated with Eleven Music for this video.
        </div>
      </Rise>
    </AbsoluteFill>
  )
}

/** Seconds into a scene when a word starts (lead included). */
function timelineWordAt(id: string, prefix: string, nth: number): number {
  const hits = scene(id).words.filter((w) => w.w.toLowerCase().replace(/[^a-z0-9']/g, '').startsWith(prefix.toLowerCase()))
  if (!hits[nth]) throw new Error(`no ${prefix}`)
  return hits[nth].s + L - 0.15
}

const SCENES: Record<string, React.FC> = {
  hook: Hook, join: Join, split: SplitScene, pings: Pings, ramp: Ramp, results: Results, solo: Solo,
  attract: Attract, booth: Booth, built: Built, outro: Outro, human: Human,
}

export const Demo: React.FC = () => {
  void RESULT
  const total = timeline.durationInFrames
  // The music drops under the players' own voices.
  const h = timeline.scenes.find((s) => s.id === 'human')
  const duck = (f: number) => h ? interpolate(f, [h.from - 15, h.from, h.from + h.durationInFrames - 15, h.from + h.durationInFrames], [1, 0.25, 0.25, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1
  return (
    <AbsoluteFill style={{ background: c.bg }}>
      <Backdrop />
      <Audio
        src={staticFile('audio/music.mp3')}
        volume={(f) => duck(f) * interpolate(f, [0, 30, total - 75, total - 5], [0, 0.16, 0.16, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
      />
      {timeline.scenes.map((s) => {
        const Scene = SCENES[s.id]
        return (
          <Sequence key={s.id} name={s.id} from={s.from} durationInFrames={s.durationInFrames}>
            <Scene />
            {s.vo && <Sequence from={s.voFrom} layout="none"><Audio src={staticFile(s.vo)} /></Sequence>}
            <Captions sceneId={s.id} lead={L} />
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}
