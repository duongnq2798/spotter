"""Build Spotter-judge-guide.pdf from the Devpost story and the docs.

Needs `pip install playwright markdown` and `npm ci` in docs/diagrams for the fonts.
"""
import base64
import html
import re
from pathlib import Path

import markdown
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
GH = "https://github.com/duongnq2798/spotter/blob/main/"
RAW = "https://raw.githubusercontent.com/duongnq2798/spotter/main/"
SITE = "https://spotter.maatonbase.workers.dev"
PARTS = [("The project", "docs/DEVPOST.md"), ("Try it", "docs/DEVPOST.md"), ("How to play", "docs/HOW_TO_PLAY.md"),
         ("Architecture", "docs/ARCHITECTURE.md"), ("Relay protocol", "docs/PROTOCOL.md"),
         ("How AI built it", "AI_SHOWCASE.md"), ("Playtests", "docs/PLAYTEST.md"), ("Running it at a booth", "docs/BOOTH.md")]
seen: set[str] = set()


def data(path: Path) -> str:
    kind = {".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2"}[path.suffix]
    return f"data:{kind};base64,{base64.b64encode(path.read_bytes()).decode()}"


def picture(name: str) -> str:
    """A picture once; later uses point back to it. The hero is on the cover."""
    if name == "hero":
        return ""
    if name in seen:
        return '<p class="ref">(Picture shown earlier in this guide.)</p>'
    seen.add(name)
    svg = ROOT / "docs/diagrams" / f"{name}.svg"
    tall = ' style="max-height:225mm"' if name == "sequence-diagram" else ""
    return f'<img{tall} src="{data(svg if svg.exists() else ROOT / "docs/images" / f"{name}.png")}">'


def sentence(line: str) -> str:
    """ALONE, ABOUT 2 MINUTES -> Alone, about 2 minutes. The letter in front and any brackets keep their case."""
    letter, words, rest = re.fullmatch(r"([A-Z]\. )?([^(]*)(\(.*)?", line).groups(default="")
    return letter + words.capitalize() + rest


def convert(title: str, path: str) -> str:
    src = ROOT / path
    text = src.read_text(encoding="utf-8")
    if title == "The project":
        text = re.search(r"<!-- story -->\n(.*)<!-- /story -->", text, re.S)[1]
        text = re.sub(r"^## Start here\n.*?(?=^!\[)", "", text, flags=re.S | re.M)  # the cover has the links
        text = re.sub(r"!\[([^\]]*)\]\(" + re.escape(RAW) + r"docs/(?:diagrams/png|images)/([\w-]+)\.png\)", r'<img src="\2.png">', text)
    elif title == "Try it":
        body = html.escape(re.search(r"```text testing\n(.*?)```", text, re.S)[1])
        body = re.sub(r"https?://[^\s,]+[^\s,.:)]", lambda m: f'<a href="{m[0]}">{m[0]}</a>', body)
        out, code = [], False
        for line in body.strip().split("\n"):
            if re.fullmatch(r"[A-Z][A-Z .,0-9]*( \(.*\))?", line) and len(line) > 9:
                out.append(f"<h2>{sentence(line)}</h2>")
            elif line.startswith(("git ", "cd ", "npm ")):
                out.append(f'<p class="cmd"><code>{line}</code></p>')
            elif line:
                out.append(f'<p class="step">{line}</p>')
        return "".join(out)
    else:
        text = re.sub(r"^# .+\n", "", text, count=1)
    text = re.sub(r"(?m)^(?![-\s|>#]|\d+\.)(.+)\n(?=- )", r"\1\n\n", text)  # GitHub starts a list without a blank line
    page = markdown.markdown(text, extensions=["tables", "fenced_code", "sane_lists"])
    page = re.sub(r'<img [^>]*?src="[^"]*?([\w-]+)\.(?:svg|png)"[^>]*>', lambda m: picture(m[1]), page)

    def link(m: re.Match) -> str:
        url = m[1]
        if re.match(r"https?:", url):
            return m[0]
        file, _, anchor = url.partition("#")
        target = (src.parent / file).resolve().relative_to(ROOT).as_posix() if file else path
        return f'href="{GH}{target}{"#" + anchor if anchor else ""}"'

    return re.sub(r'href="([^"]+)"', link, page)


CSS = """@page{size:A4;margin:17mm 16mm 18mm}*{box-sizing:border-box}body{font:10.3pt/1.5 Ui,'Segoe UI',sans-serif;color:#17171a;margin:0}
h1{font:600 25pt/1.1 Pro;margin:0 0 12pt;border-top:3px solid #17171a;padding-top:9pt}h2{font:600 16pt/1.2 Pro;margin:17pt 0 5pt;break-after:avoid}
h3{font-size:11.2pt;margin:12pt 0 3pt;break-after:avoid}p,ul,ol{margin:5pt 0}li{margin:2pt 0}img{max-width:100%;max-height:112mm;margin:7pt auto;break-inside:avoid;display:block}
table{border-collapse:collapse;width:100%;font-size:8.9pt;margin:7pt 0}td,th{border-bottom:1px solid #d5d5cf;padding:3.5pt 6pt 3.5pt 0;text-align:left;vertical-align:top}tr{break-inside:avoid}th{border-bottom:1.5px solid #17171a}
code{font:8.7pt Mono,monospace;background:#eef1f6;padding:.5pt 2.5pt;border-radius:3px;overflow-wrap:anywhere}pre{background:#eef1f6;padding:7pt 9pt;border-radius:6px;white-space:pre-wrap;break-inside:avoid}pre code{padding:0;background:none}
a{color:#0b5f8f;text-decoration:none}section{break-before:page}.cover img{margin:0 0 14pt}.ref{color:#6e6e76;font-size:9pt}ol.toc{columns:2;padding-left:16pt}.cmd{margin:1pt 0}.step{margin:4pt 0}"""
FACES = [("Ui", "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", "100 900"),
         ("Pro", "@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2", "600"),
         ("Mono", "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", "100 800")]
LINKS = [("Play it now", SITE), ("Demo video (2:36)", "https://youtu.be/2cW0z90VSvQ"), ("Source code (MIT)", "https://github.com/duongnq2798/spotter"),
         ("Run it yourself", "https://github.com/duongnq2798/spotter#run-it-yourself"), ("AI workflow story (bonus)", GH + "AI_SHOWCASE.md"),
         ("Every Air prompt, word for word", GH + "docs/air/PROMPTS.md"), ("Devpost page", "https://devpost.com/software/spotter-9ae5xi")]

if __name__ == "__main__":
    faces = "".join(f"@font-face{{font-family:{n};src:url({data(ROOT / 'docs/diagrams/node_modules' / p)});font-weight:{w}}}" for n, p, w in FACES)
    links = "".join(f'<tr><td>{n}</td><td><a href="{u}">{u.removeprefix("https://")}</a></td></tr>' for n, u in LINKS)
    toc = "".join(f'<li><a href="#p{i}">{t}</a></li>' for i, (t, _) in enumerate(PARTS, 1))
    cover = (f'<div class="cover"><img src="{data(ROOT / "docs/diagrams/hero.svg")}"><p><b>Judge guide.</b> Cloud9 × JetBrains Sky\'s The Limit Hackathon 2026, '
             "Category 3 (Event Mini Game). Everything needed to judge Spotter in one file. The same documents are in the repository.</p>"
             "<p><b>Two minutes, alone:</b> open the game on a computer, press <b>B</b>, and follow the blue rings.</p>"
             f'<h2>Links</h2><table>{links}</table><h2>Contents</h2><ol class="toc">{toc}</ol></div>')
    body = cover + "".join(f'<section id="p{i}"><h1>{i}. {t}</h1>{convert(t, p)}</section>' for i, (t, p) in enumerate(PARTS, 1))
    page_file = HERE / "_guide.html"
    page_file.write_text(f"<!doctype html><html lang=en><meta charset=utf-8><title>Spotter: judge guide</title><style>{faces}{CSS}</style><body>{body}", encoding="utf-8")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page()
            page.goto(page_file.as_uri())
            page.evaluate("document.fonts.ready")
            page.pdf(path=str(HERE / "Spotter-judge-guide.pdf"), prefer_css_page_size=True, print_background=True, display_header_footer=True,
                     header_template="<span></span>",
                     footer_template="<div style='font-size:7.5pt;width:100%;padding:0 16mm;color:#777;display:flex;justify-content:space-between'>"
                                     "<span>Spotter judge guide</span><span class='pageNumber'></span></div>")
            browser.close()
    finally:
        page_file.unlink()
    print("ok", (HERE / "Spotter-judge-guide.pdf").stat().st_size // 1024, "KB")
