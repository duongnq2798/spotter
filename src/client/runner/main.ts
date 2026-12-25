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
  replayTicksPerFrame,
  startReplay,
  type Replay,
  type RoundLog,
} from '../../sim/replay';
import { createRunnerBot, runnerBotInput, type RunnerBot } from '../../sim/runnerBot';
import { createSpotterBot, spotterBotStep, type Callout, type SpotterBot } from '../../sim/spotterBot';
import { createWorld, stepWorld, type World } from '../../sim/world';
import { ATTRACT_AFTER_SECONDS, attractEvent, initialAttract, type AttractState } from '../attract';
import { acceptsConfirm, flowEvent, initialFlow, COUNTDOWN_SECONDS, type FlowEvent, type FlowState } from '../flow';
import { firstPad, padPresses, readPad, type PadSnapshot } from '../gamepad';
import { readKeyboard } from '../input';
import { spotterLink } from '../link';
import { createFixedStep } from '../loop';
import { connectRelay, relayUrl, UNREACHABLE_TEXT, type RelayConnection, type RelayStatus } from '../net';
import { keepCode } from '../liveness';
import { isKeyMessage, keyChannelName, oneDeviceLink } from '../keyRelay';
import { initialInitials, initialsEvent, initialsText, safeInitials, type InitialsInput, type InitialsState } from '../initials';
import { BOARD_SHOW, createBoard, localBoardStorage, type BoardEntry, type BoardMode } from '../leaderboard';
import { qrSvg } from '../qr';
import { setReducedMotion } from '../draw';
import { createSfx } from '../sfx';
import { CALLOUT_TEXT, createSpeaker } from '../speech';
import { applyTheme, THEME } from '../theme';
import { renderRunner } from './render';
import { renderReplay } from './replayRender';

const params = new URLSearchParams(location.search);
const seedParam = intParam('seed');
const roundSecondsParam = positiveParam('roundSeconds');
const attractAfter = positiveParam('attractAfter') ?? ATTRACT_AFTER_SECONDS;

applyTheme(document.documentElement, THEME);
setReducedMotion(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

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
  initials: $('initials'),
  initialsLetters: $('initials-letters'),
  resultsBoard: $('results-board'),
  resultsBoardTitle: $('results-board-title'),
  lobbyBoardDuo: $('lobby-board-duo'),
  lobbyBoardSolo: $('lobby-board-solo'),
  callout: $('callout'),
  seen: $('seen'),
  eventName: $('event-name'),
};

if (THEME.eventName) {
  ui.eventName.textContent = THEME.eventName;
  ui.eventName.hidden = false;
}

/** Kept on this screen only; a blocked or broken localStorage leaves it in memory for the session. */
const board = createBoard(
  localBoardStorage(
    (() => {
      try {
        return window.localStorage;
      } catch {
        return undefined;
      }
    })(),
  ),
);
/** Initials being entered after a round that made the board, and the entry saved from them. */
let entry: InitialsState | null = null;
let saved: BoardEntry | null = null;
const BOARD_TITLE: Record<BoardMode, string> = { duo: 'Pairs', solo: 'Solo with bot' };

/** Staff reset: `?resetLeaderboard=1`, confirmed in a dialog; nothing in the lobby offers it. */
if (params.get('resetLeaderboard') === '1') {
  if (confirm('Clear the leaderboard on this screen?')) board.reset();
  params.delete('resetLeaderboard');
  const rest = params.toString();
  history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}`);
}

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
/** The end-of-round replay, played during the replay stage of results. */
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
/** The first connected gamepad as read on the last tick, for spotting new presses. */
let pad: PadSnapshot | null = null;
const fixed = createFixedStep(TICK, 0.25);
const url = relayUrl(location, import.meta.env.VITE_RELAY_URL as string | undefined);
/** Wait between asks for this tab's own code while the relay still holds the old connection. */
const ROOM_RETRY_MS = 2000;
const SPOTTER_LOST_TEXT = 'Spotter disconnected — open the link again';
const speaker = createSpeaker('speechSynthesis' in window ? window.speechSynthesis : undefined);
const AudioCtor: typeof AudioContext | undefined =
  window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
/** Sound effects, made on the first key or pad press. Only the real round makes sound, never the demo. */
const sfx = createSfx(AudioCtor ? () => new AudioCtor() : undefined);
/** The countdown number last shown, so each new number (3, 2, 1) plays one count cue. */
let shownCount = '';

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
  const prevStage = flow.stage;
  flow = flowEvent(flow, e);
  if (flow.phase !== prev) enterPhase(flow.phase);
  if (flow.stage !== prevStage) enterStage();
  updateOverlay();
}

function enterStage(): void {
  entry = flow.stage === 'initials' ? initialInitials() : null;
  if (flow.stage === 'score') {
    ui.resultsBoard.dataset.testid = `board-${flow.mode}`;
    renderBoard(ui.resultsBoard, flow.mode, saved);
  }
}

/** One input while initials are being entered; the third confirm saves them. */
function initialsInput(i: InitialsInput): void {
  if (!entry || !world) return;
  entry = initialsEvent(entry, i);
  if (entry.done) {
    saved = { initials: safeInitials(initialsText(entry)), score: world.score, mode: flow.mode, at: Date.now() };
    board.add(saved);
    applyFlow({ type: 'initials-done' });
  }
  updateOverlay();
}

/**
 * A mode's top `show` rows; a new entry ranked below them is shown after a gap. The lobby shows fewer rows, so the
 * QR code and the room code still fit on a 16:9 screen when both lists are full.
 */
function renderBoard(ol: HTMLElement, mode: BoardMode, highlight: BoardEntry | null, show = BOARD_SHOW): void {
  const list = board.entries(mode);
  ol.replaceChildren();
  if (list.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No scores yet';
    ol.append(li);
    return;
  }
  const row = (e: BoardEntry, rank: number) => {
    const li = document.createElement('li');
    if (e === highlight || (highlight && e.at === highlight.at && e.initials === highlight.initials && e.score === highlight.score)) {
      li.className = 'new';
      li.dataset.testid = 'board-new';
    }
    const r = document.createElement('span');
    r.className = 'rank';
    r.textContent = `${rank + 1}.`;
    const name = document.createElement('span');
    name.textContent = e.initials;
    const score = document.createElement('span');
    score.textContent = String(e.score);
    li.append(r, name, score);
    ol.append(li);
  };
  list.slice(0, show).forEach(row);
  const at = highlight ? list.findIndex(e => e.at === highlight.at && e.initials === highlight.initials && e.score === highlight.score) : -1;
  if (at >= show) {
    const gap = document.createElement('li');
    gap.className = 'gap';
    gap.textContent = '…';
    ol.append(gap);
    row(list[at], at);
  }
}

/** Rows per list in the lobby (the score panel shows BOARD_SHOW). */
const LOBBY_BOARD_ROWS = 3;

function renderLobbyBoards(): void {
  renderBoard(ui.lobbyBoardDuo, 'duo', null, LOBBY_BOARD_ROWS);
  renderBoard(ui.lobbyBoardSolo, 'solo', null, LOBBY_BOARD_ROWS);
}
renderLobbyBoards();

function enterPhase(phase: Phase): void {
  if (phase === 'countdown') {
    seed = seedParam ?? Math.floor(Math.random() * 0x7fffffff);
    world = createWorld(buildRound(seed), roundSecondsParam ? { roundSeconds: roundSecondsParam } : undefined);
    tickCount = 0;
    log = createLog(seed, world.roundSeconds);
    bot = flow.mode === 'solo' ? createSpotterBot(world.setup.layout) : null;
    shownCount = '';
    sendRound();
    sendSnap();
    return;
  }
  if (phase === 'lobby') {
    world = null;
    bot = null;
    log = null;
    replay = null;
    saved = null;
    renderLobbyBoards();
  }
  if (phase === 'playing') sfx.play('go');
  if (phase === 'results') {
    // A callout still being spoken must not run on into the replay.
    speaker.stop();
    sfx.play('end');
    replay = log ? startReplay(log) : null;
    sendSnap();
  }
  sendRound();
}

/** A ping from the Spotter (a phone or the bot), logged for the replay. */
function tapAt(at: { x: number; y: number }): void {
  if (!world) return;
  const ping = addPing(world, at);
  sfx.play(ping.kind === 'danger' ? 'ping-danger' : 'ping-go');
  if (log) logTap(log, at);
}

/** A spoken callout from the bot Spotter: heard only while a solo round is being played. */
function onCallout(word: Callout): void {
  if (flow.mode !== 'solo' || flow.phase !== 'playing') return;
  speaker.say(word);
  // Shown as text too, even when muted: a loud booth, or a player who cannot hear it.
  ui.callout.textContent = CALLOUT_TEXT[word];
  calloutFor = CALLOUT_SHOW_SECONDS;
}

/** How long a callout stays on screen as text. */
const CALLOUT_SHOW_SECONDS = 1.2;
let calloutFor = 0;

/** The replay stage of results shows the replay; initials and the score panel come after. */
function replaying(): boolean {
  return flow.stage === 'replay' && replay !== null;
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

/** The browser's gamepads; a browser without the API, or one that refuses it, has none. */
function gamepads(): readonly (Gamepad | null)[] {
  try {
    return navigator.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}

/**
 * Reads the first pad once per tick. Each new press goes through pressKey, so a pad does what the keys do (and ends
 * the demo and unlocks sound). An arrow press from the pad is only a press: it must not stay in `keys` as if held.
 */
function pollPad(): void {
  const now = firstPad(gamepads());
  const presses = padPresses(pad, now);
  pad = now;
  for (const code of presses) {
    const wasHeld = keys.has(code);
    pressKey(code, false);
    if (!wasHeld) keys.delete(code);
  }
}

function tick(): void {
  pollPad();
  applyFlow({ type: 'tick', dt: TICK });
  tickDemo();
  if (calloutFor > 0) calloutFor -= TICK;
  if (flow.phase === 'playing' && world) {
    if (bot) {
      for (const a of spotterBotStep(bot, world, TICK)) {
        if (a.type === 'tap') tapAt(a.at);
        else onCallout(a.word);
      }
    }
    // The keyboard wins when it gives a direction, so a pad can never be the only way to stop the Runner.
    const typed = readKeyboard(keys);
    const input = typed.x !== 0 || typed.y !== 0 ? typed : readPad(pad);
    for (const ev of stepWorld(world, input, TICK)) {
      if (ev.type === 'core') sfx.play('core');
      else if (ev.type === 'spotted') sfx.play('spotted');
    }
    if (log) logStep(log, input);
    if (world.over) applyFlow({ type: 'world-over', qualifies: board.qualifies(flow.mode, world.score) });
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
  // Seen by a sentry: says why a life went while the Runner is frozen, in the place of the bot's last callout.
  const frozen = p === 'playing' && world !== null && world.runner.frozenFor > 0;
  ui.seen.hidden = !frozen;
  ui.callout.hidden = p !== 'playing' || calloutFor <= 0 || frozen;
  ui.cornerCode.hidden = p === 'lobby';
  ui.results.hidden = flow.stage !== 'score';
  ui.initials.hidden = flow.stage !== 'initials';
  if (entry) {
    const spans = ui.initialsLetters.children;
    const text = initialsText(entry);
    for (let i = 0; i < 3; i++) {
      setText(spans[i] as HTMLElement, text[i]);
      spans[i].classList.toggle('at', i === entry.pos);
    }
  }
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
  if (p === 'countdown') {
    const n = String(Math.max(1, Math.ceil(COUNTDOWN_SECONDS - flow.phaseTime)));
    if (n !== shownCount) {
      shownCount = n;
      sfx.play('count');
    }
    setText(ui.countdown, n);
  }
  if (world) {
    const t = Math.max(0, Math.ceil(world.timeLeft));
    setText(ui.hudCores, `Cores ${world.score}`);
    setText(ui.hudLives, '♥'.repeat(world.lives) + '♡'.repeat(Math.max(0, LIVES - world.lives)));
    setText(ui.hudTime, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    if (p === 'results') {
      setText(ui.resultsReason, world.over === 'lives' ? 'Out of lives' : 'Time is up');
      setText(ui.resultsScore, `Score ${world.score}`);
      setText(ui.resultsBoardTitle, BOARD_TITLE[flow.mode]);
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
  // Browsers start audio only after a user gesture. A key relayed from a Spotter window is not one in this window,
  // so the resume may be refused there; that stays silent.
  sfx.unlock();
  attract = attractEvent(attract, { type: 'input' });
  if (demo) {
    demo = null;
    updateOverlay();
  }
  if (flow.stage === 'initials') {
    const confirm = (code === 'Space' || code === 'Enter') && !repeat;
    if (confirm && !acceptsConfirm(flow)) {
      applyFlow({ type: 'early-confirm' });
      return true;
    }
    const input: InitialsInput | null =
      code === 'ArrowUp' || code === 'KeyW' ? 'up'
      : code === 'ArrowDown' || code === 'KeyS' ? 'down'
      : code === 'ArrowLeft' || code === 'KeyA' ? 'left'
      : code === 'ArrowRight' || code === 'KeyD' ? 'right'
      : confirm ? 'confirm'
      : null;
    if (input) initialsInput(input);
    else if (code === 'Escape' && !repeat) applyFlow({ type: 'initials-done' });
    return input !== null || code === 'Space' || code === 'Escape' || code === 'Enter';
  }
  if (code === 'Space') {
    if (!repeat) applyFlow({ type: 'start' });
    return true;
  }
  if (code === 'KeyB') {
    if (!repeat) applyFlow({ type: 'start-solo' });
  } else if (code === 'KeyM') {
    if (!repeat) {
      // One mute for the voice and the effects.
      const m = !sfx.muted();
      speaker.setMuted(m);
      sfx.setMuted(m);
      ui.hudMute.hidden = !m;
    }
  } else if (MOVE_KEYS.has(code)) {
    keys.add(code);
    return true;
  }
  return false;
}

/**
 * B and M follow the letter printed on the key, on any layout (an AZERTY M sits where QWERTY has ;). The key in
 * the B or M position that types another letter is not B or M. Every other key goes by its position (e.code).
 */
function keyFor(e: KeyboardEvent): string {
  const letter = (e.key ?? '').toLowerCase();
  if (letter === 'b') return 'KeyB';
  if (letter === 'm') return 'KeyM';
  return e.code === 'KeyB' || e.code === 'KeyM' ? '' : e.code;
}

window.addEventListener('keydown', e => {
  if (pressKey(keyFor(e), e.repeat)) e.preventDefault();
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
