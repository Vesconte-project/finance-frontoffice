"""Shared, theme-aware pieces for the Model Lab round-2 artboards.

Every board generator: `from common import *`, write `def build(t): return page(t, title, body, w=..., h=...)`,
and call `write_both('Name', build)` which writes Name.dc.html (dark) and Name-light.dc.html (light) into ../project/.
Read colours ONLY from the theme object `t` (t.bg, t.text, t.fam['momentum'] ...), never hard-code hex.
Static HTML only (no {{holes}}, no DCLogic) unless the brief says otherwise.
"""
import math, random, json, os

FONTS = {
    'sans400': '/_blob/294d7731086cd809ee96dcb7ad225ee6',
    'sans500': '/_blob/717c4257bb1b59d2b595ba302001fc9e',
    'mono400': '/_blob/1d16f8fe9a1e752020ffa573829596ca',
    'mono500': '/_blob/2b0549137519010485e974fa701e9865',
}
SANS = "'Plex Sans', 'IBM Plex Sans', system-ui, sans-serif"
MONO = "'Plex Mono', 'IBM Plex Mono', ui-monospace, monospace"
PROJECT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'project')


class Theme:
    def __init__(self, name, **kw):
        self.name = name
        self.__dict__.update(kw)


# Runtime truth: finance-frontoffice app/globals.css (derived mixes computed by hand).
# Lab hues: proposal in analysis/E-colour-identity.md §3 (oklch(.76 .12 H) dark / oklch(.52 .13 H) light),
# all ≥4.5:1 as text on bg and surface in their theme. Six hues is the maximum; never the only cue
# (always with a glyph or a label). Marks, hairlines, text, lit top edges; never filled areas.
DARK = Theme('dark',
    bg='#0F1620', surf='#172130', soft='#131C29', line='#2A3444', lsoft='#212A37', lstrong='#4E5765',
    text='#ECE6DA', muted='#A9B0BB', body='#B7BBBF', small='#CBCAC6',
    acc='#C99A48', up='#6FAF86', down='#D07565', terra='#BD6B5E', slate='#8B97A8',
    btn_bg='#ECE6DA', btn_fg='#0F1620',
    fam={'momentum': '#A9A6FA', 'value': '#31C7D5', 'growth': '#ED90B5',
         'quality': '#D398E0', 'calm': '#6BB9F8', 'volume': '#A0BE66'})
LIGHT = Theme('light',
    bg='#F2F3F5', surf='#FFFFFF', soft='#F9FAFA', line='#D3D8DF', lsoft='#DEE1E7', lstrong='#B0B7C1',
    text='#0B1220', muted='#566173', body='#202837', small='#1A2231',
    acc='#2557D6', up='#0F7B55', down='#C2362B', terra='#C7493F', slate='#7A879A',
    btn_bg='#2557D6', btn_fg='#FFFFFF',
    fam={'momentum': '#635BB0', 'value': '#047781', 'growth': '#A0446D',
         'quality': '#894D97', 'calm': '#036EAE', 'volume': '#587502'})
THEMES = (DARK, LIGHT)


def helmet(t, extra=''):
    f = FONTS
    return f"""<helmet>
<style>
@font-face{{font-family:'Plex Sans';src:url({f['sans400']}) format('woff2');font-weight:400}}
@font-face{{font-family:'Plex Sans';src:url({f['sans500']}) format('woff2');font-weight:500}}
@font-face{{font-family:'Plex Mono';src:url({f['mono400']}) format('woff2');font-weight:400}}
@font-face{{font-family:'Plex Mono';src:url({f['mono500']}) format('woff2');font-weight:500}}
body{{margin:0;background:{t.bg}}}
a{{color:{t.text}}}a:hover{{color:{t.acc}}}
button{{font:inherit;cursor:pointer}}
.num{{font-family:{MONO};font-variant-numeric:tabular-nums}}
.mono{{font-family:{MONO}}}
{extra}
</style>
</helmet>"""


def page(t, title, body, w=1440, h=2000, extra_css='', script='', props=None):
    props = dict(props or {})
    props['$preview'] = {'width': w, 'height': h}
    script = script or 'class Component extends DCLogic {\n  renderVals() { return {}; }\n}'
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
{helmet(t, extra_css)}
<div style="background: {t.bg}; color: {t.text}; font-family: {SANS}; min-height: 100%; font-size: 14px; line-height: 1.45">
{header(t)}
{body}
{footer(t)}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(props)}'>
{script}
</script>
</body>
</html>
"""


def write_both(name, build):
    os.makedirs(PROJECT, exist_ok=True)
    for t in THEMES:
        fn = f"{name}.dc.html" if t.name == 'dark' else f"{name}-light.dc.html"
        with open(os.path.join(PROJECT, fn), 'w') as fh:
            fh.write(build(t))
        print('wrote', fn)


def logo(t):
    return f"""<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" style="display: block"><g stroke="{t.text}" stroke-width="1.5" fill="none"><path d="M4 7 L18 20 L32 5"/><path d="M4 7 L14 14 L18 31 L22 14 L32 5"/><path d="M14 14 L22 14"/></g><g fill="{t.text}"><circle cx="4" cy="7" r="2.2"/><circle cx="32" cy="5" r="2.2"/><circle cx="18" cy="31" r="2.2"/><circle cx="18" cy="20" r="1.6"/></g></svg>"""


def header(t):
    return f"""<header style="display: flex; align-items: center; gap: 24px; padding: 18px 64px; border-bottom: 1px solid {t.lsoft}; flex-wrap: wrap">
<span aria-label="Vesconte home" style="display: block">{logo(t)}</span>
<div style="flex: 1 1 320px; display: flex; justify-content: center"><div style="width: 100%; max-width: 640px; height: 44px; border: 1px solid {t.text}; border-radius: 8px; display: flex; align-items: center; gap: 10px; padding: 0 16px; color: {t.muted}; box-sizing: border-box"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" stroke="{t.muted}" stroke-width="1.5" fill="none"/><path d="M11 11 L14.5 14.5" stroke="{t.muted}" stroke-width="1.5"/></svg>Search tickers or companies</div></div>
<nav style="display: flex; align-items: center; gap: 22px; font-weight: 500; font-size: 14px"><span>Today <span style="color: {t.muted}">⌄</span></span><span>Correlation</span><span style="width: 32px; height: 32px; border: 1px solid {t.line}; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px">F</span></nav>
</header>"""


def footer(t):
    return f"""<footer style="margin-top: 72px; border-top: 1px solid {t.lsoft}; padding: 48px 64px 40px; color: {t.muted}; font-size: 13px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 16px">
<span style="letter-spacing: 0.2em; color: {t.text}; font-weight: 500">VESCONTE</span><span>© 2026 Vesconte. All rights reserved.</span>
</footer>"""


# ---------- availability tags (every option in round 2 carries one) ----------
# Ink shapes and plain words (critic R2-06: no "coming soon" promise wording; no up/accent/cost hues on tags).
AVAIL = {
    'now': ('Available', 'dot'),            # works in the backend today
    'wire': ('Not yet', 'half'),            # engine/catalogue has it; wiring pending
    'data': ('Needs data', 'ring'),         # data missing or not point-in-time
    'decide': ('Needs a decision', 'diamond'),  # founder decision pending
    'locked': ('Locked · plan', 'square'),  # works, but only on the internal plan today
}


def _shape(t, kind):
    c = t.small
    if kind == 'dot':
        return f'<span aria-hidden="true" style="width: 7px; height: 7px; border-radius: 50%; background: {c}"></span>'
    if kind == 'half':
        return f'<span aria-hidden="true" style="width: 7px; height: 7px; border-radius: 50%; border: 1px solid {c}; box-sizing: border-box; background: linear-gradient(90deg, {c} 50%, transparent 50%)"></span>'
    if kind == 'ring':
        return f'<span aria-hidden="true" style="width: 7px; height: 7px; border-radius: 50%; border: 1px solid {c}; box-sizing: border-box"></span>'
    if kind == 'diamond':
        return f'<span aria-hidden="true" style="width: 6px; height: 6px; border: 1px solid {c}; box-sizing: border-box; transform: rotate(45deg)"></span>'
    return f'<span aria-hidden="true" style="width: 7px; height: 7px; border: 1px solid {c}; box-sizing: border-box"></span>'


def avail(t, kind):
    """Small availability tag: an ink shape plus plain words. 'new' is retired (FV-34)."""
    if kind == 'new':
        raise ValueError("'new' tag retired by FV-34")
    label, shape = AVAIL[kind]
    return f"""<span class="mono" style="display: inline-flex; align-items: center; gap: 6px; height: 20px; padding: 0 7px; border: 1px solid {t.lsoft}; border-radius: 3px; font-size: 11px; color: {t.small}">{_shape(t, shape)}{label}</span>"""


# ---------- data helpers ----------
def walk(n, seed, drift=0.0007, vol=0.012, jumps=None):
    rnd = random.Random(seed); v = 1.0; out = [v]
    for i in range(1, n):
        r = rnd.gauss(drift, vol)
        if jumps and i in jumps: r += jumps[i]
        v *= (1 + r); out.append(v)
    return out


def path(series, x0, y0, w, h, lo, hi, log=False):
    n = len(series)
    def Y(v):
        if log: v, l, hh = math.log(v), math.log(lo), math.log(hi)
        else: l, hh = lo, hi
        return y0 + h - (v - l) / (hh - l) * h
    return 'M' + ' L'.join(f"{x0 + i * w / (n - 1):.1f},{Y(v):.1f}" for i, v in enumerate(series))


def pct(v, d=1):
    return ('+' if v >= 0 else '−') + f"{abs(v):.{d}f}%"


def sgn(v, d=1, unit=''):
    return ('+' if v >= 0 else '−') + f"{abs(v):.{d}f}{unit}"


# ---------- primitives ----------
def plate(t, s):
    return f"""<span class="num" style="font-size: 11px; padding: 2px 6px; border: 1px solid {t.lsoft}; background: {t.soft}; border-radius: 4px; color: {t.small}">{s}</span>"""


def swatch(c, size=10):
    return f"""<span aria-hidden="true" style="display: inline-block; width: {size}px; height: {size}px; border-radius: 50%; background: {c}; flex: none"></span>"""


def ring(c, size=12):
    """The Rankings eyebrow ring node, re-coloured by category."""
    return f"""<span aria-hidden="true" style="display: inline-block; width: {size}px; height: {size}px; border-radius: 50%; border: 2px solid {c}; box-sizing: border-box; flex: none"></span>"""


def eyebrow(t, label, c=None):
    return f"""<div class="mono" style="display: flex; align-items: center; gap: 10px; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: {t.small}">{ring(c or t.acc)}{label}</div>"""


def panel(t, inner, pad='24px', extra=''):
    return f"""<section style="background: {t.surf}; border: 1px solid {t.line}; border-radius: 6px; padding: {pad}; {extra}">{inner}</section>"""


def lit_panel(t, inner, color, pad='24px', extra=''):
    """Fundamentals 'lit top edge': a 2px hairline in the category colour fading from the left."""
    return f"""<section style="background: {t.surf}; border: 1px solid {t.line}; border-radius: 6px; padding: {pad}; position: relative; overflow: hidden; {extra}"><div aria-hidden="true" style="position: absolute; left: 0; top: 0; height: 2px; width: 60%; background: linear-gradient(90deg, {color}, transparent)"></div>{inner}</section>"""


def btn(t, label, primary=False):
    st = (f"background: {t.btn_bg}; color: {t.btn_fg}; border: 1px solid {t.btn_bg};" if primary
          else f"background: transparent; color: {t.text}; border: 1px solid {t.text};")
    return f'<button type="button" style="display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 6px; font-size: 14px; font-weight: 500; box-sizing: border-box; {st}">{label}</button>'


def missing(t, label):
    return f"""<span style="display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border: 1px dashed {t.lstrong}; background: {t.soft}; border-radius: 3px; font-size: 12px; color: {t.muted}">{label}</span>"""


def tabs(t, items, active=0):
    """Company-page tab row: ink labels, active underlined in text colour (see Rankings/ticker tabs)."""
    cells = ''.join(f"""<span style="padding: 0 0 12px; font-size: 16px; {'color: ' + t.text + '; border-bottom: 2px solid ' + t.text if i == active else 'color: ' + t.muted}">{x}</span>""" for i, x in enumerate(items))
    return f"""<div style="display: flex; gap: 40px; border-bottom: 1px solid {t.line}">{cells}</div>"""


def seg(t, items, active=0):
    """Shared SegmentedControl look: sliding ink bubble on the selected option."""
    cells = ''.join(f"""<span style="height: 32px; padding: 0 14px; display: inline-flex; align-items: center; border-radius: 16px; font-size: 13px; {'background: ' + t.text + '; color: ' + t.bg + '; font-weight: 500' if i == active else 'color: ' + t.small}">{x}</span>""" for i, x in enumerate(items))
    return f"""<span style="display: inline-flex; gap: 2px; padding: 3px; border: 1px solid {t.line}; border-radius: 19px">{cells}</span>"""
