/**
 * The one place an event sets its colours and name. The shipped theme is Spotter's own: colour-blind-safe hues
 * (Okabe–Ito), lightened where needed to read on a dark background, and no event name or third-party logo.
 */

export type ThemeColor =
  | 'bg' | 'floor' | 'grid' | 'wall' | 'wallEdge' | 'runner' | 'runnerRing' | 'frozen'
  | 'sentry' | 'sentryEye' | 'core' | 'go' | 'danger' | 'text' | 'dim';

export interface Theme {
  /** Shown above the lobby and in the tab title when set. */
  eventName: string | null;
  /** Each '#rrggbb'. */
  colors: Record<ThemeColor, string>;
}

export const THEME: Theme = {
  eventName: null,
  colors: {
    bg: '#05070c',
    floor: '#0f1522',
    grid: '#172034',
    wall: '#4a5a7a',
    wallEdge: '#9fb3d9',
    runner: '#ffffff',
    runnerRing: '#56b4e9',
    frozen: '#8a94a6',
    sentry: '#d55e00',
    sentryEye: '#fff3e0',
    core: '#f0e442',
    go: '#56b4e9',
    danger: '#e69f00',
    text: '#f4f6fb',
    dim: '#9aa6bd',
  },
};

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** WCAG 2 contrast ratio of two '#rrggbb' colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `#rrggbb` at `alpha`, as CSS rgba(). */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Sets the pages' CSS colour variables, and the event name in the tab title, from the theme. */
export function applyTheme(root: HTMLElement, t: Theme): void {
  const c = t.colors;
  const vars: Record<string, string> = { bg: c.bg, text: c.text, dim: c.dim, go: c.go, core: c.core, danger: c.danger, sentry: c.sentry };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--${k}`, v);
  if (t.eventName) document.title = `Spotter · ${t.eventName}`;
}
