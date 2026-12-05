"""SINGLE SOURCE OF TRUTH for every entity that appears on more than one board (critic R2-01/02/03/07/16).
Owned by the orchestrator. Import it; never restate these facts by hand. If a board needs a fact that is
not here, add it to your own file AND list it in your notes so the orchestrator can promote it.

Terminology (orchestrator decision, reversible; critic D2/D3):
  thesis = the saved idea; run = one test of it; variant = one setting combination inside a run.
  "features" everywhere (never "inputs" or "signals" as the noun). Family names: Momentum, Volatility,
  Volume, Value, Quality, Growth (the hue key 'calm' is the Volatility family). "trading days", never sessions.
Availability words (common.avail): Available · Not yet · Needs data · Needs a decision · Locked · plan.
"""

DATA_END = 'Nov 11, 2026'
TEST_PERIOD = 'Jan 3, 2022 – Nov 11, 2026'   # walk-forward test days behind every thesis-1 result
PICKS = ['AAPL', 'MSFT', 'NVDA', 'JPM', 'XOM', 'KO', 'COST', 'LLY']
COINS = dict(left=40, total=60, renews='Jan 1, 2027', spent_dec=20.0)
PLAN = dict(name='Pro', slots=3)

FEATURES = dict(total=140, technical=45, ranks=10, macro=85, runnable_today=14, families_at_070=33)
# The 14 runnable today = the 12 technicals of the 3 working families + daily_return + log_return.
FAMILY_FEATURES = {
    'momentum': ['ret_5d', 'ret_10d', 'ret_20d', 'dist_sma200', 'sma200_slope', 'rsi_14'],
    'calm': ['vol_20d', 'vol_60d', 'atr14_norm', 'bb_width'],      # Volatility family
    'volume': ['rel_volume_20d', 'avg_volume_20d'],
}
SETS = {'Momentum core': 6, 'Volatility and volume': 6, 'Macro risk': 9}

# Theses. kind ∈ timing2 | timing3 | regression | ranking | rating | risk | panel. avail = common.avail key.
THESES = [
    dict(id='t1', name='Recent winners', fam='momentum', more=['calm', 'volume'], kind='timing2', avail='now',
         title='Recent winners among my stocks beat SPY over two weeks', bench='SPY'),
    dict(id='t2', name='Calm stocks', fam='calm', more=['momentum'], kind='timing2', avail='now',
         title='Calm large US stocks beat SPY over a month', bench='SPY'),
    dict(id='t3', name='Cheap, steady', fam='value', more=['quality'], kind='ranking', avail='data',
         title='Cheap, steady companies lead over three months', bench='SPY'),
    dict(id='t4', name='Long term scores', fam='quality', more=['value', 'growth'], kind='rating', avail='data',
         title='Do our Long term scores predict returns?', bench='SPY'),
    dict(id='t5', name='Volume spikes', fam='volume', more=['momentum', 'calm'], kind='timing3', avail='now',
         title='Volume spikes precede moves', bench='SPY'),
    dict(id='t6', name='Core panel', fam='momentum', more=['calm', 'volume'], kind='panel', avail='wire',
         title='Models on my list vote together', bench='SPY'),
]

# Runs: pts = points ahead of the benchmark after costs over TEST_PERIOD; cost in coins.
RUNS = {
    't1': [
        dict(date='Nov 26, 2026', short='Nov 26', kind='Single', variants=1, pts=-3.1, cost=1.0,
             model='Logistic regression', horizon='5 trading days', window='3 years', features=14, kept=False),
        dict(date='Nov 29, 2026', short='Nov 29', kind='Set of 4', variants=4, pts=4.2, cost=2.2,
             model='Logistic regression', horizon='10 trading days', window='3 years', features=14, kept=False),
        dict(date='Dec 2, 2026', short='Dec 2', kind='Single', variants=1, pts=8.0, cost=1.0,
             model='Logistic regression', horizon='10 trading days', window='3 years', features=14, kept=False,
             ret=32.0, bench_ret=24.0),
        dict(date='Dec 4, 2026', short='Dec 4', kind='Set of 12', variants=12, pts=11.7, cost=6.36,
             model='Gradient boosting', horizon='10 trading days', window='5 years', features=14, kept=True,
             kept_variant=3, ret=35.7, bench_ret=24.0, worst_fall=-18.8, bench_fall=-19.6, invested=66,
             breakeven_bps=31, pbo=18),
    ],
    't2': [
        dict(date='Nov 30, 2026', short='Nov 30', kind='Single', variants=1, pts=1.2, cost=1.0,
             model='Logistic regression', horizon='20 trading days', window='3 years', features=14, kept=False),
        dict(date='Dec 3, 2026', short='Dec 3', kind='Set of 6', variants=6, pts=5.5, cost=3.0,
             model='Logistic regression', horizon='20 trading days', window='5 years', features=14, kept=True,
             ret=29.5, bench_ret=24.0),
    ],
    't5': [
        dict(date='Dec 1, 2026', short='Dec 1', kind='Set of 8', variants=8, pts=1.1, cost=9.64,
             model='Random forest', horizon='10 trading days', window='3 years', features=14, kept=True,
             barrier='Gain 4% before losing 4%', ret=25.1, bench_ret=24.0),
    ],
}
VARIANTS_TRIED_T1 = 17          # 1 + 4 + 1 + 11 finished (one variant of the Dec 4 set failed)

# Compare pair (thesis 1): A = Dec 2 (ink), B = Dec 4 (accent).
COMPARE = dict(a='Dec 2', b='Dec 4', changed=[('Model', 'Logistic regression', 'Gradient boosting'),
                                               ('Learning window', '3 years', '5 years')],
               same=27, gap=3.7, range90=(-14.2, 21.6), verdict='Could be luck')   # range crosses zero

# Kept models (keeping a run works today; daily calls, paper and live slots are 'wire').
KEPT = [
    dict(id='m1', name='Recent winners beat SPY', thesis='t1', run='Dec 4', kept='Dec 4, 2026', fam='momentum',
         model='Gradient boosting', cls='2 classes · vs SPY', ret=35.7, bench_ret=24.0, pts=11.7, status='kept'),
    dict(id='m2', name='Calm stocks beat SPY', thesis='t2', run='Dec 3', kept='Dec 3, 2026', fam='calm',
         model='Logistic regression', cls='2 classes · vs SPY', ret=29.5, bench_ret=24.0, pts=5.5, status='kept'),
    dict(id='m3', name='Volume spikes precede moves', thesis='t5', run='Dec 1', kept='Dec 1, 2026', fam='volume',
         model='Random forest', cls='3 classes · gain 4% before losing 4%', ret=25.1, bench_ret=24.0, pts=1.1,
         status='kept'),
]
# Core panel: a DESIGN of a feature that does not exist yet (avail 'wire' on the whole board).
# It has never run live. Its history is its members' agreement over TEST_PERIOD (backtest), not live tracking.
PANEL = dict(name='Core panel', members=['m1', 'm2', 'm3', 'rating:short_term'], rule='3 of 4 agree',
             status='draft', avail='wire', slots_used=0, slots_needed=1,
             note='Agreement is measured on past test days; live tracking starts after the panel is switched on')
RATINGS = dict(dims={'Momentum': 'momentum', 'Value': 'value', 'Potential': 'growth', 'Health': 'quality',
                     'Income': 'volume'},
               history_from='Jul 2026', companies=686, avail='data')


# ───────────────────────── ROUND 3 (FV-35) ─────────────────────────
# Evidence: analysis/r4/M-universe-jobs.md. Everything below is shared; import it, never restate.

# JOBS: what a run is FOR. Every thesis, run and kept model has exactly one job. Lists, compare and
# panels never mix jobs ("batatas com maçãs"). avail = common.avail key, from the engine audit (M §4).
JOBS = [
    dict(id='beat', name='Beat a benchmark', q='Will it do better than SPY?', avail='now',
         blocks=['Ahead of benchmark', 'Return over time', 'Worst fall', 'Trades and costs', 'Checks']),
    dict(id='rise', name='Go up', q='Will it rise?', avail='now',
         blocks=['Hit rate', 'Return when invested', 'Worst fall', 'Trades and costs', 'Checks']),
    dict(id='barrier', name='Gain before loss', q='Will it gain 4% before losing 4%?', avail='now',
         blocks=['Wins and losses', 'Time to outcome', 'Return over time', 'Checks']),
    dict(id='size', name='How much it moves', q='How far will it move?', avail='wire',
         blocks=['Predicted vs actual', 'Error by size', 'Checks']),
    dict(id='crash', name='Warn of severe falls', q='Will it fall 20% or more?', avail='wire',
         blocks=['Falls caught', 'False alarms', 'Warning time', 'Checks']),
    dict(id='risk', name='Measure risk', q='Will it swing more than usual?', avail='wire',
         blocks=['Calm vs rough calls', 'Calibration', 'Checks']),
    dict(id='rank', name='Rank stocks', q='Which stocks lead?', avail='wire',
         blocks=['Top vs bottom', 'Rank link (IC)', 'Turnover', 'Checks']),
    dict(id='rebound', name='Catch rebounds', q='Will it bounce after a fall?', avail='decide', blocks=[]),
    dict(id='fair', name='Fair value', q='Is the price above or below fair value?', avail='decide', blocks=[]),
    dict(id='rating', name='Test our ratings', q='Do our scores predict returns?', avail='data', blocks=[]),
]
JOB = {j['id']: j for j in JOBS}

# UNIVERSES: an open choice over the platform (FV-35). The rule AND the resolved tickers are stored.
COVERAGE = dict(symbols=686, non_us=125, lisbon='6–9', as_of='Nov 3, 2026', list_max=100,
                sector_meta='99%', industry_meta='90%')   # 686 is from a repo doc, not a live count
UNIVERSES = [
    dict(id='one', name='One stock', example='AAPL', avail='now'),
    dict(id='list', name='My list', example='Up to 100 tickers', avail='now'),
    dict(id='etf', name='ETFs', example='QQQ, XLK, typed by hand', avail='now'),
    dict(id='watch', name='A watchlist', example='My watchlist', avail='wire'),
    dict(id='sector', name='A sector', example='Technology', avail='wire'),
    dict(id='country', name='A country', example='Portugal · few listings', avail='wire'),   # also thin data
    dict(id='platform', name='Whole platform', example=f'{686} stocks', avail='decide'),
]
UNIV = {u['id']: u for u in UNIVERSES}

# Each thesis: one job, one universe (rule + label). Kept models inherit both.
THESIS_R3 = {
    't1': dict(job='beat', univ='list', univ_label='My list · 8 stocks', tickers=PICKS),
    't2': dict(job='beat', univ='list', univ_label='My list · 40 stocks', tickers=None),
    't3': dict(job='rank', univ='sector', univ_label='Technology sector', tickers=None),
    't4': dict(job='rating', univ='platform', univ_label=f'Whole platform · 686', tickers=None),
    't5': dict(job='barrier', univ='one', univ_label='One stock · NVDA', tickers=['NVDA']),
    't6': dict(job='beat', univ='list', univ_label='My list · 8 stocks', tickers=PICKS),
}

# Panels combine models that answer the SAME question on the SAME stocks over the SAME horizon
# (backend composites invariant: members share task, horizon and universe). Mixed panels cannot exist.
PANEL_R3 = dict(name='Core panel', status='draft', avail='wire', members=['m1'],
                rule='Same job · same stocks · same horizon', needs='One more model like this',
                refused={'m2': 'Other stocks, 20 trading days', 'm3': 'Other job, other stock'})

# SCALE fixture for the Runs index only (FV-35 "imagina que faço 500 runs"). A heavier account, labelled.
RUN_INDEX = dict(total=486, theses=31, kept=9,
                 by_job={'beat': 212, 'rise': 96, 'barrier': 141, 'size': 37},
                 page=25)

# PAGE SYSTEM (FV-35): one screen plus at most one fold. Desktop 1440 wide, height <= 1800.
# Phone 390 wide, height <= 1700. Steps, tabs and links replace long stacked pages.
PAGE_MAX = dict(desktop=1800, phone=1700)
# COLOUR (FV-35 "show de palhaços"): family hue is a mark. Titles and prose in ink.
# Per board: <= 6 text elements in a family hue, <= 3 distinct family hues. Rings, dots and chart lines are free.
COLOUR_MAX = dict(hued_text=6, family_hues=3)


# ───────────── ROUND 3 · fix round (critic R3-01..R3-19) ─────────────
# One price table (R3-05). A run costs FIXED + variants × PER_VARIANT[model] + CHECKS[rigour].
# History runs all used 'Quick' checks. December total = 1.0 + 6.36 + 3.0 + 9.64 = 20.0 = COINS['spent_dec'].
PRICES = dict(fixed=0.6, per_variant={'Logistic regression': 0.4, 'Gradient boosting': 0.48, 'Random forest': 1.13, 'Nearest neighbours': 0.25, 'Support vector': 0.33,
                                      'Ridge': 0.3},
              checks={'Quick': 0.0, 'Standard': 0.4, 'Thorough': 1.0})
def run_cost(model, variants, checks='Quick'):
    return round(PRICES['fixed'] + variants * PRICES['per_variant'][model] + PRICES['checks'][checks], 2)

# Each job's served headline measure (R3-02). Lists never put two jobs' measures in one column.
# The barrier job's own blocks (wins and losses, time to outcome) are NOT served yet: its served measure is the
# backtest return after costs; its wins/losses block is drawn dashed, 'wire'.
JOB_MEASURE = {'beat': 'Points ahead of SPY, after costs', 'rise': 'Hit rate', 'barrier': 'Return after costs',
               'size': 'Prediction error'}
SERVED_BLOCKS_NOT_YET = ['Wins and losses', 'Time to outcome', 'Predicted vs actual', 'Error by size']

# Base rate for thesis 1's question over TEST_PERIOD (R3-06). A pre-run base rate is not served: tag 'wire'.
BASE_RATE_T1 = dict(value=50.2, label='Beat SPY over 10 trading days, all test days', avail='wire')

# Terms (R3-10): "family" = the named groups (Momentum, Volatility, Volume, Value, Quality, Growth).
# Correlation clusters are "look-alikes": "33 look-alike groups at 0.70".
# Feature Lab counts (R3-07): 140 features in the store; 9 price extras are not in the store and are not counted.

# Orchestrator decisions on the round-3 critic's founder questions (reversible; recommendation taken):
# D1 family hues: scoped exception "Lab family hues on rings, dots and chart lines only" goes into design-system.md.
# D2 v1 Models page has NO tab row; Panels and Ratings vs models are tagged links/sections until they have a backend.
#    Feature Lab tab row = Catalogue · Sets (Dossier opens from a row). FeaturesLater stays a canvas board, not a route.
# D3 luck statistics stay 'locked' (drawn for the internal plan) until counsel clears them.
# Runs index (R3-11): the heavier account has its OWN thesis names, never the founder's theses.
# Runs index default = the largest job; no "All jobs" list (R3-02). A job-less view shows per-job counts only.
# Runs list, recent runs across theses: 'wire' (no GET /runs yet). Run daily, paper, live: 'wire'.

# Fable decisions (analysis/r4/N-decisions.md), applied to the design:
# - size job: 'wire' (no served blocks; ridge runs list under their sentence's job until then).
# - Rotation is NOT a universe kind: it is a rule of the Rank stocks job ("hold the top N"), 'decide'.
ROTATION = dict(job='rank', name='Hold the top N', example='Rotate among my list', avail='decide')
# - Watchlist / sector / ETF-only / country resolve to today's tickers; rule universes carry the limit
#   "Today's members only". Run-size meter in stock-years.
UNIVERSE_LIMIT = "Today's members only"
