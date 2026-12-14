import type { JoinMsg, RelayMsg, Role } from '../src/net/protocol';

export type ConnId = string;
export type Outbox = Array<{ to: ConnId; msg: RelayMsg }>;

interface Room {
  host: ConnId;
  spotter?: ConnId;
}

/**
 * Pairs one host (the big screen) with at most one spotter (a phone) per room code.
 * Knows nothing about sockets: it returns the notices to send, so any transport can use it.
 */
export class RoomRegistry {
  private rooms = new Map<string, Room>();
  private members = new Map<ConnId, { room: string; role: Role }>();

  join(conn: ConnId, msg: JoinMsg): Outbox {
    if (this.members.has(conn)) return [{ to: conn, msg: { type: 'error', reason: 'bad-message' } }];
    const room = this.rooms.get(msg.room);
    if (msg.role === 'host') {
      if (room) return [{ to: conn, msg: { type: 'error', reason: 'room-taken' } }];
      this.rooms.set(msg.room, { host: conn });
      this.members.set(conn, { room: msg.room, role: 'host' });
      return [{ to: conn, msg: { type: 'joined', role: 'host' } }];
    }
    if (!room) return [{ to: conn, msg: { type: 'error', reason: 'no-host' } }];
    if (room.spotter) return [{ to: conn, msg: { type: 'error', reason: 'room-full' } }];
    room.spotter = conn;
    this.members.set(conn, { room: msg.room, role: 'spotter' });
    return [
      { to: conn, msg: { type: 'joined', role: 'spotter' } },
      { to: room.host, msg: { type: 'peer', role: 'spotter', connected: true } },
      { to: conn, msg: { type: 'peer', role: 'host', connected: true } },
    ];
  }

  leave(conn: ConnId): Outbox {
    const m = this.members.get(conn);
    if (!m) return [];
    this.members.delete(conn);
    const room = this.rooms.get(m.room)!;
    if (m.role === 'spotter') {
      room.spotter = undefined;
      return [{ to: room.host, msg: { type: 'peer', role: 'spotter', connected: false } }];
    }
    this.rooms.delete(m.room);
    if (!room.spotter) return [];
    this.members.delete(room.spotter);
    return [{ to: room.spotter, msg: { type: 'peer', role: 'host', connected: false } }];
  }

  peerOf(conn: ConnId): ConnId | undefined {
    const m = this.members.get(conn);
    if (!m) return undefined;
    const room = this.rooms.get(m.room)!;
    return m.role === 'host' ? room.spotter : room.host;
  }

  roleOf(conn: ConnId): Role | undefined {
    return this.members.get(conn)?.role;
  }
}
