import type { AnyMsg, Phase } from '../../net/protocol';
import { makeRoomCode } from '../../net/roomCode';
import { toSnapshot } from '../../net/snapshot';
import { LIVES, ROUND_SECONDS, TICK } from '../../sim/constants';
import { addPing } from '../../sim/pings';
import { createRng } from '../../sim/rng';
import { buildRound } from '../../sim/round';
import {
  advanceReplay,
  createLog,
  logStep,
  logTap,
  REPLAY_SECONDS,
  replayTicksPerFrame,
  startReplay,
  type Replay,
  type RoundLog,
} from '../../sim/replay';
import { createRunnerBot, runnerBotInput, type RunnerBot } from '../../sim/runnerBot';
import { createSpotterBot, spotterBotStep, type Callout, type SpotterBot } from '../../sim/spotterBot';
import { createWorld, stepWorld, type World } from '../../sim/world';
import { ATTRACT_AFTER_SECONDS, attractEvent, initialAttract, type AttractState } from '../attract';
import { flowEvent, initialFlow, COUNTDOWN_SECONDS, type FlowEvent, type FlowState } from '../flow';
import { readKeyboard } from '../input';
import { spotterLink } from '../link';
import { createFixedStep } from '../loop';
import { connectRelay, relayUrl, UNREACHABLE_TEXT, type RelayConnection, type RelayStatus } from '../net';
import { keepCode } from '../liveness';
import { isKeyMessage, keyChannelName, oneDeviceLink } from '../keyRelay';
import { qrSvg } from '../qr';
import { createSpeaker } from '../speech';
import { renderRunner } from './render';
import { renderReplay } from './replayRender';

const params = new URLSearchParams(location.search);
const seedParam = intParam('seed');
const roundSecondsParam = positiveParam('roundSeconds');
const attractAfter = positiveParam('attractAfter') ?? ATTRACT_AFTER_SECONDS;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const $ = (id: string) => document.getElementById(id)!;
const ui = {
  lobby: $('lobby'),
  code: $('code'),
  link: $('link'),
  qr: $('qr'),
  lobbyStatus: $('lobby-status'),
  lobbySolo: $('lobby-solo'),
  countdown: $('countdown'),
  hud: $('hud'),
  hudCores: $('hud-cores'),
  hudLives: $('hud-lives'),
  hudTime: $('hud-time'),
  hudMute: $('hud-mute'),
  cornerCode: $('corner-code'),
  banner: $('banner'),
  results: $('results'),
  resultsReason: $('results-reason'),
  resultsScore: $('results-score'),
  replayBox: $('replay'),
  demoTag: $('demo-tag'),
  oneDevice: $('one-device') as HTMLAnchorElement,
};

let flow: FlowState = initialFlow();
let world: World | null = null;
let seed = seedParam ?? 0;
let tickCount = 0;
/** The bot Spotter of a solo round, and the log of the current round (inputs and taps) for the replay. */
let bot: SpotterBot | null = null;
let log: RoundLog | null = null;
/**
 * Attract mode: a demo round the two bots play under the lobby while nobody is using the screen. Kept apart from
 * `world` so nothing about it is ever sent to the relay, and it makes no sound.
 */
let attract: AttractState = initialAttract(1);
let demo: { world: World; runner: RunnerBot; spotter: SpotterBot } | null = null;
/** The end-of-round replay, played during the first REPLAY_SECONDS of results. */
let replay: Replay | null = null;
let roomCode = '';
let codeAttempt = 0;
/** The code the relay last let this tab hold, and since when a rejoin with it has been refused. */
let heldCode: string | null = null;
let refusedSince: number | null = null;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let conn: RelayConnection | null = null;
let relayStatus: RelayStatus = 'connecting';
const keys = new Set<string>();
const fixed = createFixedStep(TICK, 0.25);
const url = relayUrl(location, import.meta.env.VITE_RELAY_URL as string | undefined);
/** Wait between asks for this tab's own code while the relay still holds the old connection. */
const ROOM_RETRY_MS = 2000;
const SPOTTER_LOST_TEXT = 'Spotter disconnected — open the link again';
const speaker = createSpeaker('speechSynthesis' in window ? window.speechSynthesis : undefined);

function intParam(name: string): number | null {
  const v = Number(params.get(name));
  return params.has(name) && Number.isInteger(v) ? v : null;
}

function positiveParam(name: string): number | null {
  const v = Number(params.get(name));
  return params.has(name) && Number.isFinite(v) && v > 0 ? v : null;
}

/** Picks a room code and joins the relay as host; a taken code makes a new one. */
function joinRoom(): void {
  roomCode = makeRoomCode(createRng(Date.now() + codeAttempt++));
  const link = spotterLink(location.origin, import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined, roomCode);
  ui.code.textContent = roomCode;
  ui.link.textContent = link;
  ui.oneDevice.href = oneDeviceLink(location.origin, roomCode);
  listenForSpotterKeys(roomCode);
  ui.qr.innerHTML = qrSvg(link);
  ui.cornerCode.textContent = `Room ${roomCode}`;
  connectHost();
}

/** Joins the relay as host with the current code. */
function connectHost(): void {
  clearTimeout(retryTimer);
  conn?.close();
  conn = connectRelay(url, { type: 'join', room: roomCode, role: 'host' }, onMessage, s => {
    relayStatus = s;
    updateOverlay();
  });
}

/**
 * Our own code refused: after a network blip the relay may still hold this tab's old connection, so ask for the
 * same code again for a while (the Spotter's link stays valid). A code that was never ours is simply replaced.
 */
function onRoomTaken(): void {
  const now = Date.now();
  if (heldCode === roomCode) {
    refusedSince ??= now;
    if (keepCode(refusedSince, now)) {
      conn?.close();
      conn = null;
      retryTimer = setTimeout(connectHost, ROOM_RETRY_MS);
      return;
    }
  }
  heldCode = null;
  refusedSince = null;
  joinRoom();
}

function onMessage(m: AnyMsg): void {
  switch (m.type) {
    case 'joined':
      heldCode = roomCode;
      refusedSince = null;
      // A fresh (or re-made) room never has a spotter in it yet.
      if (flow.spotterConnected) applyFlow({ type: 'spotter', connected: false });
      break;
    case 'error':
      if (m.reason === 'room-taken') onRoomTaken();
      break;
    case 'peer':
      if (m.role !== 'spotter') break;
      applyFlow({ type: 'spotter', connected: m.connected });
      if (m.connected) {
        sendRound();
        sendSnap();
      }
      break;
    case 'tap':
      // In a solo round the bot is the Spotter; a phone that joined only watches.
      if (flow.phase === 'playing' && flow.mode === 'duo') tapAt({ x: m.x, y: m.y });
      break;
    default:
      break;
  }
}

function roundSeconds(): number {
  return world?.roundSeconds ?? roundSecondsParam ?? ROUND_SECONDS;
}

function sendRound(): void {
  conn?.send({ type: 'round', seed, phase: flow.phase, roundSeconds: roundSeconds() });
}

function sendSnap(): void {
  if (world) conn?.send({ type: 'snap', s: toSnapshot(world) });
}

function applyFlow(e: FlowEvent): void {
  const prev = flow.phase;
  flow = flowEvent(flow, e);
  if (flow.phase !== prev) enterPhase(flow.phase);
  updateOverlay();
}

function enterPhase(phase: Phase): void {
  if (phase === 'countdown') {
    seed = seedParam ?? Math.floor(Math.random() * 0x7fffffff);
    world = createWorld(buildRound(seed), roundSecondsParam ? { roundSeconds: roundSecondsParam } : undefined);
    tickCount = 0;
    log = createLog(seed, world.roundSeconds);
    bot = flow.mode === 'solo' ? createSpotterBot(world.setup.layout) : null;
    sendRound();
    sendSnap();
    return;
  }
  if (phase === 'lobby') {
    world = null;
    bot = null;
    log = null;
    replay = null;
  }
  if (phase === 'results') {
    replay = log ? startReplay(log) : null;
    sendSnap();
  }
  sendRound();
}

/** A ping from the Spotter (a phone or the bot), logged for the replay. */
function tapAt(at: { x: number; y: number }): void {
  if (!world) return;
  addPing(world, at);
  if (log) logTap(log, at);
}

/** A spoken callout from the bot Spotter: heard only while a solo round is being played. */
function onCallout(word: Callout): void {
  if (flow.mode === 'solo' && flow.phase === 'playing') speaker.say(word);
}

/** The first REPLAY_SECONDS of results show the replay; the score panel comes after. */
function replaying(): boolean {
  return flow.phase === 'results' && flow.phaseTime < REPLAY_SECONDS && replay !== null;
}

function newDemo(seed: number): NonNullable<typeof demo> {
  const w = createWorld(buildRound(seed));
  return { world: w, runner: createRunnerBot(), spotter: createSpotterBot(w.setup.layout) };
}

/** Starts, steps and stops the demo round. */
function tickDemo(): void {
  attract = attractEvent(attract, { type: 'tick', dt: TICK, lobby: flow.phase === 'lobby', spotter: flow.spotterConnected }, attractAfter);
  if (!attract.demo) {
    if (demo) {
      demo = null;
      updateOverlay();
    }
    return;
  }
  if (!demo) {
    demo = newDemo(attract.demoSeed);
    updateOverlay();
  }
  const d = demo;
  for (const a of spotterBotStep(d.spotter, d.world, TICK)) if (a.type === 'tap') addPing(d.world, a.at);
  stepWorld(d.world, runnerBotInput(d.runner, d.world, TICK), TICK);
  if (d.world.over) {
    attract = attractEvent(attract, { type: 'demo-over' });
    demo = newDemo(attract.demoSeed);
  }
}

function tick(): void {
  applyFlow({ type: 'tick', dt: TICK });
  tickDemo();
  if (flow.phase === 'playing' && world) {
    if (bot) {
      for (const a of spotterBotStep(bot, world, TICK)) {
        if (a.type === 'tap') tapAt(a.at);
        else onCallout(a.word);
      }
    }
    const input = readKeyboard(keys);
    stepWorld(world, input, TICK);
    if (log) logStep(log, input);
    if (world.over) applyFlow({ type: 'world-over' });
  }
  if (replaying() && replay && log) advanceReplay(replay, log, replayTicksPerFrame(log, TICK));
  if ((flow.phase === 'countdown' || flow.phase === 'playing') && ++tickCount % 3 === 0) sendSnap();
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function updateOverlay(): void {
  const p = flow.phase;
  ui.lobby.hidden = p !== 'lobby';
  ui.lobby.classList.toggle('demo', demo !== null);
  ui.demoTag.hidden = demo === null;
  ui.countdown.hidden = p !== 'countdown';
  ui.hud.hidden = p !== 'countdown' && p !== 'playing';
  ui.cornerCode.hidden = p === 'lobby';
  ui.results.hidden = p !== 'results' || replaying();
  ui.replayBox.hidden = !replaying();
  const unreachable = relayStatus === 'unreachable';
  ui.banner.hidden = !(flow.spotterLost || (unreachable && p !== 'lobby'));
  setText(ui.banner, unreachable ? UNREACHABLE_TEXT : SPOTTER_LOST_TEXT);
  setText(
    ui.lobbyStatus,
    unreachable ? UNREACHABLE_TEXT : flow.spotterConnected ? 'Spotter connected — press Space' : 'Waiting for the Spotter…',
  );
  // The B hint only while B can work: with a phone connected, Space starts the round.
  ui.lobbySolo.hidden = flow.spotterConnected;
  ui.lobbyStatus.classList.toggle('ready', flow.spotterConnected && !unreachable);
  ui.lobbyStatus.classList.toggle('warn', unreachable);
  if (p === 'countdown') setText(ui.countdown, String(Math.max(1, Math.ceil(COUNTDOWN_SECONDS - flow.phaseTime))));
  if (world) {
    const t = Math.max(0, Math.ceil(world.timeLeft));
    setText(ui.hudCores, `Cores ${world.score}`);
    setText(ui.hudLives, '♥'.repeat(world.lives) + '♡'.repeat(Math.max(0, LIVES - world.lives)));
    setText(ui.hudTime, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    if (p === 'results') {
      setText(ui.resultsReason, world.over === 'lives' ? 'Out of lives' : 'Time is up');
      setText(ui.resultsScore, `Score ${world.score}`);
    }
  }
}

function frame(now: number): void {
  const ticks = fixed.advance((now - last) / 1000);
  last = now;
  for (let i = 0; i < ticks; i++) tick();
  if (replaying() && replay) renderReplay(canvas, replay, now / 1000);
  else renderRunner(canvas, world ?? demo?.world ?? null, now / 1000);
  requestAnimationFrame(frame);
}

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/**
 * Handles one Runner key, pressed here or passed on by a Spotter window on this computer. Returns whether the key is
 * the game's, so the page's own handler can stop the browser from scrolling.
 */
function pressKey(code: string, repeat: boolean): boolean {
  attract = attractEvent(attract, { type: 'input' });
  if (demo) {
    demo = null;
    updateOverlay();
  }
  if (code === 'Space') {
    if (!repeat) applyFlow({ type: 'start' });
    return true;
  }
  if (code === 'KeyB') {
    if (!repeat) applyFlow({ type: 'start-solo' });
  } else if (code === 'KeyM') {
    if (!repeat) {
      speaker.setMuted(!speaker.muted());
      ui.hudMute.hidden = !speaker.muted();
    }
  } else if (MOVE_KEYS.has(code)) {
    keys.add(code);
    return true;
  }
  return false;
}

window.addEventListener('keydown', e => {
  if (pressKey(e.code, e.repeat)) e.preventDefault();
});
window.addEventListener('keyup', e => keys.delete(e.code));

/**
 * Two players on one computer: the Spotter's window takes the keyboard focus with every click on its map, so it
 * passes the Runner's keys back over a same-origin channel for this room.
 */
let keyChannel: BroadcastChannel | null = null;
ui.oneDevice.addEventListener('click', e => {
  if (window.open(ui.oneDevice.href, `spotter-${roomCode}`, 'popup,width=900,height=640')) e.preventDefault();
});

function listenForSpotterKeys(code: string): void {
  keyChannel?.close();
  keyChannel = null;
  if (typeof BroadcastChannel === 'undefined') return;
  keyChannel = new BroadcastChannel(keyChannelName(code));
  keyChannel.onmessage = e => {
    const m: unknown = e.data;
    if (!isKeyMessage(m)) return;
    if (m.code === '*') keys.clear();
    else if (m.down) pressKey(m.code, m.repeat);
    else keys.delete(m.code);
  };
}
window.addEventListener('blur', () => keys.clear());

if (params.get('debug') === '1') {
  (window as unknown as { __spotter: unknown }).__spotter = { world: () => world, flow: () => flow, log: () => log, replay: () => replay,
    demo: () => attract.demo, demoWorld: () => demo?.world ?? null };
}

joinRoom();
updateOverlay();
let last = performance.now();
requestAnimationFrame(frame);
