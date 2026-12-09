import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from brandlib import *
from mascots import CAST, scoop
K = {c["key"]: c for c in CAST}

def mchar(key, x, y, s):
    return f'<g transform="translate({x:.1f} {y:.1f}) scale({s/256:.4f})">{K[key]["fn"]()}</g>'

def rich(parts, x, y):
    """parts: (text, font, wght, size, fill, tracking). Returns (svg, endx)"""
    out = ""; cx = x
    for t, f, w, s, fill, tr in parts:
        out += text_path(t, cx, y, s, f, w, fill, tr); cx += text_width(t, f, w, s, tr) + s * 0.02
    return out, cx

def dotgrid(id_, w, h, color, op=0.09, gap=28, r=1.6):
    return (f'<defs><pattern id="{id_}" width="{gap}" height="{gap}" patternUnits="userSpaceOnUse"><circle cx="{gap/2}" cy="{gap/2}" r="{r}" fill="{color}"/></pattern></defs>'
            f'<rect width="{w}" height="{h}" fill="url(#{id_})" opacity="{op}"/>')

def pill(x, y, text, fg, border, size=17, pad=14, h=36):
    w = text_width(text, "geistmono", 500, size, 0.02) + pad * 2
    return (f'<rect x="{x}" y="{y}" width="{w:.1f}" height="{h}" rx="{h/2}" fill="none" stroke="{border}" stroke-width="1.6"/>'
            + text_path(text, x + pad, y + h/2 + size*0.35, size, "geistmono", 500, fg, 0.02)), w

def ticker(x, y, w, h, bg, fg, text, size=19):
    t = text_path(text, x + 28, y + h/2 + size*0.35, size, "geistmono", 600, fg, 0.04)
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{bg}"/>'
            f'<circle cx="{x+36}" cy="{y+h/2}" r="7" fill="{fg}"/>' + text_path(text, x + 62, y + h/2 + size*0.35, size, "geistmono", 600, fg, 0.04))

def stage_cast(x, y, w, h, bg=C["paper"], layout="hero"):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="28" fill="{bg}"/>'
    if layout == "hero":      # hero big centre + 6 around
        hs = h * 0.50; sm = h * 0.30
        s += mchar("scoop", x + w/2 - hs/2, y + h/2 - hs/2 + 6, hs)
        pos = [("slate", 0.10, 0.04), ("quill", 0.37, -0.02), ("echo", 0.64, 0.04), ("ledger", 0.10, 0.62), ("scout", 0.37, 0.68), ("beacon", 0.64, 0.62)]
        for k, fx, fy in pos:
            s += mchar(k, x + w * fx + (w*0.26 - sm)/2, y + h * fy, sm)
    else:                       # row of 7
        n = 7; sm = min(h * 0.9, w / n * 1.12); step = (w - sm) / (n - 1)
        order = ["slate", "quill", "scoop", "echo", "ledger", "scout", "beacon"]
        for i, k in enumerate(order):
            ss = sm * (1.18 if k == "scoop" else 1.0)
            s += mchar(k, x + i * step - (ss - sm)/2, y + (h - ss)/2 + (ss-sm)/2*-0.2, ss)
    return s

def hero_scene(W, H, dark=True, tagline_size=66, show_stage=True, stage=(0.64, 0.12, 0.34, 0.66), ticker_h=56, headline=("Your ", "AI newsroom", "for social media."), sub="The open-source, AI-agent-first alternative to Metricool.", pad=72, lock_scale=0.62, chips=True, ticker_text="LIVE  ·  Post verified on X, LinkedIn, Bluesky, Mastodon  ·  Approved by you"):
    bg = C["ink"] if dark else C["paper"]; fg = "#FFFFFF" if dark else C["ink"]; mut = C["mist"] if dark else C["ink3"]
    acc = C["signal"] if dark else C["signal_text"]
    s = f'<rect width="{W}" height="{H}" fill="{bg}"/>' + dotgrid("g", W, H, fg, .07 if dark else .06)
    lw = lockup_h(*( (C["signal"], "#fff", "#8083FF", "#FFFFFF") if dark else (C["signal"], "#fff", C["press"], C["ink"]) ))
    s += f'<g transform="translate({pad},{pad*0.8}) scale({lock_scale})">{lw[0]}</g>'
    y1 = pad * 0.8 + 128*lock_scale + tagline_size * 1.25
    a, ex = rich([(headline[0], "geist", 800, tagline_size, fg, -0.035), (headline[1], "serifi", 400, tagline_size * 1.12, acc, -0.01)], pad, y1)
    b = text_path(headline[2], pad, y1 + tagline_size * 1.12, tagline_size, "geist", 800, fg, -0.035)
    s += a + b
    sy = y1 + tagline_size * 1.12 + 56
    lines = wrap(sub, 46 if W > 1100 else 38)
    s += para(lines, pad, sy, 28 if W > 1100 else 24, 38, key="geist", wght=500, fill=mut)
    if chips:
        cy = sy + len(lines) * 38 + 14; cx = pad
        for t in ("Self-hostable", "MCP · API · CLI", "Nothing paywalled"):
            p, w = pill(cx, cy, t, fg, mut if not dark else C["ink3"]); s += p; cx += w + 12
    if show_stage:
        sx, sy2, sw, sh = stage
        s += stage_cast(W*sx, H*sy2, W*sw, H*sh, C["paper"] if dark else C["paper2"])
    if ticker_h:
        s += ticker(0, H - ticker_h, W, ticker_h, C["signal"], C["ink"], ticker_text)
    return s
