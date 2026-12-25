"""Draw every diagram in the README and docs: SVG here, PNG copies in png/.

    cd docs/diagrams && npm ci                        # once: the three open fonts
    python docs/diagrams/build_diagrams.py            # needs `pip install fonttools brotli`
    python docs/diagrams/build_diagrams.py --png      # also needs playwright with Chromium

The build stops when text leaves its box, when texts or boxes overlap, or when a connector crosses something it does
not belong to (kit.Canvas.lint). The shapes are written from the code they describe: when the code changes, change the
diagram here, not the exported file.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

from kit import BG, BLUE, INK, INK2, KIND, LINE, MUTED, ORANGE, SENTRY, STRONG, SURFACE, SURFACE2, YELLOW, Canvas

HERE = Path(__file__).resolve().parent

# src/sim/arenas.ts, FOUNDRY: x, y, w, h in arena units (1600 x 900).
FOUNDRY = [(0, 0, 1600, 20), (0, 880, 1600, 20), (0, 0, 20, 900), (1580, 0, 20, 900),
           (520, 20, 20, 180), (520, 300, 20, 300), (520, 700, 20, 180), (1060, 20, 20, 180), (1060, 300, 20, 300), (1060, 700, 20, 180),
           (20, 440, 180, 20), (320, 440, 200, 20), (1080, 440, 180, 20), (1380, 440, 200, 20),
           (690, 330, 50, 50), (860, 330, 50, 50), (690, 520, 50, 50), (860, 520, 50, 50)]


def arena(c: Canvas, x: float, y: float, w: float, lit: bool) -> None:
    """The Foundry arena as one player sees it: fully lit (the phone) or only the light circle (the big screen)."""
    k, h, i = w / 1600, w * 900 / 1600, "lit" if lit else "dark"
    runner, pings = (450, 250), [("go", 585, 250), ("danger", 330, 330)]
    cone = "".join(f"L{330 + 220 * math.cos(a):.0f} {330 + 220 * math.sin(a):.0f}" for a in [math.radians(180 - 35 + 7 * n) for n in range(11)])
    world = (f'<rect width="1600" height="900" fill="{SURFACE}"/>'
             + "".join(f'<rect x="{a}" y="{b}" width="{d}" height="{e}" fill="#4a5a7a"/>' for a, b, d, e in FOUNDRY)
             + "".join(f'<path d="M{a} {b - 26}l19 26-19 26-19-26z" fill="{YELLOW}"/>' for a, b in [(400, 200), (800, 200), (1450, 650)])
             + f'<path d="M330 330{cone}Z" fill="{SENTRY}" fill-opacity=".3"/><circle cx="330" cy="330" r="22" fill="{SENTRY}"/>'
             + f'<path d="M1330 700L1200 540H1460Z" fill="{SENTRY}" fill-opacity=".3"/><circle cx="1330" cy="700" r="22" fill="{SENTRY}"/>'
             + f'<circle cx="{runner[0]}" cy="{runner[1]}" r="16" fill="#fff"/><circle cx="{runner[0]}" cy="{runner[1]}" r="23" fill="none" stroke="{BLUE}" stroke-width="7"/>')
    marks = "".join(f'<circle cx="{a}" cy="{b}" r="38" fill="none" stroke="{BLUE}" stroke-width="10"/>' if t == "go"
                    else f'<path d="M{a} {b - 50}l46 80h-92z" fill="none" stroke="{ORANGE}" stroke-width="10" stroke-linejoin="round"/>' for t, a, b in pings)
    clip = (f'<radialGradient id="g{i}" gradientUnits="userSpaceOnUse" cx="{runner[0]}" cy="{runner[1]}" r="150"><stop offset=".6" stop-color="#fff"/>'
            f'<stop offset="1" stop-color="#000"/></radialGradient><mask id="m{i}"><rect width="1600" height="900" fill="url(#g{i})"/></mask>')
    c.raw(f'<rect x="{x}" y="{y}" width="{w}" height="{h:.1f}" fill="#020308"/><g transform="translate({x} {y}) scale({k:.4f})">'
          + (world if lit else clip + f'<g mask="url(#m{i})">{world}</g>') + marks + f'</g><rect x="{x}" y="{y}" width="{w}" height="{h:.1f}" fill="none" '
          f'stroke="{YELLOW if lit else BLUE}" stroke-opacity=".7"/>')


def hero() -> Canvas:
    c = Canvas("hero", 1000, 300, "Spotter",
               "Spotter: one player runs blind, one player sees everything. Left, what the Runner sees on the big screen: a circle of "
               "light and two pings. Right, what the Spotter sees on the phone: the whole arena.", header=False)
    c.mark(36, 38, 58)
    c.text(110, 90, "Spotter", 66, "pro", INK)
    c.text(36, 150, "One runs blind.", 34, "pro", BLUE)
    c.text(36, 188, "One sees everything.", 34, "pro", YELLOW)
    c.text(36, 226, "Talk.", 34, "pro", INK)
    c.text(36, 264, "A 90-second game for two at an esports booth", 15, "ui", MUTED)
    for x, lit, who, col in ((400, False, "Big screen: the Runner", BLUE), (694, True, "Phone: the Spotter", YELLOW)):
        c.text(x, 58, who, 15, "ui6", col)
        arena(c, x, 72, 270, lit)
    c.text(400, 246, "The same moment, on both screens.", 13.5, "ui", MUTED)
    return c


def system() -> Canvas:
    c = Canvas("system-architecture", 1000, 776, "System architecture",
               "The big screen runs the whole game: input, simulation, drawing, bots and leaderboard. A relay forwards snapshots to the "
               "phone and taps back. The relay runs as a Node process on one computer or as a Cloudflare Durable Object per room.",
               "The big screen runs the game. The phone sends taps and draws what it is told. The relay only passes messages on.")
    c.band(24, 96, 420, 500, "BIG SCREEN", "index.html")
    c.box("input", 40, 136, 186, 104, "big", "Keys and gamepad", "WASD, arrows, stick or d-pad.")
    c.box("draw", 242, 136, 186, 104, "big", "Canvas and sound", "Light circle, pings, tones made in code.")
    c.box("sim", 40, 280, 388, 132, "code", "Simulation", "Movement, sentries, sight, cores, lives, pings. Fixed steps, 60 a second, from a seed. No screen or network code.", "src/sim")
    c.box("bots", 40, 460, 186, 120, "code", "Two bots", "A Spotter for solo rounds. With a Runner, the idle demo.")
    c.box("board", 242, 460, 186, 120, "big", "Leaderboard", "Initials and scores, in this browser's storage only.")
    c.box("relay", 530, 280, 160, 132, "relay", "Relay", "Pairs one screen with one phone. Checks, limits, forwards.")
    c.band(776, 96, 200, 500, "PHONE", "spotter.html")
    c.box("join", 790, 136, 172, 104, "phone", "Join", "Scan the QR code, or type 4 characters.")
    c.box("map", 790, 280, 172, 132, "phone", "Full map", "Rebuilds the arena from the seed, then draws every snapshot.")
    c.box("taps", 790, 460, 172, 120, "phone", "Taps", "A tap becomes a point in the arena.")
    c.link([(133, 240), (133, 280)], ("input", "sim"))
    c.link([(335, 280), (335, 240)], ("sim", "draw"))
    c.link([(133, 460), (133, 412)], ("bots", "sim"))
    c.label(145, 441, "pings", "start")
    c.link([(335, 412), (335, 460)], ("sim", "board"))
    c.label(347, 441, "score", "start")
    c.link([(428, 318), (530, 318)], ("sim", "relay"))
    c.label(487, 308, "snapshots")
    c.link([(530, 378), (428, 378)], ("relay", "sim"))
    c.label(487, 398, "taps")
    c.link([(690, 340), (790, 340)], ("relay", "map"))
    c.label(733, 330, "about 20/s")
    c.link([(790, 520), (650, 520), (650, 412)], ("taps", "relay"))
    c.label(720, 510, "up to 8/s")
    c.link([(876, 240), (876, 280)], ("join", "map"))
    c.link([(570, 412), (570, 636)], ("relay", "cf"), dash=True)
    c.link([(570, 614), (258, 614), (258, 636)], ("node",), dash=True)
    c.label(582, 566, "the same rules, on two hosts", "start")
    c.box("node", 24, 636, 468, 92, "relay", "On one computer", "npm run dev starts a Node relay on port 8787 next to the pages.")
    c.box("cf", 508, 636, 468, 92, "relay", "On Cloudflare", "One Worker serves the pages; each room is one Durable Object.")
    c.legend(752, ["big", "phone", "relay", "code"])
    return c


def _step(c: Canvas, name: str, x: float, y: float, w: float, h: float, kind: str, n: str, title: str, body: str) -> None:
    r = c.box(name, x, y, w, h, kind)
    tx = x + 14
    if n:
        c.text(tx, y + 30, n, 14, "mono6", KIND[kind], owner=r)
        tx += 17
    c.text(tx, y + 30, title, 16, "ui6", INK, owner=r)
    c.para(x + 14, y + 56, body, w - 28, 13.5, owner=r)


def user_flow() -> Canvas:
    c = Canvas("user-flow", 1000, 516, "User flow",
               "Open the big screen, scan the QR code with a phone, press Space, play 90 seconds, watch the 10-second replay, enter "
               "initials if the score made the board, see the board, and the lobby is ready for the next pair. An idle lobby plays a demo.",
               "One pair, from the lobby to the leaderboard. Nobody has to reset anything between pairs.")
    W, H, G = 214, 128, 32
    X = [24 + i * (W + G) for i in range(4)]
    y1, y2, m1, m2 = 100, 284, 164, 348
    _step(c, "1", X[0], y1, W, H, "big", "1", "The lobby waits", "A QR code, a room code and the two leaderboards.")
    _step(c, "2", X[1], y1, W, H, "phone", "2", "Scan to join", "The phone opens a web page. No app and no account.")
    _step(c, "3", X[2], y1, W, H, "big", "3", "Press Space", "A 3-second countdown, on both screens.")
    _step(c, "4", X[3], y1, W, H, "big", "4", "Play 90 seconds", "The Runner moves. The Spotter calls and taps pings.")
    _step(c, "5", X[3], y2, W, H, "big", "5", "Watch the replay", "10 seconds, fully lit: what the Spotter saw.")
    _step(c, "6", X[2], y2, W, H, "big", "6", "Enter initials", "Three letters, only if the score made the board.")
    _step(c, "7", X[1], y2, W, H, "big", "7", "See the board", "8 seconds, then the lobby comes back by itself.")
    _step(c, "demo", X[0], y2, W, H, "big", "", "Demo round", "Two bots play silently until a key or a phone.")
    for i in range(3):
        c.link([(X[i] + W, m1), (X[i + 1], m1)], (str(i + 1), str(i + 2)))
    c.link([(X[3] + W / 2, y1 + H), (X[3] + W / 2, y2)], ("4", "5"))
    c.label(X[3] + W / 2 - 12, 261, "time or lives run out", "end")
    c.link([(X[3], m2), (X[2] + W, m2)], ("5", "6"))
    c.link([(X[2], m2), (X[1] + W, m2)], ("6", "7"))
    c.link([(X[1] + W / 2, y2), (X[1] + W / 2, 256), (X[0] + 180, 256), (X[0] + 180, y1 + H)], ("7", "1"))
    c.label(X[1] + W / 2 + 12, 261, "next pair", "start")
    c.link([(X[0] + 40, y1 + H), (X[0] + 40, y2)], ("1", "demo"), both=True)
    c.label(X[0] + 52, 261, "20 s alone", "start")
    c.text(24, 450, "No partner? Press B in step 2: a bot Spotter drops the pings and calls directions out loud.", 14, "ui", INK2)
    c.legend(490, ["big", "phone"])
    return c


def data_flow() -> Canvas:
    rows = [
        ("phone", "The Spotter taps the map", "The screen point becomes a point in the arena.", "tap { x, y }", "Sent only while a round is on. A white ring shows at once."),
        ("relay", "The relay checks the tap", "Known message, right role, a room with a big screen.", "8 taps a second at most", "The budget refills all the time. Extra taps are dropped."),
        ("big", "The tap becomes a ping", "Near a sentry (40 units): danger. Anywhere else: go.", "3 live, 3 seconds each", "A fourth ping replaces the oldest one."),
        ("code", "The world takes one step", "Runner, sentries, cores, sight, lives and the clock.", "60 steps a second", "Same seed, same inputs, same round. The replay relies on it."),
        ("big", "The big screen draws it", "Dark except a soft circle. Pings sit on top of the dark.", "140 units of light", "The arena is 1600 by 900 units."),
        ("big", "Every third step, a snapshot", "Time, lives, score, positions and pings, as whole numbers.", "About 20 a second", "No walls in it: the phone built those from the round's seed."),
        ("phone", "The phone draws the whole map", "Walls, sentries and their cones, cores, Runner, pings.", "Nothing is hidden", "If 3 seconds pass with no message mid-round, it joins again."),
    ]
    h, g = 66, 20
    H = 100 + len(rows) * (h + g) + 34
    c = Canvas("data-flow", 1000, H, "Data flow",
               "A tap on the phone goes through the relay to the big screen, becomes a ping, the simulation steps, the big screen draws, "
               "and every third step a snapshot goes back through the relay to the phone.",
               "One tap on its way to the big screen, and the picture on its way back.")
    y = 100
    for i, (k, t, b, s, n) in enumerate(rows):
        r = c.box(t, 24, y, 440, h, k)
        c.text(40, y + 28, t, 16, "ui6", INK, owner=r)
        c.text(40, y + 50, b, 13, "ui", INK2, owner=r)
        c.raw(f'<path d="M476 {y + h / 2}H508" stroke="{LINE}" stroke-width="1.6"/>')
        c.text(520, y + 28, s, 15, "ui6", INK2)
        c.text(520, y + 50, n, 13, "ui", MUTED)
        if i < len(rows) - 1:
            c.link([(244, y + h), (244, y + h + g)], (t, rows[i + 1][1]))
        y += h + g
    c.legend(H - 24, ["big", "phone", "relay", "code"])
    return c


def components() -> Canvas:
    c = Canvas("component-architecture", 1000, 734, "Component architecture",
               "The modules by layer: the two pages use shared client modules, the simulation and the message protocol. The relay uses only "
               "the protocol. The simulation imports nothing from the client or the relay.",
               "The main modules. An arrow points from a layer to the one it uses.")

    def chips(x, y, w, items, gap=10, h=56):
        cw = (w - gap * (len(items) - 1)) / len(items)
        for i, (name, what, kind) in enumerate(items):
            r = c.box(name, round(x + i * (cw + gap), 1), y, round(cw, 1), h, kind, fill=SURFACE2)
            c.text(r.x + 11, y + 24, name, 13, "mono6", INK, owner=r)
            c.text(r.x + 11, y + 43, what, 12.5, "ui", INK2, owner=r)

    c.band(24, 96, 952, 236, "src/client", "Two pages and what they share. No framework, no game engine.")
    chips(40, 134, 920, [("runner/main.ts", "The big screen page", "big"), ("runner/render.ts", "The light circle", "big"), ("spotter/main.ts", "The phone page", "phone"), ("spotter/render.ts", "The full map", "phone")])
    chips(40, 200, 920, [("flow.ts", "Lobby to results", "big"), ("attract.ts", "The idle demo", "big"), ("leaderboard.ts", "Scores, kept here", "big"), ("gamepad.ts", "Pad presses as keys", "big")])
    chips(40, 266, 920, [("net.ts", "Reconnecting socket", "code"), ("theme.ts", "Colours, event name", "code"), ("sfx.ts", "Sound from tones", "big"), ("speech.ts", "The bot's voice", "big")])
    c.band(24, 372, 610, 170, "src/sim", "The rules. Runs in tests without a browser.")
    chips(40, 410, 578, [("world.ts", "One step of play", "code"), ("pings.ts", "Go and danger", "code"), ("arenas.ts", "Three layouts", "code"), ("replay.ts", "Log and replay", "code")])
    chips(40, 476, 578, [("spotterBot.ts", "Finds, pings, calls", "code"), ("runnerBot.ts", "Follows pings", "code"), ("nav.ts", "Paths on a grid", "code"), ("geometry.ts", "Walls and sight", "code")])
    c.band(666, 372, 310, 170, "src/net", "What may be sent")
    chips(682, 410, 278, [("protocol.ts", "Checks messages", "code"), ("snapshot.ts", "Packs the world", "code")])
    chips(682, 476, 278, [("roomCode.ts", "4 characters, none easy to misread", "code")])
    c.band(24, 582, 952, 104, "server and worker", "One set of relay rules, two hosts")
    chips(40, 620, 920, [("relayCore.ts", "Roles, limits, forward", "relay"), ("rooms.ts", "One screen, one phone", "relay"), ("nodeRelay.ts", "Host: Node", "relay"), ("roomObject.ts", "Host: Durable Object", "relay")])
    c.link([(329, 332), (329, 372)])
    c.label(341, 357, "plays the rules, draws the world", "start")
    c.link([(821, 332), (821, 372)])
    c.label(833, 357, "sends, receives", "start")
    c.link([(821, 582), (821, 542)])
    c.label(833, 567, "checks", "start")
    c.legend(714, ["big", "phone", "relay", "code"])
    return c


def sequence() -> Canvas:
    c = Canvas("sequence-diagram", 1000, 900, "Sequence: a room, a round, a lost phone",
               "The big screen joins the relay as host. The phone joins as spotter and the big screen sends it the round. During play, "
               "snapshots go out and taps come back. When the phone drops, the round goes on; when it rejoins it gets the same seed.",
               "The messages between the two screens, in order.")
    X = [110, 370, 630, 890]
    names = [("Runner", "a person", "big"), ("Big screen", "index.html", "big"), ("Relay", "one room", "relay"), ("Phone", "spotter.html", "phone")]
    end = 846
    for x, (n, s, k) in zip(X, names):
        # The Runner's line stops after Space, their only message; the notes below use that space.
        c.raw(f'<path d="M{x} 152V{384 if n == "Runner" else end}" stroke="{LINE}" stroke-width="1.6"/>', "back")
        r = c.box(n, x - 76, 100, 152, 52, k)
        c.text(x, 123, n, 15, "ui6", INK, "middle", owner=r)
        c.text(x, 142, s, 12, "mono", MUTED, "middle", owner=r)

    def msg(y, a, b, s, dash=False):
        x1, x2 = X[a], X[b]
        d = 5 if x2 > x1 else -5
        c.link([(x1 + d, y), (x2 - d, y)], dash=dash, color=MUTED if dash else INK2)
        c.label((x1 + x2) / 2, y - 9, s)

    msg(190, 1, 2, "join as host, room 7KQ4")
    msg(222, 2, 1, "joined", True)
    msg(262, 3, 2, "join as spotter (from the QR code)")
    msg(294, 2, 3, "joined, big screen is here", True)
    msg(326, 2, 1, "peer: spotter connected", True)
    msg(366, 0, 1, "presses Space")
    msg(398, 1, 2, "round: seed, phase, seconds")
    msg(430, 2, 3, "the same message, unchanged")
    c.back.append(f'<rect x="250" y="456" width="726" height="170" rx="8" fill="none" stroke="{STRONG}" stroke-dasharray="6 5"/>')
    c.text(382, 478, "While the round is on", 12.5, "ui6", INK2)
    msg(514, 1, 2, "snap, about 20 a second")
    msg(546, 2, 3, "snap")
    msg(578, 3, 2, "tap: x, y")
    msg(610, 2, 1, "tap, becomes a ping")
    c.para(24, 502, "The Runner moves on the big screen itself. Nothing about that waits for the network.", 196, 13, fill=MUTED)
    c.para(716, 664, "The phone locks or loses Wi-Fi. Its slot is freed.", 150, 13, fill=MUTED)
    msg(700, 2, 1, "peer: spotter disconnected", True)
    c.para(24, 676, "The round goes on and a banner says to open the link again.", 196, 13, fill=MUTED)
    msg(752, 3, 2, "join as spotter, same code")
    msg(784, 2, 1, "peer: spotter connected", True)
    msg(816, 1, 2, "round (same seed), then snaps")
    msg(840, 2, 3, "the map is back")
    c.raw(f'<path d="M24 874h26" stroke="{INK2}" stroke-width="1.6"/><path d="M250 874h26" stroke="{MUTED}" stroke-width="1.6" stroke-dasharray="5 4"/>')
    c.text(58, 878, "Sent by a page or a person", 12.5, "ui", MUTED)
    c.text(284, 878, "Notice from the relay", 12.5, "ui", MUTED)
    return c


def deployment() -> Canvas:
    c = Canvas("deployment", 1000, 584, "Deployment",
               "Two ways to run the same game. On one laptop, npm run dev serves the pages on port 5173 and the relay on port 8787, and "
               "phones join over the same Wi-Fi. Hosted, one Cloudflare Worker serves the pages and routes each room to its Durable Object.",
               "The same pages and the same relay rules, in two places.")
    c.band(24, 96, 464, 436, "ONE LAPTOP", "npm run dev, local network only")
    c.box("l-big", 40, 136, 200, 104, "big", "Big screen", "The laptop's own browser, at localhost:5173.")
    c.box("l-phone", 272, 136, 200, 104, "phone", "Phone", "On the same Wi-Fi, or the laptop's hotspot.")
    c.band(40, 312, 432, 200, "one Node process", "scripts/dev.ts", dash=True, stroke=STRONG, ly=494)
    c.box("l-vite", 56, 332, 192, 136, "code", "Pages", "Vite serves both pages. The QR code holds the laptop's network address.", "port 5173")
    c.box("l-relay", 264, 332, 192, 136, "relay", "Relay", "WebSockets. A silent phone is dropped within two 5-second checks.", "port 8787")
    c.link([(120, 240), (120, 332)], ("l-big", "l-vite"))
    c.link([(392, 240), (392, 332)], ("l-phone", "l-relay"), both=True)
    c.link([(200, 240), (200, 276), (330, 276), (330, 332)], ("l-big", "l-relay"), both=True)
    c.label(108, 280, "pages", "end")
    c.label(404, 280, "ws://", "start")
    c.band(512, 96, 464, 436, "CLOUDFLARE", "spotter.maatonbase.workers.dev")
    c.box("h-big", 528, 136, 200, 104, "big", "Big screen", "Any computer with a browser and a keyboard.")
    c.box("h-phone", 760, 136, 200, 104, "phone", "Phone", "Any network, mobile data included.")
    c.box("h-worker", 528, 312, 432, 84, "code", "Worker", "Serves the pages. Checks each /ws request: room code, origin.", "worker/index.ts")
    c.box("h-do", 528, 432, 432, 84, "relay", "One Durable Object per room", "The same relay rules. A quiet lobby can sleep.", "worker/roomObject.ts")
    c.link([(628, 240), (628, 312)], ("h-big", "h-worker"), both=True)
    c.link([(860, 240), (860, 312)], ("h-phone", "h-worker"), both=True)
    c.link([(744, 396), (744, 432)], ("h-worker", "h-do"), both=True)
    c.label(640, 280, "https and wss", "start")
    c.label(756, 419, "/ws?room=7KQ4", "start", font="mono", size=12)
    c.legend(562, ["big", "phone", "relay"])
    return c


def timeline() -> Canvas:
    c = Canvas("round-timeline", 1000, 424, "One round, 90 seconds",
               "Two sentries patrol from the start, a third joins at 30 seconds and a fourth at 60 seconds. Their speed grows in a straight "
               "line from 90 to 135 units a second. The Runner always moves at 220.",
               "How a round gets harder. The numbers are the constants in src/sim/constants.ts.")
    x0, x1 = 190, 950
    at = lambda s: round(x0 + (x1 - x0) * s / 90, 1)
    for s in (0, 15, 30, 45, 60, 75, 90):
        c.raw(f'<path d="M{at(s)} 104V304" stroke="{LINE}" stroke-width="1"/>', "back")
        c.text(at(s), 324, f"{s} s", 12.5, "mono", MUTED, "middle")
    for i, (start, what) in enumerate(((0, "patrols from the start"), (0, "patrols from the start"), (30, "joins at 30 s"), (60, "joins at 60 s"))):
        y = 108 + i * 28
        c.text(24, y + 15, f"Sentry {i + 1}", 13.5, "ui6", INK2)
        c.raw(f'<rect x="{at(start)}" y="{y}" width="{x1 - at(start):.1f}" height="20" rx="4" fill="{SENTRY}" fill-opacity=".28" stroke="{SENTRY}"/>')
        c.text(at(start) + 12, y + 14.5, what, 12.5, "ui", INK)
    y90, y135 = 292, 244
    c.text(24, 262, "Sentry speed", 13.5, "ui6", INK2)
    c.text(24, 280, "units a second", 12.5, "ui", MUTED)
    c.raw(f'<path d="M{x0} {y90}L{x1} {y135}" stroke="{ORANGE}" stroke-width="3" fill="none"/><circle cx="{x0}" cy="{y90}" r="4.5" fill="{ORANGE}"/><circle cx="{x1}" cy="{y135}" r="4.5" fill="{ORANGE}"/>')
    c.text(x0 + 12, y90 - 14, "90", 15, "mono6", ORANGE)
    c.text(x1 - 12, y135 + 28, "135", 15, "mono6", ORANGE, "end")
    c.text(24, 362, "The Runner always moves at 220 units a second, faster than any sentry. The hard part is knowing where to go.", 13.5, "ui", INK2)
    c.text(24, 385, "Seen by a sentry (220 units, a 70° cone, walls block it): one of 3 lives gone and 1.5 seconds frozen. No lives left ends the round.", 13.5, "ui", INK2)
    c.text(24, 408, "Always 3 cores on the map. Take one and another appears, at least 300 units away when a free spot allows it.", 13.5, "ui", INK2)
    return c


ALL = [hero, system, user_flow, data_flow, components, sequence, deployment, timeline]


def main() -> None:
    problems = []
    for fn in ALL:
        c = fn()
        problems += [f"{c.slug}: {p}" for p in c.lint()]
        (HERE / f"{c.slug}.svg").write_text(c.svg(), encoding="utf-8", newline="\n")
        print(f"{c.slug}.svg  {c.w}x{c.h}  {(HERE / f'{c.slug}.svg').stat().st_size // 1024} KB")
    if "--png" in sys.argv:
        png()
    if problems:
        print("\n".join(problems))
        raise SystemExit(f"{len(problems)} layout problems")


def png() -> None:
    """2x PNG copies; Devpost takes no SVG."""
    import base64

    from playwright.sync_api import sync_playwright
    (HERE / "png").mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(device_scale_factor=2)
        for fn in ALL:
            c = fn()
            page.set_viewport_size({"width": c.w, "height": c.h})
            data = base64.b64encode(c.svg().encode()).decode()
            page.set_content(f'<body style="margin:0;background:{BG}"><img width="{c.w}" src="data:image/svg+xml;base64,{data}">')
            page.wait_for_function("document.images[0].complete")
            page.screenshot(path=HERE / "png" / f"{c.slug}.png")
        b.close()


if __name__ == "__main__":
    main()
