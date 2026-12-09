import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from brandlib import *
import cairosvg
from PIL import Image
R = "/workspace/postnewsroom-brand/logo"
for d in ("icon", "wordmark", "lockup-horizontal", "lockup-stacked", "app-icons", "favicons"):
    os.makedirs(f"{R}/{d}", exist_ok=True)

def save(path, svgstr, png_w=None):
    open(f"{R}/{path}.svg", "w").write(svgstr)
    if png_w: cairosvg.svg2png(bytestring=svgstr.encode(), write_to=f"{R}/{path}.png", output_width=png_w)

TITLE = "PostNewsroom"
SIG, IND, INK, SURF = C["signal"], C["press"], C["ink"], C["paper"]
IND_L = "#8083FF"
# ---- icon
save("icon/postnewsroom-icon", svg(128,128, mark(SIG,"#fff",IND), title=TITLE), 1024)
save("icon/postnewsroom-icon-on-dark", svg(128,128, mark(SIG,"#fff",IND_L), title=TITLE), 1024)
save("icon/postnewsroom-icon-ink", svg(128,128, mark(INK,"#fff",SIG), title=TITLE), 1024)
save("icon/postnewsroom-icon-mono-black", svg(128,128, mark(body="#000", mono=True), title=TITLE), 1024)
save("icon/postnewsroom-icon-mono-white", svg(128,128, mark(body="#fff", mono=True), title=TITLE), 1024)
# ---- wordmark
for name, ink in (("", INK), ("-on-dark", "#FFFFFF"), ("-mono-black", "#000"), ("-mono-white", "#fff")):
    wm, w = wordmark(0, 56, 76, ink, ink)
    save(f"wordmark/postnewsroom-wordmark{name}", svg(round(w), 72, f'<g transform="translate(0,2)">{wm}</g>', title=TITLE), 2000)
# ---- horizontal lockups
def lock(name, fn):
    inner, w = fn(); w = round(w)
    save(f"lockup-horizontal/postnewsroom-lockup{name}", svg(w, 128, inner, title=TITLE), 2400)
lock("", lambda: lockup_h(SIG, "#fff", IND, INK))
lock("-on-dark", lambda: lockup_h(SIG, "#fff", IND_L, "#FFFFFF"))
lock("-mono-black", lambda: lockup_h_mono("#000"))
lock("-mono-white", lambda: lockup_h_mono("#fff"))
# ---- stacked
for name, a_ in (("", (SIG,"#fff",IND,INK)), ("-on-dark", (SIG,"#fff",IND_L,"#FFFFFF"))):
    inner, w = lockup_v(*a_); w = round(w)
    save(f"lockup-stacked/postnewsroom-stacked{name}", svg(w, 196, inner, title=TITLE), 1600)
# ---- app icons (tile + mark)
def app_icon(bg, body, bars, flap, full_bleed=False, size=512):
    s = 2.55 * size/512; ox = (size - 112*s)/2 - 8*s; oy = (size - 116*s)/2 - 8*s - 0.01*size
    rx = 0 if full_bleed else size*0.2237
    return svg(size, size, f'<rect width="{size}" height="{size}" rx="{rx:.1f}" fill="{bg}"/><g transform="translate({ox:.1f},{oy:.1f}) scale({s:.3f})">{mark(body,bars,flap)}</g>', title=TITLE)
variants = {"": (SIG, "#fff", SIG, IND),                 # signal tile, white bubble, indigo fold
            "-surface": ("#FFFFFF", SIG, "#fff", IND),   # light tile, coloured mark
            "-dark": (INK, SIG, "#fff", IND_L)}          # ink tile, coloured mark
for suf, (bg, body, bars, flap) in variants.items():
    save(f"app-icons/app-icon{suf}", app_icon(bg, body, bars, flap), 512)
    cairosvg.svg2png(bytestring=app_icon(bg, body, bars, flap, size=1024).encode(), write_to=f"{R}/app-icons/app-icon{suf}-1024.png", output_width=1024)
save("app-icons/app-icon-maskable", app_icon(SIG, "#fff", SIG, IND, full_bleed=True), 512)
cairosvg.svg2png(bytestring=app_icon(SIG, "#fff", SIG, IND, full_bleed=True, size=180).encode(), write_to=f"{R}/app-icons/apple-touch-icon-180.png", output_width=180)
# ---- favicons (simplified glyph, full-bleed tile with rounded corners)
def fav(size, dark=True):
    bg, body, bars = (SIG, "#fff", SIG)
    s = size/128*0.84; off = size*0.08
    return svg(size, size, f'<rect width="{size}" height="{size}" rx="{size*0.22:.1f}" fill="{bg}"/><g transform="translate({off+ size*0.02:.2f},{off-size*0.02:.2f}) scale({s:.4f})">{mark_small(body,bars,IND)}</g>', title=TITLE)
fs = fav(32); open(f"{R}/favicons/favicon.svg", "w").write(fs)
for n in (16, 32, 48):
    cairosvg.svg2png(bytestring=fav(64).encode(), write_to=f"{R}/favicons/_tmp{n}.png", output_width=n*4)
    im = Image.open(f"{R}/favicons/_tmp{n}.png").convert("RGBA").resize((n, n), Image.LANCZOS)
    im.save(f"{R}/favicons/favicon-{n}.png"); os.remove(f"{R}/favicons/_tmp{n}.png")
Image.open(f"{R}/favicons/favicon-48.png").save(f"{R}/favicons/favicon.ico", sizes=[(16,16),(32,32),(48,48)])
Image.open(f"{R}/favicons/favicon-32.png")  # sanity
print("logo ok")
