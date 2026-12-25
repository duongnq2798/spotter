# Playtests

Only what actually happened. Nothing here is estimated or made up.

## 1. First phone test (2026-12-14, owner, café Wi-Fi)

**Setup:** `npm run dev` on the owner's Windows 10 laptop, Runner in Chrome on the laptop, Spotter on the owner's phone (an iPhone, link opened from Telegram), both on the café's Wi-Fi.

**What happened:**
- The phone could not open the Spotter link at first. Cause: Windows had the café Wi-Fi set to "Public", and the firewall blocks incoming connections there; Node had no rule. Fix: the owner added an inbound rule for TCP 5173 and 8787 from the local subnet only, in an administrator PowerShell. The café Wi-Fi did not block devices from reaching each other.
- The phone then showed "Room full: another phone is the Spotter. Trying again…", because a Spotter page opened earlier in a browser on the laptop still held the slot. After that page was closed, the phone joined by itself (the automatic retry worked as built).
- The owner played a round. Their words: "Đã vào và chơi rất mượt" (got in and it played very smoothly).
- Owner's screenshot of the Runner screen at 0:07 left: **14 cores**, **1 life left** of 3, room DJ42.

**Not yet known:** whether someone else played, how many rounds in total, whether it was fun and whether the two players talked, how the ping delay felt, what was confusing.

**Changes from this test:**
- README: the firewall step on Windows, with the exact rule and how to remove it.

## 2. Bot rounds (2026-12-14, Claude Code, automated)

The owner asked Claude to play. **This is not a human playtest and says nothing about fun.** A throwaway script (not committed) drove two headless Chromium pages per round against the same `npm run dev` server on the owner's laptop:

- **Spotter bot:** sees the whole world. About twice a second it taps either a sentry within 260 px of the Runner (danger) or a point up to 200 px ahead on a grid path to the nearest core that avoids current vision cones (go).
- **Runner bot:** uses only what the Runner's screen shows: its own position, cores inside the light circle, and the pings. It walks to the newest go ping, away from danger pings, and straight to a core once it is in the light.
- **No-Spotter baseline:** same Runner bot, no pings; it wanders to random points and takes cores it happens to light up.

Full 90-second rounds, seeds 1-3 (seed 1 = Switchback, seeds 2 and 3 = Atrium), both conditions run at the same time on the same seed.

| Seed | Arena | With pings: cores | Taps | No Spotter: cores |
|---|---|---|---|---|
| 1 | Switchback | 14 | 130 | 0 |
| 2 | Atrium | 13 | 100 | 1 |
| 3 | Atrium | 13 | 83 | 4 |

**What it shows:**
- Pings carried the result: 13-14 cores with them, 0-4 without, on the same arenas. For these bots, the Spotter's information is most of the score. That supports the core idea, but only for bots; voice, panic and misreads are not modelled.
- All six rounds ended by losing all 3 lives before time ran out, with and without pings. The Runner bot ignores sentries it can see in the light and only reacts to danger pings, so it is clumsier than a person; the owner's own round reached 0:07 with 14 cores and 1 life. The game time at which each bot round ended was not recorded.
- The Spotter bot tapped 83-130 times a round, far more than a person would. It is an upper bound on what pings alone can do.

**Ping delay (tap to ping appearing in the Runner's world):** 313 taps, median 14 ms, 90th percentile 138 ms, max 465 ms. Measured on one laptop over loopback, with both pages in the same headless browser and Playwright's own overhead included. It is not a phone-over-Wi-Fi number; that still needs measuring on a real phone.

**Still open for the human fun check:** a round with two people, whether they talk, whether it is fun, what confuses them. Possible tuning to look at then: how often a Runner is spotted (every bot round ran out of lives).

## 3. First hosted check (2026-12-14, Claude Code, automated)

The owner approved deploying. `npm run build:hosted && npx wrangler deploy` put the game at https://spotter.maatonbase.workers.dev (a new Worker on the owner's Cloudflare account; its first deployment).

Claude Code then drove two headless Chromium pages on the owner's laptop against that public URL (not a phone, not a person):
- The lobby showed a room code, the Spotter link on the public URL, and the QR code (an SVG).
- The Spotter page opened from that link and paired with the big screen over the internet.
- 10 taps during play all arrived as pings. Tap to ping on the big screen: 206-240 ms, median 229 ms.

Why that is slow: from this café Wi-Fi, opening a TCP connection to Cloudflare's nearest edge (Hong Kong, `colo=HKG`) took about 210 ms by itself (`curl` connect time, 3 tries). A tap travels phone → Cloudflare → big screen, so most of the 229 ms is that network's round trip; on the same laptop over loopback the game added a median of 14 ms (bot rounds above). It has not been measured from a better network yet.

## 4. Phone on mobile data, hosted (2026-12-14, owner)

**Setup:** the public URL open in Chrome on the owner's laptop (café Wi-Fi), the Spotter on the owner's phone with Wi-Fi off, on mobile data. No firewall rule or same-network setup needed.

**What happened:**
- Scanning the QR code on the big screen opened the Spotter page and joined the room (PWX6).
- The phone then showed "Waiting for the next round" while the big screen showed "Spotter connected — press Space". The owner read the phone's text as a problem: it does not say the phone is connected or what it is waiting for. Fixed after this test (see below).
- After Space on the laptop, the owner played the round. Their words: "chạy mượt, ping nhanh" (runs smoothly, pings are fast).

**Not reported:** score, whether the phone screen stayed on, whether a second person played. The ping delay on the phone was not measured, only felt.

**Changes from this test:**
- Spotter page in the lobby now says "Connected — waiting for the Runner to press Space".

## 5. Redeploy after the review fixes (2026-12-14, Claude Code, automated)

With the owner's approval, the build at commit `72df42e` was deployed to the same URL (version `8c7d4493`). The live Spotter script contains the new lobby text. The same two-headless-page check as in section 3 (laptop, café Wi-Fi, not a phone): paired over the internet, 10/10 taps arrived as pings, tap to ping 223-247 ms, median 233 ms (section 3: median 229 ms).

Not checked yet: whether an idle lobby now hibernates on Cloudflare (the local `wrangler dev` does not hibernate). To see it, open a lobby, leave it for 30 minutes, and look at the Durable Objects duration graph in the Cloudflare dashboard.

## 6. Bot Spotter and bot Runner, headless (2026-12-15, Claude Code, automated)

Plan 3 added a bot Spotter (solo mode) and a bot Runner (attract demo). The test `tests/sim/listening.test.ts` plays full 90-second rounds in the simulation only, no browser, seeds 1–12. The bot Runner sees only what the Runner's screen shows: its own position, the pings, and what is inside the light circle.

| | Cores per round | Mean |
|---|---|---|
| Bot Runner with the bot Spotter | 8, 1, 10, 8, 9, 10, 11, 14, 17, 3, 4, 11 | 8.83 |
| Bot Runner alone | 0, 4, 3, 4, 2, 1, 1, 1, 0, 0, 0, 2 | 1.50 |

The test fails if the mean with the Spotter drops below twice the mean without, or less than 4 cores above it, so a change that lets the Runner do well without listening is caught (the design's Anti-goal 2). These are bots, not people: they say nothing about whether the game is fun or how a person following the pings would score.

Not done yet: a person playing a solo round with the voice on (Plan 3 Task 10).

## 7. Deploy of Plan 3 (2026-12-15, Claude Code, automated)

With the owner's approval, the build at commit `fcbf919` (solo mode, spoken callouts, replay, attract mode, one-computer mode) was deployed to the same URL (version `5022b625`). Checked only that the live site serves this build: the lobby page has the solo and one-computer lines and the demo tag, and the three live scripts are byte-for-byte the same as the local build. No round was played on the live site after this deploy, by a person or a bot.

## 8. Owner plays the Plan 3 build (2026-12-15, owner, live site)

After the deploy in section 7, the owner played on the live site and reported, in Vietnamese: "Đã chơi thử xong, chạy ổn" ("Finished trying it, it runs fine").

The owner was asked to try a solo round with the voice, the replay, attract mode with a phone scanning the QR code, and two players on one computer. The report does not say which of these were tried, so none of them is recorded here as checked one by one. No score, no voice quality note and no device details were reported.

## 9. Deploy of Plan 4 (2026-12-15, Claude Code, automated)

With the owner's approval, the build at commit `63e33a2` (leaderboard and initials, theme file and captions, sound effects, gamepad) was deployed to the same URL (version `984bff0c`). Checked only that the live site serves this build: the first fetch right after the deploy still returned the old page for a moment; fetched again, the lobby page, the phone page and the three live scripts are byte-for-byte the same as the local build. No round was played on the live site after this deploy, by a person or a bot. Sound, the gamepad and the lobby on a real big screen have not been checked by a person.

## 10. Deploy of the leaderboard fix (2026-12-25, Claude Code, automated)

With the owner's approval, the build at commit `8084bcf` was deployed to the same URL (version `a6f659e2`). It holds one change to the game: pressing Space again and again after a round no longer saves "AAA" on the leaderboard.

- The two pages and the three live scripts are byte-for-byte the same as the local build.
- Headless browsers on the owner's laptop played two shortened solo rounds on the live site, then pressed Space every 120 ms and every 250 ms for two seconds. Nothing was saved. After a pause, Up and three presses of Space saved "BAA".
- A phone page, opened in the same headless browser, paired with the big screen.

No person has played this version yet, as far as is recorded.

## 11. The first minute, as a new pair would see it (2026-12-25, Claude Code, automated)

**This is not a human playtest and says nothing about fun.** Headless browsers on the owner's laptop opened the live site (version `a6f659e2`): a pair (big screen 1366×768, phone upright 390×664, seed 7) and a solo round (B, seed 3). The scripted Spotter tapped the nearest core every 2.5 seconds and never aimed at a sentry; the scripted Runner walked straight at the newest ring with the arrow keys. The screens were read from pictures taken during the rounds.

| What a new player meets | Evidence |
|---|---|
| Nothing named the goal. The big screen and the phone never said to collect the yellow cores, or that being seen costs a life. | The full text of both pages |
| After joining, the phone was black except for one line at the bottom. "Turn your phone sideways" came only when the countdown was already running. | Pictures of the phone in the lobby and the countdown |
| A life went without a reason: the Runner turned grey and a heart emptied, with no words. | Pictures at each lost life |

The pair's round ended after 37 seconds with 1 core. That is how a script that never warns of sentries plays, not a measure of people.

**Changed after this, and deployed the same day (section 12):** the lobby names the goal and what costs a life; the waiting phone tells the Spotter their job and, when upright, to turn it sideways; both screens say when a sentry saw the Runner. Three browser tests cover this, on both relays.

**Measured in the simulation only (seeds 1-60), left as it is for the owner to decide:**

- A Runner who stands still at the start of Switchback is seen after 4.3 seconds, in all 26 of its rounds. In the other two arenas (34 rounds) a Runner who stands still is never seen.
- With both bots playing, 19 of 175 lost lives (11%) came at the moment the freeze ended, because the sentry was still looking. 58 of 60 rounds ended on lives, half of them within 47 seconds.
- From the code: after a round, "Press Space to play again" goes to the lobby, and a second Space starts the round.

## 12. Deploy of the first-minute fixes (2026-12-25, Claude Code, automated)

With the owner's approval, the build at commit `89249df` was deployed to the same URL (version `47334ff7`; the one before it is `a6f659e2`). It holds the three changes named in section 11.

- The two pages and the three live scripts are byte-for-byte the same as the local build.
- 26 of the repository's browser tests ran against the live site, three at a time, on the owner's laptop. 23 passed, among them the goal in the lobby, the Spotter's job on the waiting phone, the reason for a lost life on both screens, and solo.
- 3 failed in that run: a new phone replacing a silent one, a Runner whose link blips, and mashing Space. Each passed when run alone. Repeated later, mashing Space failed two more times; in the one failure that left a picture, the round had only just started and nothing had been pressed. Other programs were using the whole CPU and the connection was uneven at the time.
- So mashing was also measured directly, with stalls of the machine recorded: 6 solo rounds, a press every 125 ms for two seconds. Nothing was saved, and there were no page errors. The link-blip test passed two more times alone (about 30 seconds each, pairing included); two other repeats were cut off by a time limit set for the run and count for nothing.

No person has played this version yet, as far as is recorded.
