import React from 'react'
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useVideoConfig } from 'remotion'
import { Rise } from './components'
import { c, fonts } from './theme'
import human from '../human.json'

type Clip = { file: string; from: number }
type Cut = {
  seconds: number; file: string | null; from: number; screen: Clip | null
  title: string | null; quote: string | null; english: string | null; shot: string
}
const cuts = human.cuts as Cut[]

/** A cut with no footage yet: says what belongs there, so a placeholder can never pass for the real thing. */
const Placeholder: React.FC<{ shot: string }> = ({ shot }) => (
  <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 20, border: `10px dashed ${c.danger}`, background: c.floor }}>
    <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 90, color: c.danger }}>PLACEHOLDER: NO FOOTAGE YET</div>
    <div style={{ fontFamily: fonts.text, fontSize: 40, color: c.text }}>{shot}</div>
  </AbsoluteFill>
)

/** Real players. Their own voices are the sound: there is no narration here. Settings: human.json. */
export const Human: React.FC = () => {
  const { fps } = useVideoConfig()
  let at = 0
  return (
    <>
      {cuts.map((k, i) => {
        const from = Math.round(at * fps)
        at += k.seconds
        return (
          <Sequence key={i} from={from} durationInFrames={Math.round(at * fps) - from}>
            {k.file
              ? <OffthreadVideo src={staticFile(`human/${k.file}`)} startFrom={Math.round(k.from * fps)} style={{ width: 1920, height: 1080, objectFit: 'cover' }} />
              : <Placeholder shot={k.shot} />}
            {k.screen && (
              <div style={{ position: 'absolute', right: 40, top: 100, width: 640, height: 360, overflow: 'hidden', borderRadius: 14, border: `2px solid ${c.wall}` }}>
                <OffthreadVideo muted src={staticFile(`human/${k.screen.file}`)} startFrom={Math.round(k.screen.from * fps)} style={{ width: 640, height: 360, objectFit: 'cover' }} />
              </div>
            )}
            {k.title && (
              <Rise at={0.3} style={{ position: 'absolute', left: 60, top: 90, padding: '14px 26px', borderRadius: 10, background: 'rgba(5,7,12,.9)', fontFamily: fonts.display, fontWeight: 700, fontSize: 52, color: c.text }}>{k.title}</Rise>
            )}
            {k.quote && (
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center' }}>
                <div style={{ maxWidth: 1500, padding: '10px 26px', borderRadius: 10, background: 'rgba(5,7,12,.9)', textAlign: 'center', fontFamily: fonts.text, color: c.text }}>
                  <div style={{ fontWeight: 600, fontSize: 40 }}>{k.english ?? k.quote}</div>
                  {k.english && <div style={{ fontSize: 26, color: c.dim }}>{k.quote}</div>}
                </div>
              </div>
            )}
          </Sequence>
        )
      })}
      <div style={{
        position: 'absolute', right: 40, top: 30, padding: '8px 18px', borderRadius: 999, border: `2px solid ${c.core}`,
        background: 'rgba(5,7,12,.85)', fontFamily: fonts.text, fontWeight: 600, fontSize: 24, color: c.text,
      }}>{human.tag}</div>
    </>
  )
}
