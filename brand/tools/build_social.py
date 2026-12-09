import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from scenes import *
import cairosvg
R = "/workspace/postnewsroom-brand/social"; os.makedirs(R, exist_ok=True)
def out(name, w, h, inner, title):
    s = svg(w, h, inner, title=title)
    open(f"{R}/{name}.svg", "w").write(s)
    cairosvg.svg2png(bytestring=s.encode(), write_to=f"{R}/{name}.png", output_width=w, output_height=h)

# 1) GitHub social preview 1280x640
out("github-social-preview-1280x640", 1280, 640, hero_scene(1280, 640, True, 70, stage=(0.625, 0.10, 0.355, 0.74), ticker_h=60), "PostNewsroom: your AI newsroom for social media")

# 2) X header 1500x500 (avatar sits lower-left; keep text to the right of x=330 and inside y 70..430)
W, H = 1500, 500
inner = f'<rect width="{W}" height="{H}" fill="{C["ink"]}"/>' + dotgrid("g2", W, H, C["paper"], .07)
X0 = 290
inner += rich([("Your ", "geist", 800, 54, C["paper"], -0.035), ("AI newsroom", "serifi", 400, 61, C["signal"], -0.01)], X0, 190)[0]
inner += text_path("for social media.", X0, 250, 54, "geist", 800, C["paper"], -0.035)
inner += para(["The open-source, AI-agent-first", "alternative to Metricool.", "You're the editor-in-chief."], X0, 300, 21, 30, key="geist", wght=500, fill=C["mist"])
inner += stage_cast(900, 92, 570, 270, C["paper"], layout="row")
inner += ticker(0, H - 52, W, 52, C["signal"], C["ink"], "LIVE  ·  Posts verified live  ·  Approvals & guardrails  ·  MCP · API · CLI  ·  Nothing paywalled", 18)
out("x-header-1500x500", W, H, inner, "PostNewsroom X header")

# 3) X avatar 400x400 (square, X crops to circle: keep the mark inside the middle 70%)
s = 400; sc = 2.15; ox = (s - 112*sc)/2 - 8*sc; oy = (s - 116*sc)/2 - 8*sc
out("x-avatar-400x400", s, s, f'<rect width="{s}" height="{s}" fill="{C["ink"]}"/><g transform="translate({ox:.1f},{oy:.1f}) scale({sc})">{mark(C["paper"], C["ink"], C["signal"])}</g>', "PostNewsroom avatar")

# 4) Open Graph 1200x630 (paper)
out("og-image-1200x630", 1200, 630, hero_scene(1200, 630, False, 68, stage=(0.625, 0.10, 0.355, 0.74), ticker_h=58), "PostNewsroom Open Graph image")

# 5) README hero banners 1600x520, light + dark
for name, dark in (("readme-hero-light", False), ("readme-hero-dark", True)):
    out(name, 1600, 520, hero_scene(1600, 520, dark, 64, stage=(0.60, 0.09, 0.37, 0.76), ticker_h=0, chips=True, pad=80, lock_scale=0.7), "PostNewsroom")
print("social ok")
