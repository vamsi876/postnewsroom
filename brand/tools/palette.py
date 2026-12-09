"""Material 3-style tonal palettes + colour roles for PostNewsroom (build-time only).
Tonal math: material-color-utilities (HCT), Apache-2.0 (via the `materialyoucolor` Python port, used as a generator only; output is plain hex)."""
from materialyoucolor.palettes.tonal_palette import TonalPalette
from materialyoucolor.hct.hct import Hct
from materialyoucolor.utils.color_utils import argb_from_rgb
def _hex(argb): return "#%06X" % (argb & 0xFFFFFF)
def _argb(h): h=h.lstrip('#'); return argb_from_rgb(int(h[0:2],16),int(h[2:4],16),int(h[4:6],16))
def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def ratio(a,b):
    la,lb=lum(a),lum(b); hi,lo=max(la,lb),min(la,lb); return (hi+0.05)/(lo+0.05)

SEEDS = {"primary": "#FF5A28", "secondary": "#5A5CF2", "tertiary": "#12B3A0", "sun": "#FFB400"}
def pal(h): return TonalPalette.from_int(_argb(h))
P = {k: pal(v) for k, v in SEEDS.items()}
P["error"] = TonalPalette.from_hue_and_chroma(25, 84) if hasattr(TonalPalette, "from_hue_and_chroma") else pal("#B3261E")
P["neutral"] = TonalPalette.from_hue_and_chroma(280, 4) if hasattr(TonalPalette, "from_hue_and_chroma") else pal("#7A7A85")
P["neutral-variant"] = TonalPalette.from_hue_and_chroma(280, 8)
TONES = [0,5,10,15,20,25,30,35,40,45,50,60,70,80,90,95,98,99,100]
def tone(name, t): return _hex(P[name].tone(t))
def tonal_table(): return {n: {str(t): tone(n, t) for t in TONES} for n in P}

def accent_tone(name, bg="#FBF8FD", minc=4.55):
    """vivid-but-accessible: highest tone (<=60) whose contrast vs white >= minc"""
    for t in range(60, 20, -1):
        if ratio(tone(name, t), bg) >= minc: return t
    return 40

def roles(dark):
    r = {}
    pt = {"primary": accent_tone("primary"), "secondary": accent_tone("secondary"), "tertiary": accent_tone("tertiary")}
    for a in ("primary", "secondary", "tertiary"):
        if not dark:
            r[a] = tone(a, pt[a]); r[f"on-{a}"] = tone(a, 100); r[f"{a}-container"] = tone(a, 90); r[f"on-{a}-container"] = tone(a, 10)
        else:
            r[a] = tone(a, 80); r[f"on-{a}"] = tone(a, 20); r[f"{a}-container"] = tone(a, 30); r[f"on-{a}-container"] = tone(a, 90)
    # custom colour "sun" (amber highlight): vivid fill, dark label
    if not dark:
        r["sun"] = tone("sun", 80); r["on-sun"] = tone("sun", 10); r["sun-container"] = tone("sun", 90); r["on-sun-container"] = tone("sun", 10)
    else:
        r["sun"] = tone("sun", 80); r["on-sun"] = tone("sun", 10); r["sun-container"] = tone("sun", 30); r["on-sun-container"] = tone("sun", 90)
    if not dark:
        r.update({"error": tone("error", 40), "on-error": tone("error", 100), "error-container": tone("error", 90), "on-error-container": tone("error", 10)})
        r.update({"background": tone("neutral", 98), "on-background": tone("neutral", 10), "surface": tone("neutral", 98), "on-surface": tone("neutral", 10),
                  "surface-variant": tone("neutral-variant", 90), "on-surface-variant": tone("neutral-variant", 30),
                  "surface-dim": tone("neutral", 87), "surface-bright": tone("neutral", 98),
                  "surface-container-lowest": tone("neutral", 100), "surface-container-low": tone("neutral", 96), "surface-container": tone("neutral", 94),
                  "surface-container-high": tone("neutral", 92), "surface-container-highest": tone("neutral", 90),
                  "outline": tone("neutral-variant", 50), "outline-variant": tone("neutral-variant", 80),
                  "inverse-surface": tone("neutral", 20), "inverse-on-surface": tone("neutral", 95), "inverse-primary": tone("primary", 80),
                  "scrim": "#000000", "shadow": "#000000"})
    else:
        r.update({"error": tone("error", 80), "on-error": tone("error", 20), "error-container": tone("error", 30), "on-error-container": tone("error", 90)})
        r.update({"background": tone("neutral", 6), "on-background": tone("neutral", 90), "surface": tone("neutral", 6), "on-surface": tone("neutral", 90),
                  "surface-variant": tone("neutral-variant", 30), "on-surface-variant": tone("neutral-variant", 80),
                  "surface-dim": tone("neutral", 6), "surface-bright": tone("neutral", 24),
                  "surface-container-lowest": tone("neutral", 4), "surface-container-low": tone("neutral", 10), "surface-container": tone("neutral", 12),
                  "surface-container-high": tone("neutral", 17), "surface-container-highest": tone("neutral", 22),
                  "outline": tone("neutral-variant", 60), "outline-variant": tone("neutral-variant", 30),
                  "inverse-surface": tone("neutral", 90), "inverse-on-surface": tone("neutral", 20), "inverse-primary": tone("primary", 40),
                  "scrim": "#000000", "shadow": "#000000"})
    return r
LIGHT, DARK = roles(False), roles(True)
if __name__ == "__main__":
    for k in ("primary", "secondary", "tertiary"): print(k, "tone", accent_tone(k), tone(k, accent_tone(k)), "container", tone(k, 90))
    print({k: v for k, v in LIGHT.items() if k in ("surface", "surface-container", "on-surface", "outline-variant", "sun")})
    for n in ("primary","secondary","tertiary","sun"): print(n, [ (t,tone(n,t)) for t in (40,50,60,70,80,90)])
