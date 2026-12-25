import type { AnyMsg, Phase } from '../../net/protocol';
import { isRoomCode } from '../../net/roomCode';
import type { Snapshot } from '../../net/snapshot';
import { LIVES } from '../../sim/constants';
import { buildRound, type RoundSetup } from '../../sim/round';
import { fitCanvas, setReducedMotion } from '../draw';
import { fitArena, screenToWorld, type Fit, type Insets } from '../fit';
import { shouldReconnect } from '../liveness';
import { connectRelay, relayUrl, retryDelay, UNREACHABLE_TEXT, type RelayConnection, type RelayStatus } from '../net';
import { isKeyMessage, keyChannelName, RUNNER_KEYS, type KeyMessage } from '../keyRelay';
import { landscapeHint } from '../orientation';
import { applyTheme, THEME } from '../theme';
import { keepAwake } from '../wake';
import { LOCAL_RING_SECONDS, renderSpotter, type LocalRing } from './render';

const PADDING = 8;
/** How long to wait before asking the relay again after "no game" or a lost game screen. */
const REJOIN_MS = 2000;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('map');
const statusEl = $('status');
const infoEl = $('info');
const topEl = $('top');
const hintEl = $('hint');
const briefEl = $('brief');
const form = $<HTMLFormElement>('join');
const input = $<HTMLInputElement>('room-input');
const formHint = $('join-hint');
const ctx = canvas.getContext('2d')!;
applyTheme(document.documentElement, THEME);
setReducedMotion(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

const url = relayUrl(location, import.meta.env.VITE_RELAY_URL as string | undefined);

let room = '';
let conn: RelayConnection | null = null;
let relayStatus: RelayStatus = 'connecting';
let rejoinTimer: ReturnType<typeof setTimeout> | undefined;
/** Rejoins in a row without being let in; each waits longer (2 s, 4 s, 8 s, then 15 s), so an open page stays cheap. */
let rejoins = 0;
let setup: RoundSetup | null = null;
let phase: Phase | null = null;
let snap: Snapshot | null = null;
let snapAt = 0;
/** When the last message from the relay arrived (seconds, performance clock); used to spot a dead link mid-round. */
let lastMessageAt = 0;
let fit: Fit = fitArena(1, 1, PADDING);
const rings: LocalRing[] = [];

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function setStatus(text: string): void {
  setText(statusEl, text);
}

/** Shows the map, or hides it; without a map, `brief` shows the Spotter's job (joined and waiting for a round). */
function showMap(show: boolean, brief = false): void {
  briefEl.hidden = !brief;
  canvas.hidden = !show;
  topEl.hidden = !show;
  // No map means no round (waiting, an error or a lost game screen): let the phone sleep again.
  if (!show) setAwake(false);
}

let stopAwake: (() => void) | null = null;

/** Keeps the screen on while a round is on, so the Spotter's phone does not sleep mid-round. */
function setAwake(on: boolean): void {
  if (on && !stopAwake) stopAwake = keepAwake(navigator, document);
  else if (!on && stopAwake) {
    stopAwake();
    stopAwake = null;
  }
}

function connect(): void {
  clearTimeout(rejoinTimer);
  conn?.close();
  setStatus('Connecting…');
  lastMessageAt = performance.now() / 1000;
  relayStatus = 'connecting';
  conn = connectRelay(url, { type: 'join', room, role: 'spotter' }, onMessage, onRelayStatus);
}

function onRelayStatus(s: RelayStatus): void {
  relayStatus = s;
  if (s === 'unreachable') setStatus(UNREACHABLE_TEXT);
  else if (s === 'connecting') setStatus('Connecting…');
  // 'open': the relay's answer to join (joined, or an error) sets the status line next.
}

function rejoinLater(): void {
  conn?.close();
  conn = null;
  clearTimeout(rejoinTimer);
  rejoinTimer = setTimeout(connect, retryDelay(++rejoins, REJOIN_MS));
}

/** Joined and waiting: says the phone is connected and who starts the round. */
const LOBBY_TEXT = 'Connected — waiting for the Runner to press Space';

function statusForPhase(): string {
  switch (phase) {
    case 'countdown':
      return 'Get ready: the round is starting';
    case 'playing':
      if (snap?.f === 1) return 'A sentry saw the Runner: 1 life lost';
      return 'Tap a sentry = danger · tap the floor = go';
    case 'results':
      return snap ? `Round over · score ${snap.score}` : 'Round over';
    default:
      return LOBBY_TEXT;
  }
}

function onMessage(m: AnyMsg): void {
  lastMessageAt = performance.now() / 1000;
  switch (m.type) {
    case 'joined':
      rejoins = 0;
      phase = null;
      showMap(false, true);
      setStatus(LOBBY_TEXT);
      break;
    case 'error':
      if (m.reason === 'room-full') {
        // Usually another phone is playing; sometimes it is this phone's own old connection that the relay has not
        // dropped yet (on LAN within about 10 s; hosted, as soon as it has missed two keepalives). Keep asking quietly.
        showMap(false);
        setStatus('Room full: another phone is the Spotter. Trying again…');
        rejoinLater();
      } else if (m.reason === 'no-host') {
        showMap(false);
        setStatus('No game with this code');
        rejoinLater();
      }
      break;
    case 'peer':
      if (m.role === 'host' && !m.connected) {
        phase = null;
        snap = null;
        showMap(false);
        setStatus('Game screen disconnected');
        rejoinLater();
      }
      break;
    case 'round':
      if (!setup || setup.seed !== m.seed) setup = buildRound(m.seed);
      phase = m.phase;
      if (phase === 'lobby' || phase === 'countdown') snap = null;
      showMap(phase !== 'lobby', phase === 'lobby');
      setAwake(phase === 'countdown' || phase === 'playing');
      setStatus(statusForPhase());
      break;
    case 'snap':
      snap = m.s;
      snapAt = performance.now() / 1000;
      if (phase === 'playing' || phase === 'results') setStatus(statusForPhase());
      break;
    default:
      break;
  }
}

function updateInfo(): void {
  if (!snap) return setText(infoEl, '');
  const t = Math.max(0, Math.ceil(snap.t / 10));
  const time = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const hearts = '♥'.repeat(snap.lives) + '♡'.repeat(Math.max(0, LIVES - snap.lives));
  setText(infoEl, `${time}   ${hearts}   ◆ ${snap.score}`);
}

/**
 * Joins again when a round is on but an open link has gone quiet (phone woke from sleep, Wi-Fi changed). While
 * the link is not open, connectRelay is already retrying, and starting over would reset its failure count.
 */
function checkLink(): void {
  if (conn && relayStatus === 'open' && shouldReconnect(phase, lastMessageAt, performance.now() / 1000)) connect();
}

/** Keeps the arena clear of the time bar at the top and the status bar at the bottom, so nothing is hidden. */
function insets(): Insets {
  return { top: topEl.hidden ? 0 : topEl.offsetHeight, bottom: statusEl.offsetHeight };
}

function frame(): void {
  const now = performance.now() / 1000;
  checkLink();
  while (rings.length > 0 && now - rings[0].at > LOCAL_RING_SECONDS) rings.shift();
  if (!canvas.hidden && setup) {
    hintEl.hidden = !landscapeHint(window.innerWidth, window.innerHeight);
    const { w, h, dpr } = fitCanvas(canvas);
    fit = fitArena(w, h, PADDING, insets());
    renderSpotter(ctx, dpr, fit, setup.layout, snap, snap ? now - snapAt : 0, rings, now);
    updateInfo();
  }
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (phase !== 'playing' || !conn) return;
  const box = canvas.getBoundingClientRect();
  const p = screenToWorld(fitArena(box.width, box.height, PADDING, insets()), { x: e.clientX - box.left, y: e.clientY - box.top });
  if (!p) return;
  conn.send({ type: 'tap', x: Math.round(p.x), y: Math.round(p.y) });
  rings.push({ x: p.x, y: p.y, at: performance.now() / 1000 });
});

function start(code: string): void {
  room = code;
  form.hidden = true;
  history.replaceState(null, '', `${location.pathname}?room=${code}`);
  connect();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkLink();
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const code = input.value.trim().toUpperCase();
  if (isRoomCode(code)) start(code);
  else setText(formHint, 'Use the 4 characters shown on the big screen.');
});

const fromUrl = (new URLSearchParams(location.search).get('room') ?? '').trim().toUpperCase();
/** Read before `start` rewrites the address bar. */
const oneDevice = new URLSearchParams(location.search).get('one') === '1';
if (isRoomCode(fromUrl)) {
  start(fromUrl);
} else {
  form.hidden = false;
  setStatus('Enter the room code from the big screen');
  input.focus();
}

/**
 * Opened from the big screen's "two players, one computer" link (`one=1`): clicking the map gives this window the
 * keyboard, so the Runner's keys are passed back to the big screen in the same browser.
 */
if (oneDevice && isRoomCode(fromUrl) && typeof BroadcastChannel !== 'undefined') {
  const keys = new BroadcastChannel(keyChannelName(fromUrl));
  const send = (m: KeyMessage): void => {
    if (isKeyMessage(m)) keys.postMessage(m);
  };
  window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement || !RUNNER_KEYS.has(e.code)) return;
    e.preventDefault();
    send({ type: 'spotter-key', code: e.code, down: true, repeat: e.repeat });
  });
  window.addEventListener('keyup', e => {
    if (RUNNER_KEYS.has(e.code)) send({ type: 'spotter-key', code: e.code, down: false, repeat: false });
  });
  window.addEventListener('blur', () => send({ type: 'spotter-key', code: '*', down: false, repeat: false }));
}
requestAnimationFrame(frame);
