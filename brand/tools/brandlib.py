"""PostNewsroom brand library: palette, text-to-path, logo mark, mascot characters.
All SVG output is outlined (no font dependencies). Fonts: Geist, Geist Mono, Instrument Serif (SIL OFL)."""
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import functools, textwrap

G = "/usr/share/fonts/truetype/sand-box/google"
FONTS = {
    "display": f"{G}/Outfit/Outfit-VariableFont_wght.ttf",            # Outfit, SIL OFL 1.1
    "text": f"{G}/Roboto/Roboto-VariableFont_wdth,wght.ttf",         # Roboto, SIL OFL 1.1 (v3)
    "mono": f"{G}/Roboto Mono/RobotoMono-VariableFont_wght.ttf",     # Roboto Mono, Apache-2.0
}
def _resolve(key, wght):
    """legacy keys used by the scene scripts: geist -> Roboto (<700) / Outfit (>=700); geistmono -> Roboto Mono; serifi -> Outfit accent"""
    if key in ("display", "text", "mono"): return key, wght
    if key == "geistmono": return "mono", wght
    if key in ("serif", "serifi"): return "display", 600
    return ("display", wght) if wght >= 700 else ("text", wght)

# ---- palette (Material 3 tonal; see palette.py) ---------------------------
C = dict(
    ink="#1B1B1F", ink2="#303034", ink3="#46464F", slate="#5E5D67", mist="#C7C5D0",
    rule="#C7C5D0", paper2="#F0EDF1", paper="#FBF8FD", white="#FFFFFF",
    signal="#FF5A28", signal_d="#D63D08", signal_l="#FFDBD1", signal_text="#D23B04",
    live="#12B3A0", live_d="#006B5F", live_l="#C6F6EC", live_dk="#54DBC7",
    press="#5A5CF2", press_d="#4748DF", press_l="#E1E0FF",
    amber="#FFBA35", pink="#FFB5A0", teal="#12B3A0", violet="#5A5CF2",
    danger="#BA1A1A",
)

# ---- text -> path --------------------------------------------------------
@functools.lru_cache(None)
def _font(key, wght=None):
    f = TTFont(FONTS[key])
    if "fvar" in f:
        loc = {a.axisTag: a.defaultValue for a in f["fvar"].axes}
        if wght is not None and "wght" in loc: loc["wght"] = max(min(wght, 900), 100)
        f = instancer.instantiateVariableFont(f, loc, inplace=False)
    return f

def text_width(s, key="geist", wght=700, size=100, tracking=0.0):
    key, wght = _resolve(key, wght); f = _font(key, wght); upm = f["head"].unitsPerEm; cmap = f.getBestCmap(); hm = f["hmtx"]
    w = 0
    for ch in s:
        g = cmap.get(ord(ch), ".notdef"); w += hm[g][0] * size / upm + tracking * size
    return w - (tracking * size if s else 0)

def text_path(s, x, y, size, key="geist", wght=700, fill="#000", tracking=0.0, anchor="start", extra=""):
    """Returns <path> with outlined glyphs; (x,y)=baseline origin."""
    tw = text_width(s, key, wght, size, tracking)
    key, wght = _resolve(key, wght); f = _font(key, wght); upm = f["head"].unitsPerEm; cmap = f.getBestCmap()
    gs = f.getGlyphSet(); hm = f["hmtx"]
    sc = size / upm
    if anchor == "middle": x -= tw / 2
    elif anchor == "end": x -= tw
    d = []; cx = x
    for ch in s:
        gname = cmap.get(ord(ch), ".notdef")
        pen = SVGPathPen(gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        tp = TransformPen(pen, (sc, 0, 0, -sc, cx, y))
        gs[gname].draw(tp)
        d.append(pen.getCommands())
        cx += hm[gname][0] * sc + tracking * size
    return f'<path d="{" ".join(d)}" fill="{fill}" {extra}/>'

def wrap(s, width_chars):
    return textwrap.wrap(s, width_chars)

def para(lines, x, y, size, lh, **kw):
    return "".join(text_path(l, x, y + i * lh, size, **kw) for i, l in enumerate(lines))

# ---- logo mark -----------------------------------------------------------
# 128-unit grid. Bubble with dog-eared corner (post + newspaper page), 3 column bars, live flap.
BODY = "M36 8H80L120 48V76Q120 104 92 104H60L30 124L40 104H36Q8 104 8 76V36Q8 8 36 8Z"
FLAP = "M80 8L120 48H80Z"

def mark(body=None, bars=None, flap=None, mono=False, bg_cut=None):
    body = body or C["signal"]; bars = bars or "#FFFFFF"; flap = flap or C["press"]
    if mono:
        # single colour: bars + folded flap knocked out (evenodd)
        d = (BODY + "M28 29H72Q77 29 77 34V34Q77 39 72 39H28Q23 39 23 34V34Q23 29 28 29Z"
             "M28 51H92Q97 51 97 56Q97 61 92 61H28Q23 61 23 56Q23 51 28 51Z"
             "M28 73H64Q69 73 69 78Q69 83 64 83H28Q23 83 23 78Q23 73 28 73Z"
             "M86 22L106 42H86Z")
        return f'<path fill-rule="evenodd" d="{d}" fill="{body}"/>'
    return (f'<path d="{BODY}" fill="{body}"/>'
            f'<path d="{FLAP}" fill="{flap}" stroke="{flap}" stroke-width="2" stroke-linejoin="round"/>'
            f'<rect x="23" y="29" width="54" height="10" rx="5" fill="{bars}"/>'
            f'<rect x="23" y="51" width="74" height="10" rx="5" fill="{bars}"/>'
            f'<rect x="23" y="73" width="46" height="10" rx="5" fill="{bars}"/>'
            f'<circle cx="86" cy="78" r="6" fill="{flap}"/>')

def mark_small(body, bars, flap):
    """Favicon-weight variant: fewer, bolder details."""
    return (f'<path d="{BODY}" fill="{body}"/>'
            f'<path d="{FLAP}" fill="{flap}" stroke="{flap}" stroke-width="2" stroke-linejoin="round"/>'
            f'<rect x="22" y="29" width="48" height="14" rx="7" fill="{bars}"/>'
            f'<rect x="22" y="59" width="76" height="14" rx="7" fill="{bars}"/>')

def svg(w, h, inner, vb=None, bg=None, title=None):
    vb = vb or f"0 0 {w} {h}"
    import html; t = f"<title>{html.escape(title)}</title>" if title else ""
    b = f'<rect width="100%" height="100%" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}" role="img">{t}{b}{inner}</svg>'

def wordmark(x, y, size, ink, accent=None, tracking=-0.025):
    """'Post' bold + 'Newsroom' medium; baseline at y. Returns (svg, width)."""
    w1 = text_width("Post", "display", 700, size, tracking) + size * tracking
    a = text_path("Post", x, y, size, "display", 700, ink, tracking)
    b = text_path("Newsroom", x + w1 + size*0.02, y, size, "display", 500, accent or ink, tracking)
    return a + b, w1 + size*0.02 + text_width("Newsroom", "display", 500, size, tracking)

def lockup_h(ink, bars, flap, wm_ink, pad=0, unit=1.0):
    """Horizontal lockup: mark (128 box) + wordmark. canvas height 128*unit..."""
    s = 1.0
    wm, ww = wordmark(0, 0, 76, wm_ink)
    x0 = 128 + 26
    inner = (f'<g>{mark(ink, bars, flap)}</g>'
             f'<g transform="translate({x0},82)">{wm}</g>')
    return inner, x0 + ww

def lockup_h_mono(color):
    wm, ww = wordmark(0, 0, 76, color)
    x0 = 154
    return f'<g>{mark(body=color, mono=True)}</g><g transform="translate({x0},82)">{wm}</g>', x0 + ww

def lockup_v(ink, bars, flap, wm_ink):
    wm, ww = wordmark(0, 0, 60, wm_ink)
    return (f'<g transform="translate({(ww-128)/2},0)">{mark(ink,bars,flap)}</g>'
            f'<g transform="translate(0,190)">{wm}</g>'), ww
