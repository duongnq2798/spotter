import { isRoomCode } from '../src/net/roomCode';

export { RoomObject } from './roomObject';

interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace;
}

/**
 * The hosted Spotter: `/ws?room=<code>` goes to that room's Durable Object; every other path is the built game
 * (static assets). Requests are checked here, before they reach (and are billed to) a Durable Object.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/ws') return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const room = url.searchParams.get('room') ?? '';
    if (!isRoomCode(room)) return new Response('Bad room code', { status: 400 });
    // Only the game's own pages may connect; a browser always sends Origin on a WebSocket.
    const origin = request.headers.get('Origin');
    if (!origin || new URL(origin).host !== url.host) return new Response('Forbidden', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(request);
  },
} satisfies ExportedHandler<Env>;
