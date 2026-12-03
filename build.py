import base64, os, re, sys, json

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/downloads/bounce-breaker.html"


def b64(path):
    with open(os.path.join(ROOT, path), "rb") as f:
        return base64.b64encode(f.read()).decode()


def data_uri(path):
    ext = "webp" if path.endswith(".webp") else "png"
    return "data:image/" + ext + ";base64," + b64(path)


html = open(os.path.join(ROOT, "src/page.html"), encoding="utf-8").read()
css = open(os.path.join(ROOT, "src/style.css"), encoding="utf-8").read()

# 폰트 인라인
for f in ("Galmuri11.woff2", "Galmuri11-Bold.woff2"):
    css = css.replace('url("fonts/%s")' % f, 'url("data:font/woff2;base64,%s")' % b64("fonts/" + f))

assets = {}
adir = os.path.join(ROOT, "assets")
for f in sorted(os.listdir(adir)):
    if f.endswith(".webp"):
        assets[f.rsplit(".", 1)[0]] = data_uri("assets/" + f)

html = html.replace('<link rel="stylesheet" href="src/style.css">', "<style>\n" + css + "\n</style>")
scripts = ["src/data.js", "src/audio.js", "src/engine.js", "src/ui.js"]
js = []
for s in scripts:
    js.append("/* ==== " + s + " ==== */\n" + open(os.path.join(ROOT, s), encoding="utf-8").read())
    html = html.replace('<script src="%s"></script>' % s, "")
asset_js = "window.BB_ASSETS = " + json.dumps(assets, ensure_ascii=False) + ";"
bundle = "\n<script>\n" + asset_js + "\n</script>\n<script>\n" + "\n".join(js) + "\n</script>"
html = html.replace("</body>", bundle + "\n</body>")

# 데스크톱 배경
html = html.replace('<div id="app">', '<div id="app" style="--title-bg:url(\'' + assets.get("bg_title", "") + '\')">')

os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(html)
print("built", OUT, round(os.path.getsize(OUT) / 1024 / 1024, 2), "MB | assets", len(assets))
