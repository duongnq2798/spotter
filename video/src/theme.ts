// The game's own colours (src/client/theme.ts), so the video and the game read as one thing. Bahnschrift and
// Segoe UI are Windows fonts; the video is rendered on Windows.
export const fonts = {
  display: '"Bahnschrift", "DIN Alternate", "Arial Narrow", sans-serif',
  text: '"Segoe UI", system-ui, Arial, sans-serif',
}

export const c = {
  bg: '#05070c',
  floor: '#0f1522',
  grid: '#172034',
  wall: '#4a5a7a',
  wallEdge: '#9fb3d9',
  runnerRing: '#56b4e9',
  sentry: '#d55e00',
  core: '#f0e442',
  go: '#56b4e9',
  danger: '#e69f00',
  text: '#f4f6fb',
  dim: '#9aa6bd',
}

export const ease = [0.16, 1, 0.3, 1] as const
