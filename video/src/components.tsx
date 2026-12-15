import React from 'react'
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { BIG, PHONE, PHONE_OFFSET, runnerAt, scene } from './lib'
import { c, ease, fonts } from './theme'

const ez = Easing.bezier(...ease)
export const fade = (t: number, a: number, b: number) =>
  interpolate(t, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ez })

/** Seconds since the scene started (scene components are mounted inside a Sequence). */
export const useT = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return frame / fps
}

/** The game's floor: near-black with its faint grid. */
export const Backdrop: React.FC = () => (
  <AbsoluteFill style={{
    backgroundColor: c.bg,
    backgroundImage: `linear-gradient(${c.grid} 1px, transparent 1px), linear-gradient(90deg, ${c.grid} 1px, transparent 1px)`,
    backgroundSize: '60px 60px', backgroundPosition: '-1px -1px',
  }} />
)

/** One stretch of a clip: shown from scene time `at`, starting at clip time `from`. */
export type Seg = { at: number; from: number }

/** A captured clip, cut into segments; each segment plays until the next one starts. */
const Cuts: React.FC<{ src: string; segs: Seg[]; width: number; height: number; offset?: number }> = ({ src, segs, width, height, offset = 0 }) => {
  const { fps } = useVideoConfig()
  return (
    <>
      {segs.map((s, i) => {
        const next = segs[i + 1]
        const from = Math.round(s.at * fps)
        const dur = next ? Math.round(next.at * fps) - from : undefined
        const clipFrom = s.from - offset
        // Before the clip starts (the phone page not yet open) there is nothing to show.
        const lead = clipFrom < 0 ? Math.round(-clipFrom * fps) : 0
        return (
          <Sequence key={i} from={from + lead} durationInFrames={dur === undefined ? undefined : Math.max(1, dur - lead)} layout="none">
            <OffthreadVideo src={staticFile(src)} startFrom={Math.max(0, Math.round(clipFrom * fps))} muted
              style={{ position: 'absolute', left: 0, top: 0, width, height }} />
          </Sequence>
        )
      })}
    </>
  )
}

/** Big-clip time at scene time t, given the segments. */
const clipTime = (segs: Seg[], t: number) => {
  let s = segs[0]
  for (const x of segs) if (t >= x.at) s = x
  return s.from + (t - s.at)
}

/**
 * The big screen (1920 x 1080 capture) in a box. `zoom` > 1 follows the runner, kept inside the screen's edges.
 */
export const BigScreen: React.FC<{
  segs: Seg[]; x: number; y: number; w: number; zoom?: number | ((t: number) => number); dim?: number; frame?: boolean
}> = ({ segs, x, y, w, zoom = 1, dim = 0, frame = true }) => {
  const t = useT()
  const h = (w * 1080) / 1920
  const z = typeof zoom === 'function' ? zoom(t) : zoom
  const s = (w / 1920) * z
  const at = clipTime(segs, t)
  const p = z > 1.001 ? runnerAt(at) ?? { x: 960, y: 540 } : { x: 960, y: 540 }
  const vw = 1920 / z, vh = 1080 / z
  const cx = Math.min(1920 - vw / 2, Math.max(vw / 2, p.x))
  const cy = Math.min(1080 - vh / 2, Math.max(vh / 2, p.y))
  return (
    <div style={{
      position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden', borderRadius: frame ? 14 : 0,
      border: frame ? `2px solid ${c.wall}` : 'none', boxShadow: frame ? '0 30px 90px rgba(0,0,0,.6)' : 'none', background: c.bg,
    }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '0 0',
        transform: `scale(${s}) translate(${-(cx - vw / 2)}px, ${-(cy - vh / 2)}px)` }}>
        <Cuts src={BIG.file} segs={segs} width={1920} height={1080} />
      </div>
      {dim > 0 && <AbsoluteFill style={{ background: `rgba(5,7,12,${dim})` }} />}
    </div>
  )
}

/** The phone (844 x 390 CSS px capture, landscape) in a device frame, in step with the big screen's segments. */
export const Phone: React.FC<{ segs: Seg[]; x: number; y: number; w: number }> = ({ segs, x, y, w }) => {
  const h = (w * 390) / 844
  const bez = Math.round(w * 0.035)
  return (
    <div style={{
      position: 'absolute', left: x - bez, top: y - bez, width: w + 2 * bez, height: h + 2 * bez, borderRadius: bez * 2.2,
      background: '#11151d', border: `2px solid ${c.wall}`, boxShadow: '0 30px 90px rgba(0,0,0,.6)',
    }}>
      <div style={{ position: 'absolute', left: bez, top: bez, width: w, height: h, overflow: 'hidden', borderRadius: bez, background: '#000' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 2532, height: 1170, transformOrigin: '0 0', transform: `scale(${w / 2532})` }}>
          <Cuts src={PHONE.file} segs={segs} width={2532} height={1170} offset={PHONE_OFFSET} />
        </div>
      </div>
    </div>
  )
}

/** A small label over a screen: which player sees this. */
export const Label: React.FC<{ x: number; y: number; title: string; sub: string; color: string; at?: number }> = ({ x, y, title, sub, color, at = 0.2 }) => {
  const t = useT()
  const o = fade(t, at, at + 0.5)
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: o, translate: `0 ${(1 - o) * 12}px`, display: 'flex', alignItems: 'baseline', gap: 16 }}>
      <div style={{ width: 14, height: 14, borderRadius: 99, background: color, alignSelf: 'center' }} />
      <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 34, color: c.text, letterSpacing: '0.04em' }}>{title}</div>
      <div style={{ fontFamily: fonts.text, fontSize: 26, color: c.dim }}>{sub}</div>
    </div>
  )
}

/** Shown over every stretch of gameplay: who is playing it. */
export const BotTag: React.FC<{ strong?: boolean }> = ({ strong = false }) => {
  const t = useT()
  const o = fade(t, 0.1, 0.5)
  return (
    <div style={{
      position: 'absolute', right: 40, top: 30, opacity: o, padding: '8px 18px', borderRadius: 999,
      border: `2px solid ${strong ? c.danger : c.wall}`, background: 'rgba(5,7,12,.85)',
      fontFamily: fonts.text, fontWeight: 600, fontSize: strong ? 26 : 22, color: strong ? c.text : c.dim,
    }}>Played by the game's own bots on the live site: a scripted gamepad and scripted phone taps</div>
  )
}

/** Captions from the voice's word timings: one short line at a time, the spoken word in full white. */
export const Captions: React.FC<{ sceneId: string; lead: number }> = ({ sceneId, lead }) => {
  const t = useT() - lead
  const words = scene(sceneId).words
  const lines: (typeof words)[] = []
  let cur: typeof words = []
  for (const w of words) {
    cur.push(w)
    const len = cur.map((x) => x.w).join(' ').length
    if (/[.?!:]$/.test(w.w) || len > 46 || (/,$/.test(w.w) && len > 26)) { lines.push(cur); cur = [] }
  }
  if (cur.length) lines.push(cur)
  const line = lines.find((l, i) => t < (lines[i + 1]?.[0].s ?? l[l.length - 1].e + 0.6) && t >= l[0].s - 0.15)
  if (!line) return null
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div style={{
        maxWidth: 1500, padding: '10px 26px', borderRadius: 10, background: 'rgba(5,7,12,.9)', border: `1px solid ${c.grid}`,
        fontFamily: fonts.text, fontWeight: 600, fontSize: 38, lineHeight: 1.3, color: '#6f7a8f', textAlign: 'center',
      }}>
        {line.map((w, i) => (
          <span key={i} style={{ color: t >= w.s - 0.05 ? c.text : '#6f7a8f' }}>{w.w}{i < line.length - 1 ? ' ' : ''}</span>
        ))}
      </div>
    </div>
  )
}

/** The name, with a ring like the runner's light. */
export const Wordmark: React.FC<{ size?: number }> = ({ size = 170 }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.18 }}>
    <div style={{ width: size * 0.62, height: size * 0.62, borderRadius: 999, border: `${size * 0.07}px solid ${c.runnerRing}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${size * 0.5}px rgba(86,180,233,.35)` }}>
      <div style={{ width: size * 0.2, height: size * 0.2, borderRadius: 999, background: '#fff' }} />
    </div>
    <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: size, letterSpacing: '0.02em', color: c.text, lineHeight: 1 }}>SPOTTER</div>
  </div>
)

/** Appears at `at`, leaves at `until`. */
export const Rise: React.FC<{ at: number; until?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, until, children, style }) => {
  const t = useT()
  const o = fade(t, at, at + 0.5) * (until === undefined ? 1 : 1 - fade(t, until, until + 0.4))
  if (o <= 0) return null
  return <div style={{ opacity: o, translate: `0 ${(1 - fade(t, at, at + 0.6)) * 24}px`, ...style }}>{children}</div>
}

/** A fact card for the closing scenes. */
export const Card: React.FC<{ big: string; small?: string; color?: string }> = ({ big, small, color = c.runnerRing }) => (
  <div style={{ padding: '22px 30px', borderRadius: 14, background: 'rgba(15,21,34,.94)', border: `2px solid ${color}66` }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontFamily: fonts.display, fontWeight: 700, fontSize: 44, color: c.text, lineHeight: 1.15 }}>
      <span style={{ flex: 'none', width: 16, height: 16, borderRadius: 99, background: color }} />{big}
    </div>
    {small && <div style={{ fontFamily: fonts.text, fontSize: 28, color: c.dim, marginTop: 6, lineHeight: 1.3 }}>{small}</div>}
  </div>
)
