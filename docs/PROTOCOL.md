# Relay protocol

How the big screen, the relay and the phone talk. The types and checks are in [`src/net/protocol.ts`](../src/net/protocol.ts), the relay's rules in [`server/relayCore.ts`](../server/relayCore.ts).

## Connecting

Open a WebSocket and send `join` as the first message.

| Where | Address |
|---|---|
| `npm run dev` | `ws://<computer>:8787?room=7KQ4` |
| Hosted | `wss://<host>/ws?room=7KQ4` |

A room code is 4 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. I, L, O, 0 and 1 are left out because they are easy to misread.

The hosted Worker answers a request that is not a WebSocket with 426, a bad room code with 400, and a page from another origin with 403. The Node relay reads the code from `join` and ignores the one in the address.

## Messages

All messages are JSON text, 4,096 bytes at most.

### To the relay

| Message | From | When |
|---|---|---|
| `{"type":"join","room":"7KQ4","role":"host"}` | Big screen | First message |
| `{"type":"join","room":"7KQ4","role":"spotter"}` | Phone | First message |

### From the relay

| Message | Meaning |
|---|---|
| `{"type":"joined","role":"spotter"}` | You are in |
| `{"type":"peer","role":"host","connected":true}` | The other side arrived, or left (`false`) |
| `{"type":"error","reason":"room-taken"}` | Another big screen has this code |
| `{"type":"error","reason":"no-host"}` | No big screen has this code |
| `{"type":"error","reason":"room-full"}` | A phone is already the Spotter |
| `{"type":"error","reason":"bad-message"}` | Not valid, or not yours to send |

### Passed on unchanged

| Message | From | To | When |
|---|---|---|---|
| `{"type":"round","seed":9,"phase":"playing","roundSeconds":90}` | Big screen | Phone | On every phase change, and when a phone joins |
| `{"type":"snap","s":{…}}` | Big screen | Phone | Every third simulation step during countdown and play, about 20 a second |
| `{"type":"tap","x":812,"y":440}` | Phone | Big screen | On each tap while playing |

`phase` is `lobby`, `countdown`, `playing` or `results`. The phone builds the arena from `seed` with the same code as the big screen, so walls are never sent.

## The snapshot

Whole numbers only. Positions are in arena units (1600 × 900).

```json
{
  "t": 642, "lives": 2, "score": 5,
  "r": [812, 440], "f": 0,
  "sn": [[300, 120, 157], [1210, 540, 0]],
  "c": [[150, 250], [800, 700], [1450, 180]],
  "p": [[620, 450, 0, 12], [1210, 540, 1, 3]]
}
```

| Field | Meaning |
|---|---|
| `t` | Time left, in tenths of a second |
| `lives`, `score` | Lives left, cores collected |
| `r`, `f` | The Runner's position; 1 while frozen |
| `sn` | Sentries: x, y, direction in hundredths of a radian |
| `c` | Cores: x, y |
| `p` | Pings: x, y, kind (0 go, 1 danger), age in tenths of a second |

## What the relay checks

1. The message is text, within the size limit, and exactly one of the types above. Anything else gets `bad-message`.
2. The sender has joined and may send this type: the host `round` and `snap`, the spotter `tap`.
3. The sender is within its budget: 8 messages a second for the phone, 40 for the big screen, refilled continuously. Messages over budget are dropped without a reply.

Then the text goes to the other side as it came. If nobody is there, it is dropped.

## Staying connected

- Each page sends the plain text `ping` every 4 seconds and gets `pong`. On Cloudflare the platform answers it without waking the Durable Object.
- The Node relay also sends WebSocket pings every 5 seconds and closes a socket that missed the last one.
- On Cloudflare, sockets silent for 15 seconds are closed while a round is on. A join that finds its place held by a socket silent for 10 seconds replaces it.
- A page that loses its connection tries again after about 1 second, then doubles the wait after each failure, up to about 15 seconds, with some randomness so that many pages do not return at once.
