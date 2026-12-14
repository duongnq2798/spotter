import { DurableObject } from 'cloudflare:workers';
import { parseMessage, type JoinMsg, type RelayMsg } from '../src/net/protocol';
import { createRelayCore, type RelayCore } from '../server/relayCore';
import type { ConnId } from '../server/rooms';
import { isStale, restoreRoom } from './liveness';

/** What each socket carries across hibernation (the object's memory is reset when it hibernates). */
interface Attachment {
  id: ConnId;
  room: string;
  connectedAt: number;
  join?: JoinMsg;
}

/** How often the object looks for sockets that stopped sending their keepalive `ping`. */
const CHECK_MS = 5000;
const BAD = JSON.stringify({ type: 'error', reason: 'bad-message' } satisfies RelayMsg);

/**
 * One room (one room code) of the hosted relay. It runs the same relay core as the Node relay; this class only
 * connects that core to Cloudflare's hibernatable WebSockets.
 */
export class RoomObject extends DurableObject<Record<string, never>> {
  private sockets = new Map<ConnId, WebSocket>();
  private core: RelayCore;

  constructor(ctx: DurableObjectState, env: Record<string, never>) {
    super(ctx, env);
    // Answered by the runtime without waking the object; also gives each socket a "last seen" time.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.core = createRelayCore({
      send: (to, text) => this.sockets.get(to)?.send(text),
      close: id => this.sockets.get(id)?.close(1008, 'closed by relay'),
    });
    const saved: Attachment[] = [];
    for (const ws of ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (!a) continue;
      this.sockets.set(a.id, ws);
      saved.push(a);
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
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + CHECK_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const a = ws.deserializeAttachment() as Attachment;
    const msg = typeof message === 'string' ? parseMessage(message) : null;
    // This object hosts one room code only: a join for any other code is refused.
    if (msg?.type === 'join' && msg.room !== a.room) return ws.send(BAD);
    this.core.message(a.id, message, Date.now());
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
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (!a) continue;
      const last = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? null;
      if (isStale(now, a.connectedAt, last)) {
        this.gone(ws);
        try {
          ws.close(1001, 'no keepalive');
        } catch {
          // Already closed.
        }
      }
    }
    if (this.sockets.size > 0) await this.ctx.storage.setAlarm(now + CHECK_MS);
  }

  /** Forgets a socket once, however it went away. */
  private gone(ws: WebSocket): void {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a || !this.sockets.has(a.id)) return;
    this.sockets.delete(a.id);
    this.core.closed(a.id);
  }
}
