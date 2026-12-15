"""Generate the demo's instrumental bed with Eleven Music.

Usage: python scripts/music.py <key file> [length in seconds]
The key file is outside the repository; the music key is read from its ELEVEN_MUSIC_KEY line and never printed.
Writes public/audio/music.mp3 (git-ignored). This is the request the video's music came from.
Adapted from the script that made the music of Sightline's and Burnlist's demos, the owner's other entries."""
import json
import sys
import urllib.request
from pathlib import Path

PROMPT = (
    "Instrumental bed for a short trailer of a two-player arcade game played at an esports event: a runner sneaks "
    "through a dark arena while a teammate on a phone calls out danger. Modern electronic, tense but playful: a "
    "pulsing synth bass, crisp muted percussion, small plucked arpeggios like radar pings, around 110 BPM, in D "
    "minor. Starts low and curious, builds a little through the middle, stays steady and unobtrusive under a "
    "voice-over, and ends on a clean, confident resolution. No vocals, no big drops, no risers that overwhelm speech."
)


def main() -> None:
    key = None
    for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines():
        k, _, v = line.partition("=")
        if k.strip() == "ELEVEN_MUSIC_KEY":
            key = v.strip().strip('"\'')
    if not key:
        raise SystemExit("no ELEVEN_MUSIC_KEY line in the key file")
    seconds = float(sys.argv[2]) if len(sys.argv) > 2 else 170
    body = {"prompt": PROMPT, "music_length_ms": int(seconds * 1000), "model_id": "music_v1", "force_instrumental": True}
    req = urllib.request.Request(
        # 192 kbps is refused on the plan these keys belong to.
        "https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128",
        data=json.dumps(body).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json"},
        method="POST",
    )
    out = Path(__file__).resolve().parent.parent / "public" / "audio" / "music.mp3"
    out.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(req, timeout=600) as r:
        out.write_bytes(r.read())
    print("wrote", out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
