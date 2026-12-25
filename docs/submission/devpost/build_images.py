"""Build the pictures for the README (docs/images), the Devpost thumbnail and the Devpost gallery.

The game pictures are stills from `node video/scripts/stills.mjs` (rounds played by the game's bots on the live site). The
diagrams are the PNGs from `docs/diagrams/build_diagrams.py --png`. Needs `pip install playwright pillow` and `npm ci` in
docs/diagrams for the fonts.
"""
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
STILLS, DIAGRAMS, IMAGES, GALLERY = ROOT / "video/out/stills", ROOT / "docs/diagrams/png", ROOT / "docs/images", HERE / "gallery"
FONTS = ROOT / "docs/diagrams/node_modules"

CSS = f"""
@font-face {{ font-family: Pro; src: url('{(FONTS / "@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2").as_uri()}'); }}
@font-face {{ font-family: Ui; font-weight: 100 900; src: url('{(FONTS / "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2").as_uri()}'); }}
* {{ box-sizing: border-box; margin: 0; }}
body {{ background: #05070c; color: #f4f6fb; font: 400 22px/1.4 Ui; overflow: hidden; }}
h1 {{ font: 600 60px/1.05 Pro; }} p {{ color: #9aa6bd; }}
.blue {{ color: #56b4e9; }} .yellow {{ color: #f0e442; }}
.frame {{ position: absolute; inset: 0; padding: 48px 56px; display: flex; flex-direction: column; gap: 28px; }}
.fill {{ flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 28px; }}
.fill > img {{ max-width: 100%; max-height: 100%; }}
img {{ display: block; }} .big {{ border: 2px solid #56b4e9; }} .phone {{ border: 2px solid #f0e442; border-radius: 22px; }}
.label {{ font: 600 26px Ui; margin-bottom: 12px; }}
"""
MARK = '<svg viewBox="0 0 58 58" width="{0}" height="{0}"><circle cx="29" cy="29" r="25" fill="none" stroke="#56b4e9" stroke-width="7.5"/><circle cx="29" cy="29" r="9.5" fill="#f4f6fb"/></svg>'


def still(name: str) -> str:
    return (STILLS / f"{name}.png").as_uri()


def pair(wide: int, narrow: int) -> str:
    return (f'<div><div class="label blue">Big screen: the Runner</div><img class="big" src="{still("duo-1-big")}" width="{wide}"></div>'
            f'<div><div class="label yellow">Phone: the Spotter</div><img class="phone" src="{still("duo-1-phone")}" width="{narrow}"></div>')


def slide(title: str, text: str, body: str) -> str:
    return f'<div class="frame"><div><h1>{title}</h1><p>{text}</p></div><div class="fill">{body}</div></div>'


def screen(name: str, width: int = 1000) -> str:
    return f'<img class="big" src="{still(name)}" width="{width}">'


def crop(name: str, side: str, label: str, width: int, left: int, top: int, zoom: int, height: int = 690) -> str:
    """A window on a still, `zoom` pixels wide, moved by (left, top)."""
    head = f'<div class="label {"yellow" if side == "phone" else "blue"}">{label}</div>' if label else ""
    return (f'<div>{head}<div class="{side}" style="position:relative;overflow:hidden;width:{width}px;height:{height}px">'
            f'<img src="{still(name)}" style="position:absolute;width:{zoom}px;left:{left}px;top:{top}px"></div></div>')


def diagram(name: str) -> str:
    return f'<div class="frame" style="padding:20px"><div class="fill"><img src="{(DIAGRAMS / f"{name}.png").as_uri()}" style="width:100%;height:100%;object-fit:contain"></div></div>'


COVER = f"""
<div style="position:absolute;left:64px;top:30px;display:flex;align-items:center;gap:40px">{MARK.format(180)}<span style="font:600 230px/1 Pro">Spotter</span></div>
<div style="position:absolute;left:68px;top:306px;font:600 76px/1 Pro"><span class="blue">One runs blind.</span> <span class="yellow">One sees everything.</span></div>
<div style="position:absolute;left:0;top:420px;width:600px;height:380px;overflow:hidden;border-top:6px solid #56b4e9"><img src="{still("duo-1-big")}" style="position:absolute;width:1900px;left:-440px;top:-310px"></div>
<div style="position:absolute;left:600px;top:420px;width:600px;height:380px;overflow:hidden;border-top:6px solid #f0e442"><img src="{still("duo-1-phone")}" style="position:absolute;width:1688px;left:-350px;top:-150px"></div>
"""

BOTS = "Round played by the game's bots on the live site."
PAGES = [
    (IMAGES / "two-views.png", 1600, 560, f'<div class="frame" style="padding:0"><div class="fill">{pair(836, 700)}</div></div>'),
    (HERE / "cover.png", 1200, 800, COVER),
    (GALLERY / "1-two-views.png", 1500, 1000, slide("One runs blind. One sees everything. Talk.", f"The same moment on both screens, cropped. {BOTS}",
        crop("duo-1-big", "big", "Big screen: the Runner", 680, 0, 0, 1227, 606) + crop("duo-1-phone", "phone", "Phone: the Spotter", 680, -403, -117, 2030, 606))),
    (GALLERY / "2-replay.png", 1500, 1000, slide("After the round, everyone sees what the Spotter saw", f"A 10-second replay with the Runner's path in blue. {BOTS}", screen("replay", 1290))),
    (GALLERY / "3-solo.png", 1500, 1000, slide("Nobody to play with? A bot calls the way", f"Press B with no phone connected. The bot pings, and speaks and shows its calls. {BOTS}", screen("solo-4", 1290))),
    (GALLERY / "4-score.png", 1500, 1000, slide("Three letters for the leaderboard", f"Initials and scores stay in this browser. {BOTS}", crop("initials", "big", "", 680, -460, -210, 1600) + crop("board", "big", "", 680, -460, -160, 1600))),
    (GALLERY / "5-round.png", 1500, 1000, diagram("round-timeline")),
    (GALLERY / "6-user-flow.png", 1500, 1000, diagram("user-flow")),
    (GALLERY / "7-architecture.png", 1500, 1000, diagram("system-architecture")),
    (GALLERY / "8-data-flow.png", 1500, 1000, diagram("data-flow")),
]

if __name__ == "__main__":
    for d in (IMAGES, GALLERY):
        d.mkdir(parents=True, exist_ok=True)
    for name, source in (("replay", "replay"), ("solo", "solo-4")):
        Image.open(STILLS / f"{source}.png").convert("RGB").resize((1280, 720), Image.LANCZOS).save(IMAGES / f"{name}.png", optimize=True)
    page_file = HERE / "_page.html"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for out, w, h, body in PAGES:
            page_file.write_text(f"<!doctype html><meta charset=utf-8><style>{CSS}</style>{body}", encoding="utf-8")
            page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=2 if out.name == "cover.png" else 1.5)
            page.goto(page_file.as_uri())
            page.evaluate("document.fonts.ready")
            broken = page.evaluate("[...document.images].filter(i => !i.naturalWidth).map(i => i.src)")
            if broken:
                raise SystemExit(f"missing pictures: {broken}")
            page.screenshot(path=str(out))
            page.close()
            print(out.relative_to(ROOT), out.stat().st_size // 1024, "KB")
        browser.close()
    page_file.unlink()
