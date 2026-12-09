import sys, os, html; sys.path.insert(0, os.path.dirname(__file__))
from brandlib import *; from mascots import *
import cairosvg
R = "/workspace/postnewsroom-brand/mascots"
os.makedirs(f"{R}/svg", exist_ok=True); os.makedirs(f"{R}/png", exist_ok=True)
for c in CAST:
    s = char_svg(c["fn"]).replace('role="img"', '')
    s = s.replace("<svg ", f'<svg role="img" aria-label="{html.escape(c["name"]+", "+c["role"])}" ', 1)
    open(f"{R}/svg/{c['key']}.svg", "w").write(s)
    cairosvg.svg2png(bytestring=s.encode(), write_to=f"{R}/png/{c['key']}.png", output_width=1024, output_height=1024)
print("mascots ok")

from scenes import mchar
import cairosvg as _c
W, H = 2000, 880
inner = f'<rect width="{W}" height="{H}" fill="{C["paper"]}"/>'
order = ["slate", "quill", "scoop", "echo", "ledger", "scout", "beacon"]
for i, k in enumerate(order):
    cc = [c for c in CAST if c["key"] == k][0]; big = k == "scoop"; sz = 330 if big else 260; cx = 150 + i * 283
    inner += mchar(k, cx - sz/2, 520 - 0.914*sz, sz)
    inner += text_path(cc["name"], cx, 586, 34, "display", 700, C["ink"], -0.01, "middle")
    inner += text_path(cc["role"], cx, 620, 17, "text", 500, C["signal_text"], 0.01, "middle")
    for j, ln in enumerate(wrap(cc["line"], 24)): inner += text_path(ln, cx, 664 + j*23, 15.5, "text", 400, C["ink3"], 0, "middle")
inner += text_path("The PostNewsroom crew", 100, 100, 44, "display", 700, C["ink"], -0.02)
inner += text_path("One hero, six agents. Each hue maps to a department; use them sparingly.", 100, 140, 20, "text", 400, C["ink3"])
s2 = svg(W, H, inner, title="PostNewsroom mascot lineup")
open(f"{R}/mascot-lineup.svg", "w").write(s2); _c.svg2png(bytestring=s2.encode(), write_to=f"{R}/mascot-lineup.png", output_width=W)
print("lineup ok")
