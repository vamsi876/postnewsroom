import sys, os, base64, io, json; sys.path.insert(0, os.path.dirname(__file__))
from scenes import *
import palette as pal
from palette import ratio
from contrast import grade
import cairosvg
from PIL import Image
from pypdf import PdfWriter, PdfReader
ROOT = "/workspace/postnewsroom-brand"; G = f"{ROOT}/brand-guide"; os.makedirs(f"{G}/pages", exist_ok=True)
W, H = 1600, 1000
INK, SURF, SIG, IND, TEAL, SUN = C["ink"], C["paper"], C["signal"], C["press"], "#12B3A0", C["amber"]
def T(t, x, y, s, f="geist", w=500, fill=INK, tr=0, anchor="start"): return text_path(t, x, y, s, f, w, fill, tr, anchor)
def PP(t, x, y, n, s=20, lh=29, fill=C["ink3"], w=400): return para(wrap(t, n), x, y, s, lh, key="geist", wght=w, fill=fill)
def hexrgb(h): h = h.lstrip("#"); return f"{int(h[0:2],16)}, {int(h[2:4],16)}, {int(h[4:6],16)}"
LOCK = lambda dark: lockup_h(SIG, "#fff", "#8083FF" if dark else IND, "#FFFFFF" if dark else INK)
def label(t, x, y, fill=None): return T(t.upper(), x, y, 13.5, "mono", 500, fill or C["slate"], 0.12)

def page(n, section, title, body, dark=False):
    bg = INK if dark else SURF; fg = "#fff" if dark else INK
    s = f'<rect width="{W}" height="{H}" fill="{bg}"/>'
    s += label(section, 80, 84, SIG if dark else C["signal_text"])
    s += T(title, 80, 150, 54, "display", 700, fg, -0.02)
    s += f'<g transform="translate(80,{H-62}) scale(.23)">{LOCK(dark)[0]}</g>'
    s += T(f"Brand Guide v1.0  ·  Design system built on Material Design 3  ·  {n:02d}", W-80, H-36, 14, "mono", 400, C["mist"] if dark else C["slate"], 0.04, "end")
    return svg(W, H, s + body, title=f"PostNewsroom Brand Guide – {title}")
pages = []

# ---------------------------------------------------------------- 1 cover
b = f'<rect width="{W}" height="{H}" fill="{SURF}"/>'
inn, lw = LOCK(False)
b += f'<g transform="translate(100,110) scale(.9)">{inn}</g>'
b += T("Your ", 100, 470, 110, "display", 700, INK, -0.03) + T("AI newsroom", 100 + text_width("Your ", "display", 700, 110, -0.03), 470, 110, "display", 700, SIG, -0.03)
b += T("for social media.", 100, 590, 110, "display", 700, INK, -0.03)
b += PP("The open-source, AI-agent-first alternative to Metricool. You're the editor-in-chief; the agents file the stories.", 100, 690, 52, 27, 40, C["ink3"], 400)
b += label("Brand guide · version 1.0 · December 2026", 100, 880, C["signal_text"])
b += f'<rect x="1010" y="110" width="500" height="780" rx="48" fill="{C["paper2"]}"/>' + mchar("scoop", 1060, 270, 400)
for k, x, y in (("quill", 1040, 560), ("slate", 1190, 600), ("echo", 1330, 560)): b += mchar(k, x, y, 150)
for k, x, y in (("ledger", 1040, 140), ("scout", 1330, 140)): b += mchar(k, x, y, 150)
b += mchar("beacon", 1190, 120, 160)
pages.append(svg(W, H, b, title="PostNewsroom Brand Guide – Cover"))

# ---------------------------------------------------------------- 2 logo
b = f'<rect x="80" y="200" width="620" height="620" rx="28" fill="{C["paper2"]}"/>'
sc = 3.6
b += f'<g transform="translate({80+(620-128*sc)/2:.1f},{200+(620-128*sc)/2-8:.1f}) scale({sc})">{mark(SIG, "#fff", IND)}</g>' + label("The mark", 108, 244)
b += PP("A speech bubble (the post) with a dog-eared corner (the front page). The indigo fold is the live signal: the story is out and verified. Simple enough to hold at 16 px.", 80, 860, 70, 19, 27)
cells = [(SURF, False, "Primary · on surface", INK), (INK, True, "On dark", "#fff"), ("#FFFFFF", None, "Mono · black", "#000000"), (IND, None, "Mono · white", "#fff")]
for i, (bg, dark, lab, _) in enumerate(cells):
    x = 760 + (i % 2) * 400; y = 200 + (i // 2) * 200
    b += f'<rect x="{x}" y="{y}" width="380" height="180" rx="24" fill="{bg}" stroke="{C["rule"]}" stroke-width="{2 if bg in (SURF, "#FFFFFF") else 0}"/>'
    inn, w = LOCK(dark) if dark is not None else lockup_h_mono("#000" if bg == "#FFFFFF" else "#fff")
    s2 = 300 / w
    b += f'<g transform="translate({x+40},{y+82-64*s2:.1f}) scale({s2:.3f})">{inn}</g>' + T(lab.upper(), x + 20, y + 160, 12.5, "mono", 500, C["mist"] if bg in (INK, IND) else C["slate"], 0.1)
cx, cy = 760, 610
b += f'<rect x="{cx}" y="{cy}" width="780" height="244" rx="24" fill="{C["paper2"]}"/>' + label("Clear space & minimum size", cx + 28, cy + 40)
f_ = 22
b += f'<rect x="{cx+60-f_}" y="{cy+76-f_}" width="{72+2*f_}" height="{74+2*f_}" fill="none" stroke="{SIG}" stroke-width="1.5" stroke-dasharray="5 4"/>'
b += f'<g transform="translate({cx+60},{cy+76}) scale(.5625)">{mark(SIG, "#fff", IND)}</g>'
b += f'<rect x="{cx+60-f_}" y="{cy+76-f_}" width="{f_}" height="{f_}" fill="{SIG}" opacity=".25"/>' + T("x", cx+60-f_/2, cy+76-f_/2+5, 14, "mono", 600, C["signal_text"], 0, "middle")
b += PP("Keep clear space of x on every side, where x = the height of the indigo fold (⅓ of the icon height). Never place the logo closer to an edge or another element.", cx + 220, cy + 82, 60, 17, 25)
b += PP("Minimum sizes: icon 16 px (favicon glyph below 24 px), horizontal lockup 96 px wide, print icon 6 mm. Don't recolour, rotate, outline, add shadows or put the mark on busy images.", cx + 220, cy + 156, 60, 16, 23)
pages.append(page(2, "Logo", "One simple mark, many sizes", b))

# ---------------------------------------------------------------- 3 colour
brand = [("Signal", "#FF5A28", "Primary. Actions, the logo bubble, Scoop.", "#fff" if False else INK), ("Indigo", "#5A5CF2", "Secondary. Fold, planning, links.", "#fff"), ("Teal", "#12B3A0", "Tertiary. Verified, data, health.", INK), ("Sun", "#FFBA35", "Highlight. Writing, warnings, delight.", INK)]
b = ""
for i, (n, h, d, fg) in enumerate(brand):
    x = 80 + i * 370
    b += f'<rect x="{x}" y="190" width="350" height="190" rx="24" fill="{h}"/>' + T(n, x + 24, 246, 34, "display", 700, fg, -0.01) + T(f"{h}   RGB {hexrgb(h)}", x + 24, 278, 14.5, "mono", 500, fg) + PP(d, x + 24, 330, 34, 16.5, 23, fg, 500)
b += label("Tonal palettes (Material 3 HCT tones)", 80, 416)
for r_, nm in enumerate(("primary", "secondary", "tertiary", "sun")):
    y = 430 + r_ * 54
    b += T(nm, 80, y + 30, 14, "mono", 500, C["slate"])
    for j, t in enumerate((10, 20, 30, 40, 50, 60, 70, 80, 90, 95)):
        hx = pal.tone(nm, t); x = 200 + j * 130
        b += f'<rect x="{x}" y="{y}" width="126" height="46" rx="{10 if j in (0, 9) else 4}" fill="{hx}"/>' + T(f"{t}", x + 10, y + 28, 12.5, "mono", 500, "#fff" if t <= 50 else INK)
b += label("Neutral surfaces — light & dark", 80, 672)
for j, (k) in enumerate(("surface", "surface-container-low", "surface-container", "surface-container-high", "outline-variant", "on-surface-variant", "on-surface")):
    x = 80 + j * 209; hx = pal.LIGHT[k]
    b += f'<rect x="{x}" y="688" width="199" height="62" rx="12" fill="{hx}" stroke="{C["rule"]}" stroke-width="1.5"/>' + T(k, x + 10, 714, 11.5, "mono", 500, INK if ratio(hx, "#000000") > 4 else "#fff") + T(hx, x + 10, 736, 11.5, "mono", 400, INK if ratio(hx, "#000000") > 4 else "#fff")
for j, (k) in enumerate(("surface", "surface-container-low", "surface-container", "surface-container-high", "outline-variant", "on-surface-variant", "on-surface")):
    x = 80 + j * 209; hx = pal.DARK[k]
    b += f'<rect x="{x}" y="758" width="199" height="40" rx="12" fill="{hx}"/>' + T(hx, x + 10, 783, 11.5, "mono", 400, "#fff" if ratio(hx, "#000000") < 8 else INK)
pairs = [("on-primary", "primary"), ("on-secondary", "secondary"), ("on-tertiary", "tertiary"), ("on-sun", "sun"), ("on-surface", "surface"), ("primary", "surface")]
b += label("Accessible role pairs (WCAG 2.2, light theme)", 80, 836)
for i, (a, c_) in enumerate(pairs):
    x = 80 + i * 245; r = ratio(pal.LIGHT[a], pal.LIGHT[c_])
    b += f'<rect x="{x}" y="850" width="232" height="70" rx="14" fill="{pal.LIGHT[c_]}" stroke="{C["rule"]}" stroke-width="1.5"/>' + T("Aa", x + 14, 898, 36, "display", 700, pal.LIGHT[a]) + T(f"{a}", x + 78, 878, 12, "mono", 500, pal.LIGHT[a]) + T(f"{r:.1f}:1  {grade(r)}", x + 78, 900, 13, "mono", 600, pal.LIGHT[a])
pages.append(page(3, "Colour", "Four friendly hues, clean neutrals", b))

# ---------------------------------------------------------------- 4 type
b = ""
specs = [("Outfit", "display", 700, "Brand · headlines", "Verified live", "Display, headline and large titles. Weight 500–700. SIL OFL 1.1.", "github.com/Outfitio/Outfit-Fonts"),
         ("Roboto", "text", 500, "Plain · UI & body", "Approve or edit", "Text, labels and every control. Weights 400/500/700. SIL OFL 1.1 (v3).", "github.com/googlefonts/roboto-3-classic"),
         ("Roboto Mono", "mono", 500, "Code & metrics", "post_8f2a · 14:02", "Code, IDs, timestamps, tickers. SIL OFL 1.1.", "github.com/googlefonts/RobotoMono")]
for i, (n, k, w, role, spec, d, link) in enumerate(specs):
    x = 80 + i * 500
    b += f'<rect x="{x}" y="190" width="470" height="326" rx="28" fill="{C["paper2"]}"/>' + label(role, x + 28, 232)
    b += T("Aa", x + 28, 340, 120, k, w, INK, -0.03 if k == "display" else 0) + T(spec, x + 28, 396, 26, k, w, INK, -0.01 if k == "display" else 0)
    b += T(n, x + 28, 436, 18, "display", 700, INK) + PP(d, x + 28, 458, 50, 14.5, 20, C["ink3"]) + T(link, x + 28, 508, 11.5, "mono", 400, C["signal_text"])
b += label("Type scale — Material 3 roles", 80, 556)
rows = [("Display M · 45/52", 45, "display", 600, -0.01, "Your agents filed 12 stories.", 612), ("Headline M · 28/36", 28, "display", 600, 0, "Approve, edit or undo any draft.", 660), ("Title L · 22/28", 22, "display", 600, 0, "Scheduled for tomorrow at 9:00 AM", 704),
        ("Title M · 16/24 (500)", 16, "text", 500, 0.01, "Posts that need your review", 740), ("Body L · 16/24", 16, "text", 400, 0.01, "Plain, short sentences. One idea per line. Say what will happen.", 774), ("Label L · 14/20 (500)", 14, "text", 500, 0.005, "Schedule post   ·   Save draft   ·   Undo", 810), ("Label S mono · 11/16", 11, "mono", 500, 0.04, "LIVE · VERIFIED 14:02 · 2 OF 2 NETWORKS", 830)]
for lab, sz, k, w, tr, sample, y in rows:
    b += T(lab, 80, y, 13, "mono", 400, C["slate"]) + T(sample, 330, y, sz, k, w, INK, tr)
b += PP("Brand font = Outfit (md.ref.typeface.brand). Plain font = Roboto (md.ref.typeface.plain). Google Sans and other proprietary fonts are never used.", 80, 890, 150, 15, 22, C["ink3"])
pages.append(page(4, "Typography", "Outfit, Roboto & Roboto Mono", b))

# ---------------------------------------------------------------- 5 mascots
b = f'<rect x="80" y="190" width="{W-160}" height="650" rx="36" fill="{C["paper2"]}"/>'
for i, c in enumerate(CAST):
    x = 100 + i * 205; s_ = 190
    b += mchar(c["key"], x, 215, s_)
    b += T(c["name"], x + s_/2, 455, 28, "display", 700, INK, -0.01, "middle")
    for j, ln in enumerate(wrap(c["role"], 22)): b += T(ln, x + s_/2, 484 + j * 20, 14.5, "text", 500, C["signal_text"], 0.02, "middle")
    b += T(c["dept"].upper(), x + s_/2, 532, 10.5, "mono", 500, C["slate"], 0.1, "middle")
    for j, ln in enumerate(wrap(c["line"], 25)): b += T(ln, x + s_/2, 566 + j * 22, 15, "text", 400, C["ink3"], 0, "middle")
b += PP("Rules: flat shapes with one tonal shade, no outlines, big dark eyes with a single glint, a small smile, soft ground shadow. Each hue maps to a department (Signal = editorial & community, Indigo = planning & discovery, Teal = data & health, Sun = writing). Use sparingly: empty states, onboarding, success moments, error pages and launch art. Never in dense data tables, and never as a substitute for the logo.", 100, 730, 150, 16, 24, C["ink3"])
pages.append(page(5, "Mascots", "The newsroom crew", b))

# ---------------------------------------------------------------- 6 system: shape / elevation / motion / grid
b = label("Shape — corner scale", 80, 196)
for i, (n, v) in enumerate((("none", 0), ("extra-small", 4), ("small", 8), ("medium", 12), ("large", 16), ("extra-large", 28), ("full", 40))):
    x = 80 + i * 112
    b += f'<rect x="{x}" y="212" width="96" height="96" rx="{v}" fill="{C["press_l"]}" stroke="{IND}" stroke-width="2"/>' + T(n, x + 48, 332, 11.5, "mono", 500, C["ink3"], 0, "middle") + T("9999" if v == 40 else f"{v}px", x + 48, 350, 11.5, "mono", 400, C["slate"], 0, "middle")
b += label("Elevation — levels 0–5", 880, 196)
for i, (lv, dy, op) in enumerate(((1, 1, .14), (2, 2, .16), (3, 4, .18), (4, 6, .2), (5, 8, .22))):
    x = 880 + i * 120
    b += "".join(f'<rect x="{x+2-k}" y="{228+dy+k*0.6}" width="{92+2*k}" height="{80+2*k}" rx="{16+k}" fill="#000" opacity="{op/ (k+2.2):.3f}"/>' for k in range(0, 5))
    b += f'<rect x="{x}" y="228" width="92" height="80" rx="16" fill="#fff"/>' + T(f"level {lv}", x + 46, 338, 11.5, "mono", 500, C["ink3"], 0, "middle") + T(["1dp", "3dp", "6dp", "8dp", "12dp"][i], x + 46, 354, 11.5, "mono", 400, C["slate"], 0, "middle")
b += label("Motion — easing & duration", 80, 410)
curves = [("emphasized-decelerate", (0.05, 0.7, 0.1, 1), "entering, 300–500ms"), ("emphasized-accelerate", (0.3, 0, 0.8, 0.15), "exiting, 150–250ms"), ("standard", (0.2, 0, 0, 1), "utility, 200ms"), ("standard-accelerate", (0.3, 0, 1, 1), "fade out")]
for i, (n, (x1, y1, x2, y2), use) in enumerate(curves):
    x = 80 + i * 250; s_ = 130
    b += f'<rect x="{x}" y="426" width="{s_+30}" height="{s_+30}" rx="16" fill="{C["paper2"]}"/>'
    b += f'<path d="M{x+15} {426+15+s_}C{x+15+x1*s_:.1f} {426+15+s_-y1*s_:.1f} {x+15+x2*s_:.1f} {426+15+s_-y2*s_:.1f} {x+15+s_} {426+15}" fill="none" stroke="{SIG}" stroke-width="4" stroke-linecap="round"/>'
    b += T(n, x + 2, 616, 12, "mono", 500, INK) + T(f"({x1}, {y1}, {x2}, {y2})", x + 2, 634, 11.5, "mono", 400, C["slate"]) + T(use, x + 2, 652, 12.5, "text", 400, C["ink3"])
b += PP("Durations: short 50–200ms (state changes, toggles) · medium 250–400ms (cards, sheets) · long 450–600ms (page-level). Press = state layer 10%, hover 8%, focus 10%, drag 16%. Live dot pulses 1.8s. Respect prefers-reduced-motion: swap movement for a 100ms fade.", 1050, 440, 46, 15.5, 23, C["ink3"])
b += label("Layout & spacing — 4 dp base unit", 80, 700)
cls = [("Compact", "0–599", "4 cols · 16 margin"), ("Medium", "600–839", "8 cols · 24 margin"), ("Expanded", "840–1199", "12 cols · 24 margin"), ("Large", "1200–1599", "12 cols · 24+ margin, max 1280"), ("Extra-large", "1600+", "12 cols · centred 1280")]
for i, (n, r_, d) in enumerate(cls):
    x = 80 + i * 298
    b += f'<rect x="{x}" y="716" width="280" height="100" rx="16" fill="{C["paper2"]}"/>' + T(n, x + 18, 750, 20, "display", 600, INK) + T(r_ + " dp", x + 18, 774, 13, "mono", 500, C["signal_text"]) + T(d, x + 18, 798, 13.5, "text", 400, C["ink3"])
b += PP("Spacing steps: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64. Touch targets ≥ 48 dp. One primary action per screen. Generous space: ≥ 24 dp between groups, ≥ 16 dp inside cards.", 80, 860, 150, 16, 24, C["ink3"])
pages.append(page(6, "System", "Shape, elevation, motion & grid", b))

# ---------------------------------------------------------------- 7 zero-guide UX
pr = [("1", "One primary action", "Each screen has exactly one filled button. Everything else is tonal, outlined or a text button."),
      ("2", "Plain words", "Labels say what happens: “Schedule post”, “Reconnect LinkedIn”. Newsroom metaphors stay in the brand, not on buttons."),
      ("3", "Smart defaults", "Pre-pick the best time, the connected networks and your brand voice. Users change things only if they want to."),
      ("4", "Empty states that lead", "First run shows the mascot, one sentence and one button for the next step. Never a blank table."),
      ("5", "Preview inline", "Show exactly how the post will look on each network while editing, not on a separate screen."),
      ("6", "Undo, don't confirm", "Act immediately, then show an Undo snackbar for 8 seconds. Dialogs only for irreversible, external actions."),
      ("7", "Command palette", "Cmd/Ctrl-K opens search and actions: “schedule post”, “connect account”. Every screen lists its shortcut."),
      ("8", "One-sentence errors", "Say what happened and offer the fix button. No codes, no blame, mascot optional but friendly.")]
b = ""
for i, (n, t, d) in enumerate(pr):
    x = 80 + (i % 4) * 372; y = 190 + (i // 4) * 200
    b += f'<rect x="{x}" y="{y}" width="352" height="184" rx="24" fill="{C["paper2"]}"/>'
    b += f'<circle cx="{x+38}" cy="{y+40}" r="18" fill="{[SIG, IND, TEAL, SUN][i % 4]}"/>' + T(n, x + 38, y + 47, 20, "display", 700, INK if i % 4 in (0, 2, 3) else "#fff", 0, "middle") + T(t, x + 68, y + 48, 20, "display", 600, INK)
    b += PP(d, x + 24, y + 86, 36, 15.5, 22, C["ink3"])
# mock states
mx, my = 80, 610
b += f'<rect x="{mx}" y="{my}" width="470" height="270" rx="28" fill="{C["paper"]}" stroke="{C["rule"]}" stroke-width="2"/>' + mchar("scoop", mx + 160, my + 8, 150)
b += T("No posts yet", mx + 235, my + 188, 24, "display", 600, INK, 0, "middle") + T("Write your first post and I'll find the best time.", mx + 235, my + 212, 14.5, "text", 400, C["ink3"], 0, "middle")
b += f'<rect x="{mx+145}" y="{my+224}" width="180" height="36" rx="18" fill="{SIG}"/>' + T("Create post", mx + 235, my + 248, 15, "text", 500, INK, 0.1, "middle")
mx2 = 590
b += f'<rect x="{mx2}" y="{my}" width="470" height="270" rx="28" fill="{C["paper"]}" stroke="{C["rule"]}" stroke-width="2"/>' + mchar("beacon", mx2 + 160, my + 8, 150)
b += T("LinkedIn got disconnected.", mx2 + 235, my + 188, 22, "display", 600, INK, 0, "middle") + T("Reconnect so your next post can go out.", mx2 + 235, my + 212, 14.5, "text", 400, C["ink3"], 0, "middle")
b += f'<rect x="{mx2+145}" y="{my+224}" width="180" height="36" rx="18" fill="{IND}"/>' + T("Reconnect LinkedIn", mx2 + 235, my + 248, 15, "text", 500, "#fff", 0.1, "middle")
mx3 = 1100
b += f'<rect x="{mx3}" y="{my}" width="420" height="120" rx="20" fill="{C["paper2"]}"/>' + label("Snackbar · undo", mx3 + 20, my + 30)
b += f'<rect x="{mx3+20}" y="{my+44}" width="380" height="56" rx="8" fill="{INK}"/>' + T("Post scheduled for Fri 9:00 AM", mx3 + 38, my + 78, 15, "text", 400, "#fff") + T("Undo", mx3 + 372, my + 78, 15, "text", 700, "#C0C1FF", 0.1, "end")
b += f'<rect x="{mx3}" y="{my+140}" width="420" height="130" rx="20" fill="{C["paper2"]}"/>' + label("Command palette · Ctrl/Cmd K", mx3 + 20, my + 170)
b += f'<rect x="{mx3+20}" y="{my+184}" width="380" height="64" rx="28" fill="#fff" stroke="{C["rule"]}" stroke-width="1.5"/>' + T("schedule post", mx3 + 44, my + 224, 16, "text", 400, INK) + T("Enter", mx3 + 380, my + 224, 18, "text", 500, C["slate"], 0, "end")
pages.append(page(7, "Zero-guide UX", "So clear it needs no manual", b))

# ---------------------------------------------------------------- 8 voice
pil = [("Plain", "Say what happened or will happen. “Posted to LinkedIn. Verified live at 2:02 PM.”"), ("Honest", "Never say “published” until it is. Lead with failures and give the fix."), ("Friendly", "Warm, short and a little playful. Agents have names; the product has standards."), ("Calm", "No hype, no exclamation marks, no jargon. The newsroom metaphor lives in the brand, not in buttons.")]
b = ""
for i, (t, d) in enumerate(pil):
    x = 80 + i * 372
    b += f'<rect x="{x}" y="190" width="352" height="186" rx="24" fill="{C["paper2"]}"/>' + T(t, x + 24, 246, 30, "display", 700, INK, -0.01) + PP(d, x + 24, 286, 34, 16, 23, C["ink3"])
b += T("DO", 80, 430, 14, "mono", 700, C["live_d"], 0.14) + T("DON'T", 820, 430, 14, "mono", 700, C["danger"], 0.14)
dos = [("Schedule post", "Plain button label that says what happens."), ("“Posted to X and Bluesky. Verified live: both links work.”", "Concrete and checkable."), ("“LinkedIn disconnects in 3 days. Reconnect”", "Warn early and offer the fix."), ("“Quill drafted 3 posts in your voice.” [Review]", "Agents have names; you have the final say.")]
donts = [("Slot content", "Jargon. The label must describe the outcome."), ("“Success! Your post has been published.” (when it isn't)", "The one lie this product exists to kill."), ("“Error 0x4F: OAuth token invalid”", "Codes and blame. Say it in one sentence."), ("“Supercharge socials with next-gen AI synergy!!!”", "Hype and exclamation marks.")]
for i, ((q, w_), (q2, w2)) in enumerate(zip(dos, donts)):
    y = 450 + i * 98
    b += f'<rect x="80" y="{y}" width="715" height="92" rx="16" fill="{pal.tone("tertiary", 95)}"/>' + PP(q, 104, y + 36, 68, 17.5, 25, INK, 500) + T(w_, 104, y + 74, 14, "text", 400, C["live_d"])
    b += f'<rect x="820" y="{y}" width="700" height="92" rx="16" fill="{pal.LIGHT["error-container"]}"/>' + PP(q2, 844, y + 36, 68, 17.5, 25, INK, 500) + T(w2, 844, y + 74, 14, "text", 400, C["danger"])
b += PP("Tagline: “Your AI newsroom for social media.”   Short: “You edit. Agents file.”   Boilerplate: PostNewsroom is the open-source, AI-agent-first social media manager. A team of AI agents plans, writes, publishes, replies and reports; you approve. Self-host it for free, nothing paywalled.", 80, 872, 160, 15.5, 23, C["ink3"])
pages.append(page(8, "Voice", "Plain, honest, friendly", b))

# ---------------------------------------------------------------- 9 launch kit
def datauri(path, w):
    im = Image.open(path).convert("RGB"); im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, "PNG"); return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode(), im.size
b = ""
items = [("GitHub social preview 1280×640", "github-social-preview-1280x640.png", 80, 190), ("Open Graph 1200×630", "og-image-1200x630.png", 820, 190), ("X header 1500×500", "x-header-1500x500.png", 80, 600), ("README hero 1600×520", "readme-hero-light.png", 820, 600)]
for lab, f_, x, y in items:
    uri, (iw, ih) = datauri(f"{ROOT}/social/{f_}", 700)
    b += f'<image href="{uri}" x="{x}" y="{y}" width="{iw}" height="{ih}"/><rect x="{x}" y="{y}" width="{iw}" height="{ih}" fill="none" stroke="{C["rule"]}" stroke-width="2"/>' + label(lab, x, y + ih + 26)
pages.append(page(9, "Launch kit", "Social & README assets", b))

# ---------------------------------------------------------------- 10 credits
b = f'<rect x="80" y="190" width="1440" height="130" rx="28" fill="{C["press_l"]}"/>' + T("Design system built on Material Design 3", 120, 262, 40, "display", 700, C["press_d"], -0.01)
b += T("PostNewsroom follows Material 3 conventions (colour roles, tonal palettes, shape, elevation, motion, type scale). The logo, palette, mascots and wordmark are original.", 120, 298, 17, "text", 400, C["ink3"])
lic = [("Material Web", "Components & token names (--md-sys-*)", "Apache-2.0", "github.com/material-components/material-web"), ("Material Symbols", "Icons (Rounded, weight 400, optical size 24)", "Apache-2.0", "github.com/google/material-design-icons"),
       ("Outfit", "Brand typeface", "SIL OFL 1.1", "github.com/Outfitio/Outfit-Fonts"), ("Roboto", "Plain typeface", "SIL OFL 1.1 (v3)", "github.com/googlefonts/roboto-3-classic"),
       ("Roboto Mono", "Code typeface", "SIL OFL 1.1", "github.com/googlefonts/RobotoMono"), ("Material Color Utilities", "Tonal-palette maths (build time only)", "Apache-2.0", "github.com/material-foundation/material-color-utilities")]
for i, (n, u, l, link) in enumerate(lic):
    x = 80 + (i % 3) * 485; y = 350 + (i // 3) * 180
    b += f'<rect x="{x}" y="{y}" width="470" height="164" rx="24" fill="{C["paper2"]}"/>' + T(n, x + 24, y + 48, 26, "display", 700, INK) + T(u, x + 24, y + 78, 15, "text", 400, C["ink3"]) + T(l, x + 24, y + 112, 15, "mono", 600, C["live_d"]) + T(link, x + 24, y + 140, 11.5, "mono", 400, C["slate"])
b += label("Never used", 80, 740) + PP("Google's logo, its four-colour sequence or arrangement, “G” shapes, Google Sans or any proprietary font, and anything implying Google endorsement. Material is an open design system; PostNewsroom is not affiliated with or endorsed by Google.", 80, 770, 150, 16.5, 25, C["ink3"])
b += PP("Trademark note: before registering the name or mark, run a full trademark search. The mark is a generic bubble-and-page concept; ownership comes from the specific execution, so keep the fold, bars and dot together.", 80, 860, 150, 14.5, 21, C["slate"])
pages.append(page(10, "Credits", "Licences & attribution", b))

# ---------------- write + render
paths = []
for f in os.listdir(f"{G}/pages"): os.remove(f"{G}/pages/{f}")
for i, p in enumerate(pages, 1):
    open(f"{G}/pages/page-{i:02d}.svg", "w").write(p); cairosvg.svg2png(bytestring=p.encode(), write_to=f"{G}/pages/page-{i:02d}.png", output_width=W)
    cairosvg.svg2pdf(bytestring=p.encode(), write_to=f"{G}/pages/_p{i}.pdf"); paths.append(f"{G}/pages/_p{i}.pdf")
w = PdfWriter()
for p in paths: w.append(PdfReader(p))
w.add_metadata({"/Title": "PostNewsroom Brand Guide v1.0", "/Author": "Vamsi Krishna"}); w.write(f"{G}/brand-guide.pdf")
for p in paths: os.remove(p)
sheet = Image.new("RGB", (W*2, H*2), SURF)
for i, n in enumerate((2, 3, 5, 7)): sheet.paste(Image.open(f"{G}/pages/page-{n:02d}.png").convert("RGB"), ((i % 2) * W, (i // 2) * H))
sheet.save(f"{G}/brand-sheet.png"); sheet.resize((W, H), Image.LANCZOS).save(f"{G}/brand-sheet-preview.png")
print("guide ok")
