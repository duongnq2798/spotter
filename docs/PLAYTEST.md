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
