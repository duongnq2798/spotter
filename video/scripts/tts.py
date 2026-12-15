"""Generate the voice-over, one file per scene, with ElevenLabs (voice Eric, model eleven_v3).

Usage: python scripts/tts.py <key file> [scene ids...]
The key file is outside the repository; the voice key is read from its ELEVEN_VOICE_KEYS line (one key, or several
separated by commas, tried in order). Keys are never printed or written anywhere else.
Writes public/audio/vo_<id>.mp3 and public/audio/vo_<id>.json (character timings, for captions).
Adapted from the script that voiced the demos of Sightline and Burnlist, the owner's other entries."""
import base64
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICE = "cjVigY5qzO86Huf0OWal"  # Eric - Smooth, Trustworthy (premade)
URL = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128"  # 192 kbps is refused on the plan these keys belong to


def keys(path: str, name: str) -> list[str]:
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        k, _, v = line.partition("=")
        if k.strip() == name:
            return [x for x in re.split(r"[,;\s]+", v.strip().strip('"\'')) if x]
    raise SystemExit(f"no {name} line in the key file")


def speak(key_list: list[str], body: dict) -> dict:
    for i, key in enumerate(key_list):
        req = urllib.request.Request(URL, data=json.dumps(body).encode(), method="POST",
                                     headers={"xi-api-key": key, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            try:
                why = json.loads(e.read()).get("detail", {})
                why = why.get("status") or why.get("message") if isinstance(why, dict) else why
            except Exception:  # noqa: BLE001 - only for the message
                why = ""
            print(f"  key {i + 1} of {len(key_list)}: HTTP {e.code} {why}, trying the next")
    raise SystemExit("every voice key was refused")


def main() -> None:
    key_list = keys(sys.argv[1], "ELEVEN_VOICE_KEYS")
    only = set(sys.argv[2:])
    scenes = json.loads((ROOT / "narration.json").read_text(encoding="utf-8"))["scenes"]
    out = ROOT / "public" / "audio"
    out.mkdir(parents=True, exist_ok=True)
    for s in scenes:
        if only and s["id"] not in only:
            continue
        body = {"text": s.get("say", s["text"]), "model_id": "eleven_v3", "seed": 7,
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}}
        d = speak(key_list, body)
        (out / f"vo_{s['id']}.mp3").write_bytes(base64.b64decode(d["audio_base64"]))
        al = d.get("alignment") or d.get("normalized_alignment")
        (out / f"vo_{s['id']}.json").write_text(json.dumps({"text": s["text"], "alignment": al}), encoding="utf-8")
        end = al["character_end_times_seconds"][-1] if al else None
        print(s["id"], "ok", f"{end:.2f}s" if end else "no alignment")


if __name__ == "__main__":
    main()
