"""Generates design-tokens.json, tokens.css, tailwind-preset.cjs, postnewsroom-theme.css (Tailwind v4) following Material Design 3 token naming."""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
import palette as pal
from palette import LIGHT, DARK, ratio, tone, TONES
R = "/workspace/postnewsroom-brand/tokens"; os.makedirs(R, exist_ok=True)
TABLE = pal.tonal_table()
BRAND = {"signal": "#FF5A28", "indigo": "#5A5CF2", "teal": "#12B3A0", "sun": "#FFBA35", "ink": "#1B1B1F", "surface": "#FBF8FD"}
AGENTS = {"scoop": ("#FF5A28", "Editor · coordinator"), "slate": ("#5A5CF2", "Content planner"), "quill": ("#FFBA35", "Writer"),
          "echo": ("#FFB5A0", "Inbox & community"), "ledger": ("#12B3A0", "Insights"), "scout": ("#A0A3FF", "Trend scout"), "beacon": ("#008677", "Connection health")}
TYPE = {  # M3 baseline scale (values verified against material-web tokens v0_192)
 "display-large": (57, 64, -0.25, 500, "brand"), "display-medium": (45, 52, 0, 500, "brand"), "display-small": (36, 44, 0, 500, "brand"),
 "headline-large": (32, 40, 0, 500, "brand"), "headline-medium": (28, 36, 0, 500, "brand"), "headline-small": (24, 32, 0, 500, "brand"),
 "title-large": (22, 28, 0, 500, "brand"), "title-medium": (16, 24, 0.15, 500, "plain"), "title-small": (14, 20, 0.1, 500, "plain"),
 "body-large": (16, 24, 0.5, 400, "plain"), "body-medium": (14, 20, 0.25, 400, "plain"), "body-small": (12, 16, 0.4, 400, "plain"),
 "label-large": (14, 20, 0.1, 500, "plain"), "label-medium": (12, 16, 0.5, 500, "plain"), "label-small": (11, 16, 0.5, 500, "plain"),
}
SHAPE = {"none": 0, "extra-small": 4, "small": 8, "medium": 12, "large": 16, "extra-large": 28, "full": 9999}
ELEV = {0: "none",
 1: "0 1px 2px 0 rgba(0,0,0,.30), 0 1px 3px 1px rgba(0,0,0,.15)",
 2: "0 1px 2px 0 rgba(0,0,0,.30), 0 2px 6px 2px rgba(0,0,0,.15)",
 3: "0 1px 3px 0 rgba(0,0,0,.30), 0 4px 8px 3px rgba(0,0,0,.15)",
 4: "0 2px 3px 0 rgba(0,0,0,.30), 0 6px 10px 4px rgba(0,0,0,.15)",
 5: "0 4px 4px 0 rgba(0,0,0,.30), 0 8px 12px 6px rgba(0,0,0,.15)"}
EASING = {"emphasized": "cubic-bezier(0.2, 0, 0, 1)", "emphasized-decelerate": "cubic-bezier(0.05, 0.7, 0.1, 1)", "emphasized-accelerate": "cubic-bezier(0.3, 0, 0.8, 0.15)",
          "standard": "cubic-bezier(0.2, 0, 0, 1)", "standard-decelerate": "cubic-bezier(0, 0, 0, 1)", "standard-accelerate": "cubic-bezier(0.3, 0, 1, 1)", "linear": "linear"}
DUR = {"short1": 50, "short2": 100, "short3": 150, "short4": 200, "medium1": 250, "medium2": 300, "medium3": 350, "medium4": 400,
       "long1": 450, "long2": 500, "long3": 550, "long4": 600, "extra-long1": 700, "extra-long2": 800, "extra-long3": 900, "extra-long4": 1000}
STATE = {"hover": 0.08, "focus": 0.10, "pressed": 0.10, "dragged": 0.16, "disabled-content": 0.38, "disabled-container": 0.12}
WINDOW = {"compact": "0px", "medium": "600px", "expanded": "840px", "large": "1200px", "extra-large": "1600px"}
FONTS = {"brand": "Outfit, Roboto, system-ui, sans-serif", "plain": "Roboto, system-ui, -apple-system, 'Segoe UI', sans-serif", "mono": "'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace"}
col = lambda v: {"$value": v, "$type": "color"}

# ---------------- JSON
J = {"$description": "PostNewsroom design tokens, Material Design 3 token structure (md.ref / md.sys). Design system built on Material Design 3.",
 "md": {"ref": {"palette": {k: {t: col(v) for t, v in d.items()} for k, d in TABLE.items()},
                "typeface": {"brand": {"$value": FONTS["brand"], "$type": "fontFamily"}, "plain": {"$value": FONTS["plain"], "$type": "fontFamily"}, "mono": {"$value": FONTS["mono"], "$type": "fontFamily"}}},
        "sys": {"color": {"light": {k: col(v) for k, v in LIGHT.items()}, "dark": {k: col(v) for k, v in DARK.items()}},
                "typescale": {k: {"size": {"$value": f"{v[0]/16:g}rem", "$type": "dimension"}, "line-height": {"$value": f"{v[1]/16:g}rem", "$type": "dimension"},
                                  "tracking": {"$value": f"{v[2]/16:g}rem", "$type": "dimension"}, "weight": {"$value": v[3], "$type": "fontWeight"},
                                  "font": {"$value": "{md.ref.typeface.%s}" % v[4], "$type": "fontFamily"}} for k, v in TYPE.items()},
                "shape": {"corner": {k: {"$value": f"{v}px", "$type": "dimension"} for k, v in SHAPE.items()}},
                "elevation": {f"level{k}": {"$value": v, "$type": "shadow"} for k, v in ELEV.items()},
                "motion": {"easing": {k: {"$value": v, "$type": "cubicBezier"} for k, v in EASING.items()}, "duration": {k: {"$value": f"{v}ms", "$type": "duration"} for k, v in DUR.items()}},
                "state": {k: {"$value": v, "$type": "number"} for k, v in STATE.items()}}},
 "pn": {"brand": {k: col(v) for k, v in BRAND.items()}, "agent": {k: {"color": col(v[0]), "role": {"$value": v[1], "$type": "string"}} for k, v in AGENTS.items()},
        "space": {str(k): {"$value": f"{k*4}px", "$type": "dimension"} for k in (0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24)},
        "layout": {"base-unit": {"$value": "4px", "$type": "dimension"}, "touch-target": {"$value": "48px", "$type": "dimension"}, "window-class": {k: {"$value": v, "$type": "dimension"} for k, v in WINDOW.items()},
                   "margin": {"compact": {"$value": "16px", "$type": "dimension"}, "medium": {"$value": "24px", "$type": "dimension"}, "expanded": {"$value": "24px", "$type": "dimension"}}}}}
json.dump(J, open(f"{R}/design-tokens.json", "w"), indent=2)

# ---------------- CSS
def dec(m, indent="  "): return "\n".join(f"{indent}--md-sys-color-{k}: {v};" for k, v in m.items())
L = ["/* PostNewsroom tokens — Design system built on Material Design 3. Generated by tools/build_tokens.py.",
     "   Names follow Material Web: --md-ref-*, --md-sys-color-*, --md-sys-typescale-*, --md-sys-shape-corner-*, so @material/web components work unthemed-> themed by importing this file.",
     "   Dark: automatic via prefers-color-scheme, or force with <html data-theme=\"dark\"> / class=\"dark\" (and \"light\"). */", ":root {"]
for n, d in TABLE.items():
    for t, v in d.items(): L.append(f"  --md-ref-palette-{n}{t}: {v};")
L += [f"  --md-ref-typeface-brand: {FONTS['brand']};", f"  --md-ref-typeface-plain: {FONTS['plain']};", f"  --md-ref-typeface-mono: {FONTS['mono']};",
      "  --md-ref-typeface-weight-regular: 400;", "  --md-ref-typeface-weight-medium: 500;", "  --md-ref-typeface-weight-bold: 700;"]
for k, v in TYPE.items():
    L += [f"  --md-sys-typescale-{k}-font: var(--md-ref-typeface-{v[4]});", f"  --md-sys-typescale-{k}-size: {v[0]/16:g}rem;", f"  --md-sys-typescale-{k}-line-height: {v[1]/16:g}rem;",
          f"  --md-sys-typescale-{k}-weight: {v[3]};", f"  --md-sys-typescale-{k}-tracking: {v[2]/16:g}rem;"]
for k, v in SHAPE.items(): L.append(f"  --md-sys-shape-corner-{k}: {v}px;")
for k, v in ELEV.items(): L.append(f"  --md-sys-elevation-level{k}: {v};")
for k, v in EASING.items(): L.append(f"  --md-sys-motion-easing-{k}: {v};")
for k, v in DUR.items(): L.append(f"  --md-sys-motion-duration-{k}: {v}ms;")
for k, v in STATE.items(): L.append(f"  --md-sys-state-{k}-opacity: {v};")
for k, v in BRAND.items(): L.append(f"  --pn-brand-{k}: {v};")
for k, v in AGENTS.items(): L.append(f"  --pn-agent-{k}: {v[0]};")
L.append("  --pn-space-unit: 4px;")
L.append(dec(LIGHT)); L.append("  color-scheme: light;\n}")
L.append("@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light']):not(.light) {\n" + dec(DARK, "    ") + "\n    color-scheme: dark;\n  }\n}")
L.append(":root[data-theme='dark'], :root.dark {\n" + dec(DARK) + "\n  color-scheme: dark;\n}")
L.append("""
/* ---- Base & type roles ---- */
html { background: var(--md-sys-color-background); color: var(--md-sys-color-on-background); font-family: var(--md-ref-typeface-plain); -webkit-font-smoothing: antialiased; }
:focus-visible { outline: 3px solid var(--md-sys-color-secondary); outline-offset: 2px; border-radius: var(--md-sys-shape-corner-extra-small); }
""" + "\n".join(f".md-{k} {{ font-family: var(--md-sys-typescale-{k}-font); font-size: var(--md-sys-typescale-{k}-size); line-height: var(--md-sys-typescale-{k}-line-height); font-weight: var(--md-sys-typescale-{k}-weight); letter-spacing: var(--md-sys-typescale-{k}-tracking); }}" for k in TYPE) + """

/* ---- Minimal reference components (use @material/web in the app; these are for docs/marketing) ---- */
.pn-btn { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 24px; border: 0; border-radius: var(--md-sys-shape-corner-full); background: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary); font: var(--md-sys-typescale-label-large-weight) var(--md-sys-typescale-label-large-size)/var(--md-sys-typescale-label-large-line-height) var(--md-ref-typeface-plain); letter-spacing: var(--md-sys-typescale-label-large-tracking); cursor: pointer; position: relative; overflow: hidden; transition: box-shadow var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard); }
.pn-btn::after { content: ''; position: absolute; inset: 0; background: currentColor; opacity: 0; transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard); }
.pn-btn:hover::after { opacity: var(--md-sys-state-hover-opacity); } .pn-btn:focus-visible::after { opacity: var(--md-sys-state-focus-opacity); } .pn-btn:active::after { opacity: var(--md-sys-state-pressed-opacity); }
.pn-btn--tonal { background: var(--md-sys-color-secondary-container); color: var(--md-sys-color-on-secondary-container); }
.pn-btn--outlined { background: transparent; color: var(--md-sys-color-primary); box-shadow: inset 0 0 0 1px var(--md-sys-color-outline); }
.pn-card { background: var(--md-sys-color-surface-container-low); color: var(--md-sys-color-on-surface); border-radius: var(--md-sys-shape-corner-medium); padding: 16px; box-shadow: var(--md-sys-elevation-level1); }
.pn-card--outlined { background: var(--md-sys-color-surface); box-shadow: none; border: 1px solid var(--md-sys-color-outline-variant); }
.pn-live-dot { width: 8px; height: 8px; border-radius: 9999px; background: var(--md-sys-color-tertiary); display: inline-block; animation: pn-live 1800ms var(--md-sys-motion-easing-standard) infinite; }
@keyframes pn-live { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--md-sys-color-tertiary) 50%, transparent); } 70%, 100% { box-shadow: 0 0 0 8px transparent; } }
@media (prefers-reduced-motion: reduce) { .pn-btn, .pn-btn::after { transition: none; } .pn-live-dot { animation: none; } }
""")
open(f"{R}/tokens.css", "w").write("\n".join(L))

# ---------------- Tailwind preset (v3, also v4 via @config)
roles = list(LIGHT.keys())
tw = {"colors": {"md": {k: f"var(--md-sys-color-{k})" for k in roles}, "brand": BRAND, "agent": {k: v[0] for k, v in AGENTS.items()},
                 "palette": {n: {t: v for t, v in d.items()} for n, d in TABLE.items()}},
      "fontFamily": {"brand": [x.strip().strip("'") for x in FONTS["brand"].split(",")], "plain": [x.strip().strip("'") for x in FONTS["plain"].split(",")], "mono": ["Roboto Mono", "ui-monospace", "monospace"]},
      "fontSize": {k: [f"{v[0]/16:g}rem", {"lineHeight": f"{v[1]/16:g}rem", "letterSpacing": f"{v[2]/16:g}rem", "fontWeight": str(v[3])}] for k, v in TYPE.items()},
      "borderRadius": {k: f"{v}px" for k, v in SHAPE.items()}, "boxShadow": {f"level{k}": v for k, v in ELEV.items()},
      "transitionTimingFunction": {k: v for k, v in EASING.items()}, "transitionDuration": {k: f"{v}ms" for k, v in DUR.items()},
      "screens": {"medium": "600px", "expanded": "840px", "large": "1200px", "xl": "1600px"}}
open(f"{R}/tailwind-preset.cjs", "w").write("""/** PostNewsroom Tailwind preset — Design system built on Material Design 3.
 *  tailwind.config.js: module.exports = { presets: [require('./tailwind-preset.cjs')], content: [...] }
 *  Import tokens.css once. Then: <div class="bg-md-surface-container text-md-on-surface rounded-medium shadow-level1 font-plain text-body-large">
 *  Colours resolve through --md-sys-color-* so light/dark switch automatically. */
const tokens = %s;
module.exports = {
  darkMode: ['variant', ['&:where([data-theme=dark], .dark, [data-theme=dark] *, .dark *)']],
  theme: { extend: tokens },
};
""" % json.dumps(tw, indent=2))
t4 = ["/* Tailwind v4:  @import 'tailwindcss'; @import './tokens.css'; @import './postnewsroom-theme.css'; */", "@theme {"]
t4 += [f"  --font-brand: {FONTS['brand']};", f"  --font-plain: {FONTS['plain']};", f"  --font-mono: {FONTS['mono']};"]
t4 += [f"  --color-md-{k}: var(--md-sys-color-{k});" for k in roles]
t4 += [f"  --color-brand-{k}: {v};" for k, v in BRAND.items()] + [f"  --color-agent-{k}: {v[0]};" for k, v in AGENTS.items()]
t4 += [f"  --radius-{k}: {v}px;" for k, v in SHAPE.items()] + [f"  --shadow-level{k}: {v};" for k, v in ELEV.items()]
t4 += [f"  --ease-{k}: {v};" for k, v in EASING.items()]
t4 += [f"  --text-{k}: {v[0]/16:g}rem;\n  --text-{k}--line-height: {v[1]/16:g}rem;\n  --text-{k}--letter-spacing: {v[2]/16:g}rem;\n  --text-{k}--font-weight: {v[3]};" for k, v in TYPE.items()]
t4.append("}")
open(f"{R}/postnewsroom-theme.css", "w").write("\n".join(t4))

# ---------------- contrast report for the guide
pairs = [("on-primary", "primary"), ("on-primary-container", "primary-container"), ("on-secondary", "secondary"), ("on-secondary-container", "secondary-container"),
         ("on-tertiary", "tertiary"), ("on-tertiary-container", "tertiary-container"), ("on-sun", "sun"), ("on-surface", "surface"), ("on-surface-variant", "surface"), ("primary", "surface"), ("on-error", "error")]
rep = {m: {f"{a} on {b}": round(ratio(d[a], d[b]), 2) for a, b in pairs} for m, d in (("light", LIGHT), ("dark", DARK))}
json.dump(rep, open(f"{R}/contrast-report.json", "w"), indent=2)
bad = [(m, k, v) for m, d in rep.items() for k, v in d.items() if v < 4.5]
print("below 4.5:", bad); print("tokens ok")
