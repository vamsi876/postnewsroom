"""PostNewsroom mascot family v2 — hand-built SVG, 256x256 canvas, ground line y=232.
Style: flat Material-illustration look. No outlines. Two-tone shading (lit body + tonal shade), soft highlight, dark simple eyes with one glint,
small smile, soft ground shadow. Each department owns one brand hue: Signal=editorial/community, Indigo=planning/discovery, Teal=data/health, Sun=writing."""
from brandlib import C, BODY, FLAP
INK = C["ink"]
SIG, SIG_D = C["signal"], C["signal_d"]
IND, IND_D, IND_L = C["press"], C["press_d"], "#A0A3FF"
TEAL, TEAL_D, TEAL_L = "#12B3A0", "#008677", "#54DBC7"
SUN, SUN_D = C["amber"], "#E19F00"
PEACH, PEACH_D = "#FFB5A0", "#FF8B6A"

def shaded(uid, d, base, shade, bbox, hl=True):
    bx, by, bw, bh = bbox
    s = (f'<clipPath id="{uid}"><path d="{d}"/></clipPath><path d="{d}" fill="{shade}"/>'
         f'<g clip-path="url(#{uid})"><ellipse cx="{bx+bw*0.42:.1f}" cy="{by+bh*0.40:.1f}" rx="{bw*0.68:.1f}" ry="{bh*0.68:.1f}" fill="{base}"/>')
    if hl: s += f'<ellipse cx="{bx+bw*0.22:.1f}" cy="{by+bh*0.17:.1f}" rx="{bw*0.07:.1f}" ry="{bh*0.04:.1f}" fill="#fff" opacity=".45" transform="rotate(-30 {bx+bw*0.22:.1f} {by+bh*0.17:.1f})"/>'
    return s + '</g>'

def rrect_d(x, y, w, h, r):
    return f"M{x+r} {y}H{x+w-r}Q{x+w} {y} {x+w} {y+r}V{y+h-r}Q{x+w} {y+h} {x+w-r} {y+h}H{x+r}Q{x} {y+h} {x} {y+h-r}V{y+r}Q{x} {y} {x+r} {y}Z"

def eye(cx, cy, r=10.5, look=(1.5, -1.5)):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{INK}"/>'
            f'<circle cx="{cx+look[0]+r*0.3:.1f}" cy="{cy+look[1]-r*0.32:.1f}" r="{r*0.36:.1f}" fill="#fff"/>')
def smile(cx, cy, w=24, depth=9, color=INK, sw=5):
    return f'<path d="M{cx-w/2} {cy}Q{cx} {cy+depth*1.7} {cx+w/2} {cy}" fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round"/>'
def cheeks(x1, x2, y, c="#FFB5A0", op=.55, rx=9, ry=5.5):
    return f'<ellipse cx="{x1}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}" opacity="{op}"/><ellipse cx="{x2}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}" opacity="{op}"/>'
def shadow(cx=128, w=74): return f'<ellipse cx="{cx}" cy="234" rx="{w}" ry="8.5" fill="{INK}" opacity="0.09"/>'
def foot(cx, cy, fill): return f'<ellipse cx="{cx}" cy="{cy}" rx="15" ry="8.5" fill="{fill}"/>'

# ---------------------------------------------------------------- Scoop (hero)
def scoop():
    s = 1.52; tx, ty = 128 - 64 * s, 26
    pencil = (f'<g transform="rotate(-24 40 14)"><rect x="34" y="-14" width="12" height="40" rx="3.5" fill="{SUN}"/><rect x="40" y="-14" width="6" height="40" rx="3" fill="{SUN_D}" opacity=".6"/>'
              f'<path d="M34 26H46L40 38Z" fill="#FFE2B8"/><path d="M37.6 33H42.4L40 38Z" fill="{INK}"/><rect x="34" y="-14" width="12" height="9" rx="3.5" fill="{PEACH}"/></g>')
    return (shadow(128, 70) +
        f'<g transform="translate({tx} {ty}) scale({s})">'
                f'<path d="M10 72Q1 77 3 87" fill="none" stroke="{SIG_D}" stroke-width="6" stroke-linecap="round"/>'
        f'<path d="M118 66Q131 62 133 49" fill="none" stroke="{SIG_D}" stroke-width="6" stroke-linecap="round"/>'
        + shaded("sc", BODY, SIG, SIG_D, (8, 8, 112, 116)) +
        f'<path d="{FLAP}" fill="{IND}" stroke="{IND}" stroke-width="2" stroke-linejoin="round"/><path d="M80 48L120 48L100 28Z" fill="{IND_D}" opacity=".0"/>'
        + pencil +
        f'<g transform="translate(133 42)"><circle r="12.5" fill="{TEAL}"/><path d="M-5.5 0L-1.5 4.2L6 -4.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></g>'
        f'<circle cx="43" cy="62" r="8" fill="{INK}"/><circle cx="46" cy="59" r="2.8" fill="#fff"/>'
        f'<circle cx="77" cy="62" r="8" fill="{INK}"/><circle cx="80" cy="59" r="2.8" fill="#fff"/>'
        f'<ellipse cx="30" cy="76" rx="6.5" ry="4.2" fill="#FFD9CC" opacity=".6"/><ellipse cx="90" cy="76" rx="6.5" ry="4.2" fill="#FFD9CC" opacity=".6"/>'
        f'<path d="M51 74Q60 86 69 74" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/></g>')

# ---------------------------------------------------------------- Slate (planner, indigo)
def slate():
    body = rrect_d(46, 58, 164, 160, 32)
    return (shadow() + foot(98, 226, IND_D) + foot(158, 226, IND_D) +
        shaded("sl", body, IND, IND_D, (46, 58, 164, 160)) +
        f'<clipPath id="slh"><path d="{body}"/></clipPath><g clip-path="url(#slh)"><rect x="40" y="52" width="176" height="52" fill="{IND_D}"/></g>'
        f'<rect x="84" y="38" width="16" height="38" rx="8" fill="#fff"/><rect x="156" y="38" width="16" height="38" rx="8" fill="#fff"/>'
        + eye(96, 138, 11) + eye(160, 138, 11) + smile(128, 160, 28, 9) + cheeks(72, 184, 164, "#C0C1FF", .6) +
        f'<g><rect x="72" y="190" width="20" height="13" rx="4" fill="#fff" opacity=".92"/><rect x="104" y="190" width="20" height="13" rx="4" fill="#fff" opacity=".92"/>'
        f'<rect x="136" y="190" width="20" height="13" rx="4" fill="{SUN}"/><rect x="168" y="190" width="20" height="13" rx="4" fill="#fff" opacity=".4"/></g>')

# ---------------------------------------------------------------- Quill (writer, sun)
def quill():
    body = "M128 56C128 56 52 128 52 170A76 62 0 0 0 204 170C204 128 128 56 128 56Z"
    feather = (f'<g transform="translate(6 34) rotate(24 128 66)"><path d="M128 70C98 46 108 4 150 -10C166 26 154 54 128 70Z" fill="#fff"/>'
               f'<path d="M128 72L148 -2" fill="none" stroke="{IND}" stroke-width="4.5" stroke-linecap="round"/>'
               f'<path d="M135 52L118 42M141 36L124 26M146 20L132 12" fill="none" stroke="{IND}" stroke-width="3.2" stroke-linecap="round"/></g>')
    return (shadow(128, 62) + foot(104, 226, SUN_D) + foot(152, 226, SUN_D) +
        shaded("qu", body, SUN, SUN_D, (52, 56, 152, 170)) + feather +
        eye(104, 152, 11) + eye(152, 152, 11) + smile(128, 172, 28, 10) + cheeks(88, 168, 176, "#FF8B6A", .5))

# ---------------------------------------------------------------- Echo (inbox, peach/signal tonal)
def echo():
    body = rrect_d(44, 74, 168, 142, 28)
    heart = f'<path d="M0 8C-14 -4 -12 -16 -3 -16C2 -16 0 -10 0 -10C0 -10 -2 -16 3 -16C12 -16 14 -4 0 8Z" fill="{SIG}"/>'
    return (shadow() + foot(98, 226, PEACH_D) + foot(158, 226, PEACH_D) +
        shaded("ec", body, PEACH, PEACH_D, (44, 74, 168, 142)) +
        f'<clipPath id="ech"><path d="{body}"/></clipPath><g clip-path="url(#ech)"><path d="M44 74H212V92Q128 176 44 92Z" fill="#FFDBD1"/>'
        f'<path d="M44 92Q128 176 212 92" fill="none" stroke="{PEACH_D}" stroke-width="3" opacity=".7"/></g>'
        + eye(100, 178, 11) + eye(156, 178, 11) + smile(128, 194, 20, 7) + cheeks(78, 178, 194, "#FF8B6A", .45) +
        f'<g transform="translate(210 54) rotate(14)">{heart}</g><g transform="translate(46 62) rotate(-14) scale(.7)">{heart}</g>')

# ---------------------------------------------------------------- Ledger (insights, teal)
def ledger():
    body = rrect_d(60, 100, 136, 120, 34)
    return (shadow(128, 66) + foot(106, 226, TEAL_D) + foot(150, 226, TEAL_D) +
        f'<rect x="72" y="76" width="30" height="46" rx="10" fill="{TEAL_L}"/><rect x="113" y="48" width="30" height="74" rx="10" fill="{TEAL_L}"/><rect x="154" y="64" width="30" height="58" rx="10" fill="{TEAL_L}"/>'
        + shaded("le", body, TEAL, TEAL_D, (60, 100, 136, 120)) +
        f'<circle cx="105" cy="150" r="20" fill="#fff"/><circle cx="151" cy="150" r="20" fill="#fff"/>'
        f'<circle cx="105" cy="150" r="20" fill="none" stroke="{INK}" stroke-width="4.5"/><circle cx="151" cy="150" r="20" fill="none" stroke="{INK}" stroke-width="4.5"/><path d="M125 150H131" stroke="{INK}" stroke-width="4.5"/>'
        f'<circle cx="108" cy="152" r="9" fill="{INK}"/><circle cx="154" cy="152" r="9" fill="{INK}"/><circle cx="111" cy="148.5" r="3" fill="#fff"/><circle cx="157" cy="148.5" r="3" fill="#fff"/>'
        + smile(128, 192, 24, 8, "#fff", 5))

# ---------------------------------------------------------------- Scout (trend scout, indigo light)
def scout():
    return (shadow(128, 70) + foot(100, 226, IND) + foot(156, 226, IND) +
        f'<path d="M128 76V46" stroke="{IND_D}" stroke-width="6" stroke-linecap="round"/><circle cx="128" cy="38" r="11" fill="{SUN}"/>'
        f'<path d="M104 22Q90 38 104 54M152 22Q166 38 152 54" fill="none" stroke="{IND_D}" stroke-width="5" stroke-linecap="round"/>'
        + shaded("sk", "M128 72A78 78 0 1 0 128 228A78 78 0 1 0 128 72Z", IND_L, IND, (50, 72, 156, 156)) +
        f'<rect x="112" y="136" width="32" height="20" rx="6" fill="{INK}"/>'
        f'<circle cx="94" cy="148" r="27" fill="#fff"/><circle cx="162" cy="148" r="27" fill="#fff"/>'
        f'<circle cx="98" cy="150" r="14" fill="{INK}"/><circle cx="166" cy="150" r="14" fill="{INK}"/><circle cx="103" cy="144" r="4.6" fill="#fff"/><circle cx="171" cy="144" r="4.6" fill="#fff"/>'
        + smile(128, 198, 26, 9, INK, 5) + cheeks(70, 186, 190, "#fff", .45, 8, 5))

# ---------------------------------------------------------------- Beacon (connection health, teal)
def beacon():
    tower = "M98 104H158L180 220H76Z"
    beam = f'<path d="M96 66L12 30V92Z" fill="{SUN}" opacity=".35"/><path d="M160 66L244 30V92Z" fill="{SUN}" opacity=".35"/>'
    return (shadow(128, 66) + beam +
        shaded("bc", tower, TEAL, TEAL_D, (76, 104, 104, 116), hl=False) +
        f'<clipPath id="bct"><path d="{tower}"/></clipPath><g clip-path="url(#bct)"><rect x="70" y="146" width="116" height="34" fill="#fff"/></g>'
        f'<rect x="92" y="62" width="72" height="44" rx="14" fill="{SUN}"/><rect x="108" y="72" width="40" height="22" rx="9" fill="#fff" opacity=".85"/>'
        f'<path d="M88 64L128 28L168 64Z" fill="{SIG}" stroke="{SIG}" stroke-width="6" stroke-linejoin="round"/>'
        + eye(111, 126, 8.5) + eye(145, 126, 8.5) + smile(128, 138, 16, 5) +
        f'<path d="M92 163L106 163L112 153L122 177L130 158L136 163L164 163" fill="none" stroke="{TEAL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<rect x="64" y="216" width="128" height="14" rx="7" fill="{C["ink3"]}"/>')

CAST = [
    dict(key="scoop", name="Scoop", role="Editor · coordinator", fn=scoop, color=SIG, dept="Signal",
         line="Calm, quick, a little proud. Briefs the team, chases approvals, never files a rumour."),
    dict(key="slate", name="Slate", role="Content planner", fn=slate, color=IND, dept="Indigo",
         line="Tidy and time-obsessed. Fills the calendar and protects your best slots."),
    dict(key="quill", name="Quill", role="Writer in your voice", fn=quill, color=SUN, dept="Sun",
         line="Wordsmith with a good ear. Writes like you on your best day."),
    dict(key="echo", name="Echo", role="Inbox & community", fn=echo, color=PEACH, dept="Signal (tonal)",
         line="Warm, patient, remembers names. Drafts replies, flags what needs a human."),
    dict(key="ledger", name="Ledger", role="Insights analyst", fn=ledger, color=TEAL, dept="Teal",
         line="Nerdy and honest. Turns numbers into one clear sentence and a next step."),
    dict(key="scout", name="Scout", role="Trend scout", fn=scout, color=IND_L, dept="Indigo (tonal)",
         line="Curious, always first to a story. Brings you trends before they peak."),
    dict(key="beacon", name="Beacon", role="Connection health", fn=beacon, color=TEAL_D, dept="Teal (tonal)",
         line="Steady lighthouse energy. Verifies posts went live and warns you before a token dies."),
]

def char_svg(fn, bg=None, size=512):
    b = f'<rect width="256" height="256" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 256 256">{b}{fn()}</svg>'
