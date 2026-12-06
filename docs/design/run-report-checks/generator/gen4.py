# Checks after FV-41 (FABLE-CHECKS.md): the tally of three served family counts, and on phones
# five lines that open (PhoneLine, summary kept while open), all closed by default.
# Desktop (>= 768) is the C2 card grid with the new tally. Sample values only.
import re
import gen, gen2, gen3
from gen import E, g, glyph_key, stress, holdout, TABS_BOARD
from gen2 import luck_card_locked

gen.CSS += """
.ftally2{display:flex;gap:6px 30px;align-items:flex-start;flex-wrap:nowrap}
.ftally2 .st{display:grid;grid-template-columns:auto;gap:1px;color:var(--text);text-decoration:none;min-height:44px}
.ftally2 .st .n{font-family:'Plex Mono',monospace;font-size:26px;line-height:1.1;white-space:nowrap}
.ftally2 .st .n.w{font-family:'Plex Sans';font-size:15px;line-height:1.75;color:var(--sec)}
.ftally2 .st .l{font-size:12.5px;color:var(--sec);white-space:nowrap}
.ftally2 .st .s2{font-family:'Plex Mono',monospace;font-size:12px;color:var(--sec);display:flex;gap:10px;min-height:16px;white-space:nowrap}
.s2 b{font-weight:400;display:inline-flex;gap:3px;align-items:center}
.s2 b.fx,.sum b.fx{color:var(--down)}
.s2 .lk{font-family:'Plex Sans';font-size:12px;color:var(--muted)}
.ftally2 .ev-link{margin-left:auto;align-self:flex-start;color:var(--text)}
.capline{flex-basis:100%;font-size:13px;margin:0 0 4px;padding:1px 0 1px 10px;border-left:2px solid var(--kept)}
.tblk{display:flex;flex-direction:column;gap:2px}
@media (max-width:767px){.idx li{padding:6px 0;gap:1px 12px;min-height:44px}.idx .bk{font-size:11px;line-height:1.35}.idx .t{font-size:13.5px}}
.gwarn .il{display:none;color:var(--text)}
@media (max-width:379px){.tblk .gwarn{grid-template-columns:minmax(0,1fr);padding:8px 12px}.tblk .gwarn .btn{display:none}.tblk .gwarn .il{display:inline;padding:12px 0;margin:-12px 0}}
.ftally2 .dkey{margin-left:auto;align-self:flex-end;padding-bottom:4px;flex-wrap:nowrap;white-space:nowrap;gap:12px}
@media (min-width:768px){.ftally2{gap:6px 22px}}
.keyrow .ev-link{margin-left:auto}
.pa{display:none;font-family:'Plex Sans';font-size:12px}
@media (min-width:768px){.keyrow .pkey{display:none}.keyrow .capline{flex-basis:auto;margin:0}.keyrow .ev-link{min-height:0}}
@media (max-width:767px){.ftally2 .dkey{display:none}}
@media (max-width:379px){.pa{display:inline}.keyrow .capline{display:none}}
.gwarn{border:1px solid var(--line);border-left:3px solid var(--down);border-radius:6px;background:var(--card);padding:10px 14px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;margin-bottom:12px}
.gwarn .t{font-size:13px;font-weight:500}.gwarn .d{font-size:13px;color:var(--sec)}
.gwarn .btn{grid-row:1/3;grid-column:2;height:36px;padding:0 12px;width:auto;color:var(--text);text-decoration:none}
@media (min-width:768px){.gwarn{grid-template-columns:auto minmax(0,1fr) auto;padding:4px 6px 4px 14px;margin-bottom:2px}.gwarn .d{grid-row:1;grid-column:2}.gwarn .btn{grid-row:1;grid-column:3;height:32px}.ftally2 .st .n{font-size:23px}}
.gwarn .wl{font-size:11px;color:var(--down);text-transform:none}
.sub{font-size:12px;color:var(--sec)}
.lines{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.pl{border:1px solid var(--line);border-radius:6px;background:var(--card)}
.pl .hd{text-decoration:none;display:grid;grid-template-columns:minmax(0,1fr) 16px;gap:2px 10px;align-items:center;min-height:44px;padding:9px 14px;color:var(--text);text-decoration:none}
.pl .hd .tt{font-size:14px;font-weight:500}
.pl .hd .cv{grid-row:1/3;grid-column:2;color:var(--muted);font-size:14px;text-align:center}
.pl.open .hd .cv{transform:rotate(180deg)}
.sum{font-size:12.5px;color:var(--sec);display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;line-height:1.35}
.sum .f{display:inline-flex;gap:6px;align-items:center;white-space:nowrap}
.sum b{font-weight:400;display:inline-flex;gap:3px;align-items:center;font-family:'Plex Mono',monospace;font-size:12px}
.sum .dot{color:var(--faint)}
.pl .plb{border-top:1px solid var(--line2);padding:2px 14px 12px}
.pl .plb .rows li{min-height:44px;padding:4px 0}
.pl .plb .rows.cols2{columns:1}
.pl .plb .chead{display:none}
.rows li.target{background:var(--card2);outline:1.5px solid var(--fam);outline-offset:-1.5px}
.lockrow{display:none;gap:10px;align-items:center;justify-content:space-between;font-size:13px;color:var(--sec);margin-top:10px}
.lockrow .btn{width:auto;padding:0 14px;height:44px;flex:none;color:var(--text);text-decoration:none}
.statesb{display:flex;flex-direction:column;gap:18px}
.stt{border:1px dashed var(--line);border-radius:6px;padding:12px 14px}
.stt>.lab{font-family:'Plex Mono',monospace;font-size:11px;color:var(--muted);margin-bottom:8px}
@media (max-width:767px){
 .ftally2{display:grid;grid-template-columns:repeat(3,minmax(0,max-content));justify-content:space-between;gap:4px 8px}
 .ftally2 .st .n{font-size:21px}
 .ftally2 .ev-link{display:none}
 .lines{margin-top:12px}
}
@media (max-width:379px){
 /* no stat may wrap: below 380 px the tally is three rows, label left, count and its states right */
 .ftally2{grid-template-columns:minmax(0,1fr);gap:0}
 .ftally2 .st{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"l n" "l s";align-items:baseline;gap:0 10px;min-height:44px;padding:4px 0;border-top:1px solid var(--line2)}
 .ftally2 .st:first-child{border-top:none}
 .ftally2 .st .l{grid-area:l;font-size:13px;color:var(--text);align-self:center}
 .ftally2 .st .n{grid-area:n;font-size:18px;text-align:right}
 .ftally2 .st .n.w{font-size:13px;line-height:1.4}
 .ftally2 .st .s2{grid-area:s;justify-content:flex-end;min-height:0}
}
"""

_orig_page = gen.page
EV_FIX = [
    ('Variant 14 of 27 kept', 'Variant 1 of 27 kept'), ('27 · v14 kept', '27 · v1 kept'),
    # index: the placebo row's worst state, and Beats base rate among the luck checks (bar raised by 27 tries)
    (f'{g("holds")} 3 of 5 tests hold', f'{g("unclear")} 3 of 5 hold'),
    ('Checks: Sharpe above chance · Deflated Sharpe · Fluke chance · Other seeds', 'Checks: Sharpe above chance · Deflated Sharpe · Beats base rate · Fluke chance · Other seeds'),
    # luck page: the placebo value as on Checks, and the base-rate claim whose bar the ledger raised
    ('<div><dt>Placebo</dt><dd>p 0.008</dd></div>', '<div><dt>Beats base rate</dt><dd>AUC 0.53 · unclear · bar raised by 27 tries</dd></div><div><dt>Placebo and leakage</dt><dd>3 of 5 hold</dd></div>'),
    ('<div><dt>Placebo</dt><dd><span class="ghost"></span></dd></div>', '<div><dt>Beats base rate</dt><dd><span class="ghost"></span></dd></div><div><dt>Placebo and leakage</dt><dd>3 of 5 hold</dd></div>'),
    ('Not used in this run', 'Not opened in this run'),
]
def _page(*a, **k):
    h = _orig_page(*a, **k)
    for x, y in EV_FIX:
        h = h.replace(x, y)
    return h
gen.page = _page

ST = {'holds': 'holds', 'unclear': 'unclear', 'fails': 'does_not_hold', 'notrun': 'not_evaluated'}
WORST = ['fails', 'unclear', 'notrun', 'holds']
WORDS = {'fails': ('does not hold', 'do not hold'), 'unclear': ('unclear', 'unclear'), 'notrun': ('not run', 'not run'), 'holds': ('holds', 'hold')}

def b(k, n=None):
    return f'<b class="{"fx" if k == "fails" else ""}" aria-hidden="true">{g(k)}{"" if n is None else n}</b>'

def gset(states, with_holds=True):
    """glyph and number per state, worst first; holds last (lines) or left out (tally second line)"""
    out = []
    for k in WORST:
        n = sum(1 for s in states if s == k)
        if n and (with_holds or k != 'holds'):
            out.append(b(k, n))
    return ' '.join(out)

def words(states, with_holds=True):
    parts = []
    for k in (['holds'] if with_holds else []) + ['fails', 'unclear', 'notrun']:
        n = sum(1 for s in states if s == k)
        if n: parts.append(f'{n} {WORDS[k][0] if n == 1 else WORDS[k][1]}')
    return ', '.join(parts)

# ---------------------------------------------------------------- sample runs (served states only)
class Run:
    def __init__(self, **kw):
        # Set of 27: `skill_above_base_rate` gets the best-of-N hurdle (`_skill_hurdle`, trials >= 2), so it is a
        # luck row (`is_luck_row`): it sits in "Could it be luck?" and is withheld below the internal plan.
        self.claims_hu = [('holds', 'Ahead after costs', '+1.1 pts', 'overview'), ('holds', 'Calibrated', 'gap 2.1 pp', 'calib')]
        self.claims_luck = [('holds', 'Sharpe above chance', '0.78 vs 0.46', 'luck'), ('unclear', 'Deflated Sharpe', '0.61', 'luck'),
                            ('unclear', 'Beats base rate', 'AUC 0.53', 'calib')]
        self.single = False   # a single run: no ledger, the base-rate bar is the plain threshold
        self.free = False
        self.stress = gen.HOLD[3:]
        self.guards = ['holds'] * 6
        self.rigor = 'Standard'
        self.pro = False
        self.variant = 'a'
        self.capped = False
        self.served = True
        self.other_seeds = ('notrun', 'Other seeds', 'Not run', 'luck')
        self.stress_extra = []   # thorough: Other seeds counted as a stress test
        self.kept = 'Variant 1 of 27 kept'
        self.__dict__.update(kw)
        if self.single and 'claims_hu' not in kw:
            self.claims_hu = [self.claims_hu[0], ('unclear', 'Beats base rate', 'AUC 0.53', 'calib'), self.claims_hu[1]]
            self.claims_luck = self.claims_luck[:2]
        if self.capped:
            cap = lambda rows: [('unclear' if s == 'holds' else s, n, v, d) for s, n, v, d in rows]
            self.claims_hu, self.claims_luck = cap(self.claims_hu), cap(self.claims_luck)
    def claim_states(self):
        return [r[0] for r in self.claims_hu] + ([] if self.pro else [r[0] for r in self.claims_luck])
    def stress_states(self):
        return [r[0] for r in self.stress + self.stress_extra]

A = Run()

def plac(run):
    if run.variant == 'b':
        return ('', 'Placebo and leakage', '5 tests · no verdict', 'leak')
    return ('unclear', 'Placebo and leakage', '3 of 5 hold', 'leak')

# ---------------------------------------------------------------- tally
def stat(n, label, s2, aria, href, word=False):
    return (f'<a class="st" href="{href}" aria-label="{E(aria)}"><span class="n{" w" if word else ""}">{n}</span>'
            f'<span class="l">{label}</span><span class="s2">{s2}</span></a>')

def tally(run):
    cs, ss = run.claim_states(), run.stress_states()
    gs = run.guards
    st = []
    if run.free:
        lock = lambda nm: stat('Locked', nm, '', f'{nm}: locked on your plan.', '#plans', True)
        return (f'<div class="tblk"><div class="ftally2">{lock("Claims")}{lock("Stress tests")}{lock("Guards")}</div>'
                '<div class="keyrow"><span class="sec cap1">Shown on the Pro plan and above.</span>'
                '<a class="ev-link" href="#" style="color:var(--text);margin-left:auto">See plans</a></div></div>')
    if not run.served:
        st.append(stat('Not recorded', 'Claims', '', 'Claims: not recorded for this run.', '#claims', True))
        st.append(stat('Not recorded', 'Stress tests', '', 'Stress tests: not recorded for this run.', '#stress', True))
    else:
        h = cs.count('holds')
        nl = len(run.claims_luck)
        lk = f' <span class="lk">{nl} locked</span>' if run.pro else ''
        pa = ' <span class="pa">· Picked after results</span>' if run.capped else ''
        st.append(stat(f'{h} of {len(cs)}', 'Claims hold', gset(cs, False) + lk + pa,
                       f'Claims: {h} of {len(cs)} hold' + (f', {words(cs, False)}' if words(cs, False) else '') + (f'. {nl} more are locked on your plan.' if run.pro else '.'), '#check-claims'))
        if not ss:
            st.append(stat('None', 'Stress tests asked for', '', 'Stress tests: none asked for at quick rigor.', '#stress', False))
        else:
            h2 = ss.count('holds')
            st.append(stat(f'{h2} of {len(ss)}', 'Stress tests hold', gset(ss, False),
                           f'Stress tests: {h2} of {len(ss)} hold, {words(ss, False)}.', '#check-stress'))
    hg = gs.count('holds')
    st.append(stat(f'{hg} of {len(gs)}', 'Guards hold', gset(gs, False),
                   f'Guards: {hg} of {len(gs)} hold' + (f', {words(gs, False)}.' if hg < len(gs) else '.'), '#guards'))
    warn = ''
    blocking = [n for k in ('fails', 'notrun') for n, st_ in zip(['Inputs known before use', 'Traded after the signal', 'Costs charged', 'Benchmark priced every day', 'Period used matches period asked', 'Snapshot identified by content hash'], gs) if st_ == k]
    if 'fails' in gs:
        more = len(blocking) - 1
        names_ = blocking[0] + (f' and {more} more' if more else '') + '.'
        warn = ('<div class="gwarn" role="status"><span class="t"><span class="wl">Warning · </span>A guard does not hold</span>'
                f'<a class="btn" href="#guard-{gs.index("fails")}">See the guard{"s" if more else ""}</a><span class="d">{names_} <a class="il" href="#guard-{gs.index("fails")}">See the guard{"s" if more else ""} ›</a></span></div>')
    capl = '<p class="capline" data-picked-after="">Picked after results: can hold only on the hold-out.</p>' if run.capped else ''
    dkey = glyph_key().replace('<span class="key">', '<span class="key dkey">', 1)
    pkey = glyph_key().replace('<span class="key">', '<span class="key pkey">', 1)
    return ('<div class="tblk">' + warn + f'<div class="ftally2">{"".join(st)}{dkey}</div>' +
            f'<div class="keyrow">{capl}<span class="sec cap1">{(run.rigor + " rigor") if run.served else "Rigor not recorded"} · each group counted on its own</span>'
            f'<a class="ev-link" href="#" style="color:var(--text)">All evidence ›</a>{pkey}</div></div>')

# ---------------------------------------------------------------- the five cards (desktop and inside lines)
def rows(items, tight=False):
    h = gen.rowlist([(s or 'holds', n, v, d) for s, n, v, d in items], True)
    for s, n, v, d in items:  # a row without a verdict has no glyph
        if not s:
            h = h.replace(f'<li class="link">{g("holds")}<span>{E(n)}</span>', f'<li class="link"><span></span><span>{E(n)}</span>', 1)
    if 'Placebo and leakage' in h:
        h = h.replace(f'{g("unclear")}<span>Placebo and leakage</span>', f'<span aria-label="Worst: unclear">{g("unclear")}</span><span>Placebo and leakage</span>', 1)
    return h.replace('<ul class="rows">', '<ul class="rows tight">', 1) if tight else h

def card_holdup(run):
    sub = f'{len(run.claims_hu)} claims, then 5 stress tests'
    capl = ('<div class="cap" style="margin-top:6px" data-picked-after="">Picked after results: can hold only on the hold-out.</div>' if run.capped
            else '<div class="cap" style="margin-top:6px">Claims judged on the test periods; no hold-out was kept.</div>')
    base = ('<div style="margin-top:12px;font-size:13px;display:flex;justify-content:space-between"><span>Base rate</span><span class="num">53.0%</span></div>'
            '<div class="cap sec">Beat SPY over 10 days, all test days<br>Each step: <span class="num">53.4% 52.4% 52.5% 52.0% 51.8%</span></div>')
    if run.free:
        return (f'<section class="card" id="check-claims"><div class="chead"><h3>Does it hold up?</h3>{LOCKHEAD_PRO}</div>{LOCKROW_PRO}'
                f'{ghosts([r[1] for r in run.claims_hu])}<div class="famsep"></div>{ghosts([r[1] for r in run.stress], True)}{base}</section>')
    return (f'<section class="card" id="check-claims"><div class="chead"><h3>Does it hold up?</h3><span class="cap sec">{sub}</span></div>'
            f'<p class="sub phone-sub">{sub}</p>{rows(run.claims_hu)}<div class="famsep"></div>{rows(run.stress, True)}{base}{capl}</section>')

LOCKHEAD = '<span class="lockhd"><span class="pill solid">Locked · plan</span><a class="btn" href="#">See plans</a></span>'
LOCKHEAD_PRO = LOCKHEAD
LOCKROW = ('<div class="lockrow"><span><span class="pill solid">Locked · plan</span> See how far chance alone gets, on the internal plan.</span>'
           '<a class="btn" href="#">See plans</a></div>')
LOCKROW_PRO = ('<div class="lockrow"><span><span class="pill solid">Locked · plan</span> Shown on the Pro plan and above.</span>'
               '<a class="btn" href="#">See plans</a></div>')

def ghosts(names, tight=False):
    li = ''.join(f'<li aria-label="{E(n)}: locked on your plan"><span></span><span aria-hidden="true">{E(n)}</span><span class="ghost" aria-hidden="true"></span></li>' for n in names)
    return f'<ul class="rows{" tight" if tight else ""}">{li}</ul>'

def card_luck(run):
    if run.pro or run.free:
        # F4: the plan prompt sits in the card header row on desktop (same height); inside the phone line it is a row.
        # Placebo and leakage is served on Pro (explicit Pro rule, being built) and locked on Free.
        names = [r[1] for r in run.claims_luck] + ['Fluke chance', 'Other seeds']
        tail = ghosts(['Placebo and leakage'], True) if run.free else rows([plac(run)], True)
        return (f'<section class="card"><div class="chead"><h3>Could it be luck?</h3>{LOCKHEAD}</div>{LOCKROW}'
                f'{ghosts(names)}<div class="famsep"></div>{tail}</section>')
    out = [run.other_seeds] if not run.stress_extra else []
    n = len(run.claims_luck)
    sub = f'{n} claims, then 3 not counted' if not run.stress_extra else f'{n} claims, 1 stress test, then 2 not counted'
    second = ([('notrun', 'Fluke chance', 'Not run', 'luck')] + out + [plac(run)])
    st = rows(run.stress_extra, True) + '<div class="famsep"></div>' if run.stress_extra else ''
    return (f'<section class="card"><div class="chead"><h3>Could it be luck?</h3><span class="cap sec">{sub}</span></div>'
            f'<p class="sub phone-sub">{sub}</p>{rows(run.claims_luck)}<div class="famsep"></div>{st}{rows(second, True)}</section>')

def card_guards(run, target=None):
    names = ['Inputs known before use', 'Traded after the signal', 'Costs charged', 'Benchmark priced every day', 'Period used matches period asked', 'Snapshot identified by content hash']
    li = ''.join(f'<li class="link{" target" if n == target else ""}" id="guard-{i}">{g(s)}<span>{E(n)}</span><span class="v">{ {"holds": "Holds", "fails": "Does not hold", "notrun": "Not run"}[s] }</span><span class="chev">›</span></li>'
                 for i, (n, s) in enumerate(zip(names, run.guards)))
    if run.free:
        return (f'<section class="card" id="guards"><div class="chead"><h3>Guards</h3>{LOCKHEAD_PRO}</div>{LOCKROW_PRO}'
                f'<ul class="rows cols2">{ghosts(names)[len("<ul class=\"rows\">"):-5]}</ul><div class="famsep"></div>{ghosts(["Placebo and leakage"], True)}</section>')
    aud = rows([plac(run)]).replace('<ul class="rows">', '<ul class="rows tight audrow">', 1)
    return (f'<section class="card" id="guards"><div class="chead"><h3>Guards</h3><span class="cap sec">6 guards, then the leakage audit</span></div>'
            f'<p class="sub phone-sub">6 guards, then the leakage audit</p><ul class="rows cols2">{li}</ul><div class="famsep"></div>{aud}</section>')

def card_stress(run):
    return stress().replace('<h3>Under stress</h3>', '<div class="chead"><h3>Under stress</h3></div>')

def card_holdout(run):
    # N2: `hold_out_kept` is false in this sample ("no hold-out was kept"), so no seal and no "Tested" until one is opened
    return ('<section class="card"><div class="chead"><h3>Hold-out</h3></div><div class="cap sec" style="margin-top:8px">No hold-out in this run</div>'
            '<span class="btn" style="margin-top:10px;width:150px">Test with hold-out</span></section>')

def desk(run, target=None):
    return (f'<div class="desk-only dk">{tally(run)}<div class="grid2">{card_holdup(run)}<div class="col">{card_stress(run)}</div></div>'
            f'<div class="grid2">{card_luck(run)}{card_holdout(run)}</div>{card_guards(run, target)}</div>')

# ---------------------------------------------------------------- phone: five lines that open
def frag(name, states):
    return f'<span class="f">{name} {gset(states)}</span>'

def summaries(run):
    cs_hu = [r[0] for r in run.claims_hu]
    ss = [r[0] for r in run.stress]
    dot = ''  # fragments separated by space, not dots (a dot dangles at a line end when a summary wraps)
    p = plac(run)
    pl_s = (f'<span class="f">Placebo and leakage {b("unclear")}</span>' if p[0] else '<span class="f">Placebo and leakage: no verdict</span>')
    pl_g = (f'<span class="f">Placebo and leakage {b("unclear", " 3 of 5")}</span>' if p[0] else '<span class="f">Placebo and leakage: 5 tests, no verdict</span>')
    hu = frag('Claims', cs_hu) + dot + frag('Stress tests', ss)
    hu_w = f'Claims: {words(cs_hu)}. Stress tests: {words(ss)}.'
    # F6: what the Under stress card draws (six scenario bars), not the stress-test count, which lives in Hold up
    st = '<span class="f">As run +1.1 pts</span><span class="f">Worst: One day late −1.5 pts</span>'
    st_w = 'As run, 1.1 points ahead of SPY. Worst: One day late, 1.5 points behind.'
    if run.free:
        lk = '<span class="f">Locked · plan</span>'
        hu, hu_w = lk, 'Locked on your plan.'
    if run.pro or run.free:
        nl = len(run.claims_luck) + 2 + (1 if run.free else 0)
        lu = '<span class="f">Locked · plan</span>' + ('' if run.free else pl_s)
        lu_w = f'{nl} rows locked on your plan.' + ('' if run.free else ' Placebo and leakage: ' + ('worst unclear.' if p[0] else 'no verdict.'))
    else:
        cl = [r[0] for r in run.claims_luck]
        lu = frag('Claims', cl) + dot + f'<span class="f">Fluke chance {b("notrun")}</span>' + dot + f'<span class="f">Other seeds {b("notrun")}</span>' + dot + pl_s
        lu_w = f'Claims: {words(cl)}. Fluke chance: not run. Other seeds: not run. Placebo and leakage: ' + ('worst unclear.' if p[0] else 'no verdict.')
    ho, ho_w = '<span class="f">No hold-out in this run</span>', 'No hold-out in this run.'
    gh = run.guards.count('holds')
    nf = run.guards.count('fails')
    gu = f'<span class="f">{gh} of 6 hold{" " + gset(run.guards, False) if gh < 6 else ""}</span>' + dot + pl_g
    bad = [f'{n} {"does not hold" if st_ == "fails" else "not run"}' for k in ('fails', 'notrun') for n, st_ in zip(['Inputs known before use', 'Traded after the signal', 'Costs charged', 'Benchmark priced every day', 'Period used matches period asked', 'Snapshot identified by content hash'], run.guards) if st_ == k]
    gu_w = f'{gh} of 6 hold' + (': ' + ', '.join(bad) if bad else '') + '. Placebo and leakage: ' + ('3 of 5 hold, worst unclear.' if p[0] else '5 tests, no verdict.')
    if run.free:
        gu, gu_w = '<span class="f">Locked · plan</span>', 'Locked on your plan.'
    return {'holdup': ('Does it hold up?', hu, hu_w), 'stress': ('Under stress', st, st_w), 'luck': ('Could it be luck?', lu, lu_w),
            'holdout': ('Hold-out', ho, ho_w), 'guards': ('Guards', gu, gu_w)}

def body_of(card_html):
    h = re.sub(r'^<section class="card"[^>]*>', '<div class="plb">', card_html.strip())
    h = re.sub(r'</section>$', '</div>', h)
    return h

def line(key, run, open_=False, target=None):
    title, summ, w = summaries(run)[key]
    cid = f'line-{key}'
    hd = (f'<h3 style="margin:0;font:inherit"><a class="hd" role="button" href="#" aria-expanded="{str(open_).lower()}" aria-controls="{cid}" '
          f'aria-label="{E(title)}{"" if title.endswith("?") else "."} {E(w)}" data-analytics="checks-line-{key}"><span class="tt">{E(title)}</span><span class="cv" aria-hidden="true">⌄</span>'
          f'<span class="sum" aria-hidden="true">{summ}</span></a></h3>')
    body = ''
    if open_:
        card = {'holdup': card_holdup, 'stress': card_stress, 'luck': card_luck, 'holdout': card_holdout}.get(key)
        c = card(run) if card else card_guards(run, target)
        body = body_of(c).replace('<div class="plb">', f'<div class="plb" id="{cid}">', 1)
    return f'<div class="pl{" open" if open_ else ""}">{hd}{body}</div>'

def phone(run, opened=(), target=None):
    ls = ''.join(line(k, run, k in opened, target) for k in ('holdup', 'stress', 'luck', 'holdout', 'guards'))
    return f'<div class="phone-only">{tally(run)}<div class="lines">{ls}</div></div>'

gen.CSS += """
.lockhd{display:inline-flex;gap:10px;align-items:center}
.lockhd .btn{height:32px;width:auto;padding:0 12px;color:var(--text);text-decoration:none;font-size:12px}
@media (max-width:767px){
 .keyrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 10px;align-items:center}
 .keyrow .capline{grid-column:1/3}
 .keyrow .cap1{line-height:1.35}
 .keyrow .ev-link{min-height:44px}
 .keyrow .key{grid-column:1/3;flex-wrap:nowrap;gap:9px;font-size:11px;white-space:nowrap;justify-content:space-between;margin:0}
 .keyrow .key span{gap:3px}
}
.phone-sub{display:none}
@media (max-width:767px){.lockrow{display:flex}}
@media (min-width:768px){.ftally2 .st{grid-template-columns:auto auto;justify-content:start;column-gap:10px}.ftally2 .st .n{grid-column:1/3}.ftally2 .st .s2{align-self:center}}
@media (min-width:768px){.dk{display:contents}}
.pl .plb .phone-sub{display:block;margin:8px 0 0}
"""

def page(run, opened=(), target=None):
    return desk(run, target) + phone(run, opened, target)

# ---------------------------------------------------------------- tally states (one board, every case)
GS = ['holds', 'notrun', 'notrun', 'holds', 'fails', 'holds']   # check-summary-served.json: traded, costs not evaluated; period does not hold

def states_board():
    cases = [
        ('Internal plan · standard rigor (the sample)', A),
        ('Pro · set of 27: the ledger raised the base-rate bar, so Beats base rate is a luck row and is locked', Run(pro=True)),
        ('Pro · a single run: no ledger, Beats base rate stays in Hold up', Run(pro=True, single=True)),
        ('Free · checks shown on the Pro plan and above', Run(free=True)),
        ('A guard does not hold · warning above the tally', Run(guards=['holds', 'holds', 'fails', 'holds', 'holds', 'holds'])),
        ('Quick rigor · no stress tests asked for', Run(rigor='Quick', stress=[])),
        ('Thorough rigor · Other seeds counted as a stress test', Run(rigor='Thorough', stress_extra=[('holds', 'Other seeds agree', '5 of 5', 'luck')])),
        ('A check not run · Calibrated not evaluated', Run(claims_hu=[('holds', 'Ahead after costs', '+1.1 pts', 'overview'), ('notrun', 'Calibrated', 'Not run', 'calib')])),
        ('Older run · families not served, guards only', Run(served=False)),
        ('Served sample · guards: 3 hold, 1 does not hold, 2 not run (all three block a keep)', Run(guards=GS)),
        ('Audit served without verdicts · the tally is unchanged; the audit row reads "5 tests · no verdict"', Run(variant='b')),
        ('Picked after results · variant 14, not the base', Run(capped=True)),
    ]
    def extra(r):
        return rows([plac(r)]) if r.variant == 'b' else ''
    return '<div class="statesb">' + ''.join(f'<div class="stt"><div class="lab">{E(l)}</div>{tally(r)}{extra(r)}</div>' for l, r in cases) + '</div>'

def write(name, label, main, kept='Variant 1 of 27 kept'):
    html = gen.page(name, label, TABS_BOARD, 'Checks', main, links=True)
    if kept != 'Variant 1 of 27 kept':
        html = html.replace('Variant 1 of 27 kept', kept).replace('27 · v1 kept', '27 · v14 kept')
    with open(f'{gen.OUT}/{name}.html', 'w') as f:
        f.write(html)

LOCKPILL = ' (locked)'
def index_pro():
    h = gen2.index_page('a', pro=True)
    for a in ('Checks: Each step ahead · Beats base rate', 'Checks: Calibrated · Beats base rate'):
        assert a in h
        h = h.replace(a, a + LOCKPILL)
    a = 'Checks: Sharpe above chance · Deflated Sharpe · Fluke chance · Other seeds'
    assert a in h
    return h.replace(a, 'Checks: Sharpe above chance · Deflated Sharpe · Beats base rate · Fluke chance · Other seeds')

def build4():
    B = Run(variant='b')
    P = Run(pro=True)
    C = Run(capped=True, kept='Variant 14 of 27 kept')
    write('C2a-checks', 'C2(a) · Checks after FV-41 · phone: five lines, all closed', page(A))
    write('C2-checks-pro', 'C2 · Checks on Pro after FV-41 · luck locked, closed', page(P))
    write('C2-checks-capped', 'C2 · Checks · variant 14 picked after results (D6), claims capped', page(C), kept=C.kept)
    GF = ['holds', 'holds', 'fails', 'holds', 'holds', 'holds']
    write('C2-checks-guardfail', 'C2 · Checks · a guard does not hold (Costs charged)', page(Run(guards=GF)))
    write('C2-checks-guardfail-capped', 'C2 · Checks · a guard does not hold, and variant 14 picked after results', page(Run(guards=GF, capped=True)), kept='Variant 14 of 27 kept')
    write('C2-checks-guards-served', 'C2 · Checks · guards as the served sample: 3 hold, 1 does not hold, 2 not run', page(Run(guards=GS)))
    write('C2-index-pro', 'C2 · All evidence on Pro · luck rows locked, Beats base rate locked where it is listed', index_pro())
    write('C2-checks-free', 'C2 · Checks on Free · locked; Placebo and leakage locked too', page(Run(free=True)))
    write('C2-tally-states', 'C2 · The Checks tally in every served state', states_board())
    for k in ('holdup', 'stress', 'luck', 'holdout', 'guards'):
        write(f'P4-open-{k}', f'Phone P4 · Checks · {summaries(A)[k][0]} open', page(A, (k,)))
    write('P4-pro-luck-open', 'Phone P4 · Checks on Pro · Could it be luck? open, locked', page(P, ('luck',)))
    write('P4-arrive-guard', 'Phone P4 · arrival from a link to the guard Costs charged (#guard-2): its line opens, the row marked', page(A, ('guards',), 'Costs charged'))

if __name__ == '__main__':
    import sys
    if 'all' in sys.argv:   # evidence boards with the v1 header and the corrected values (F5)
        gen2.build2()
        gen3.build3()
    build4()
