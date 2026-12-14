import { DurableObject } from 'cloudflare:workers';
import { parseMessage, type JoinMsg, type RelayMsg, type Role } from '../src/net/protocol';
import { createRelayCore, type RelayCore } from '../server/relayCore';
import type { ConnId } from '../server/rooms';
import { isStale, keepChecking, mayEvict, restoreRoom } from './liveness';

/** What each socket carries across hibernation (the object's memory is reset when it hibernates). */
interface Attachment {
  id: ConnId;
  room: string;
  connectedAt: number;
  join?: JoinMsg;
}

/** How often, while game traffic flows, the object looks for sockets that stopped sending their keepalive `ping`. */
const CHECK_MS = 5000;
const BAD = JSON.stringify({ type: 'error', reason: 'bad-message' } satisfies RelayMsg);

/**
 * One room (one room code) of the hosted relay. It runs the same relay core as the Node relay; this class only
 * connects that core to Cloudflare's hibernatable WebSockets.
 *
 * Silent sockets (a phone that lost signal) are found two ways, so a quiet lobby needs no timer and can hibernate:
 * - while rounds, snapshots or taps flow, an alarm every CHECK_MS closes sockets silent for STALE_MS;
 * - when a join finds its slot held, a holder silent for EVICT_MS is closed and the join goes through.
 */
export class RoomObject extends DurableObject<Record<string, never>> {
  private sockets = new Map<ConnId, WebSocket>();
  private core: RelayCore;
  private lastTrafficAt = 0;
  private alarmArmed = false;

  constructor(ctx: DurableObjectState, env: Record<string, never>) {
    super(ctx, env);
    // Answered by the runtime without waking the object; also gives each socket a "last seen" time.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.core = createRelayCore({
      send: (to, text) => {
        try {
          this.sockets.get(to)?.send(text);
        } catch {
          // The socket closed under us; its close event forgets it.
        }
      },
      close: id => this.sockets.get(id)?.close(1008, 'closed by relay'),
    });
    const saved: Array<Attachment & { open: boolean }> = [];
    for (const ws of ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (!a) continue;
      const open = ws.readyState === WebSocket.READY_STATE_OPEN;
      if (open) this.sockets.set(a.id, ws);
      saved.push({ ...a, open });
    }
    restoreRoom(this.core, saved);
  }

  async fetch(request: Request): Promise<Response> {
    const room = new URL(request.url).searchParams.get('room') ?? '';
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    const a: Attachment = { id: crypto.randomUUID(), room, connectedAt: Date.now() };
    server.serializeAttachment(a);
    this.sockets.set(a.id, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const now = Date.now();
    const a = ws.deserializeAttachment() as Attachment;
    const msg = typeof message === 'string' ? parseMessage(message) : null;
    if (msg?.type === 'join') {
      // This object hosts one room code only: a join for any other code is refused.
      if (msg.room !== a.room) return ws.send(BAD);
      this.evictSilentHolder(msg.role, a.id, now);
    }
    this.core.message(a.id, message, now);
    await this.traffic(now);
    if (msg?.type === 'join' && !a.join && this.core.registry.roleOf(a.id) === msg.role) {
      ws.serializeAttachment({ ...a, join: msg } satisfies Attachment);
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.gone(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.gone(ws);
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    this.alarmArmed = false;
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a && isStale(now, a.connectedAt, this.lastPongAt(ws))) this.drop(ws);
    }
    if (this.sockets.size > 0 && keepChecking(now, this.lastTrafficAt)) await this.arm(now);
  }

  /** Game traffic keeps the stale check running; the first message after a quiet spell starts it. */
  private async traffic(now: number): Promise<void> {
    this.lastTrafficAt = now;
    if (!this.alarmArmed) await this.arm(now);
  }

  private async arm(now: number): Promise<void> {
    this.alarmArmed = true;
    await this.ctx.storage.setAlarm(now + CHECK_MS);
  }

  /** A join that would be refused because `role` is taken replaces the holder if the holder has gone silent. */
  private evictSilentHolder(role: Role, joiner: ConnId, now: number): void {
    for (const ws of this.sockets.values()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (!a || a.id === joiner || this.core.registry.roleOf(a.id) !== role) continue;
      if (mayEvict(now, a.connectedAt, this.lastPongAt(ws))) this.drop(ws);
    }
  }

  private lastPongAt(ws: WebSocket): number | null {
    return this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? null;
  }

  /** Closes a silent socket and frees its slot. */
  private drop(ws: WebSocket): void {
    this.gone(ws);
    try {
      ws.close(1001, 'no keepalive');
    } catch {
      // Already closed.
    }
  }

  /** Forgets a socket once, however it went away. */
  private gone(ws: WebSocket): void {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a || !this.sockets.has(a.id)) return;
    this.sockets.delete(a.id);
    this.core.closed(a.id);
  }
}
