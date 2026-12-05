/**
 * finance-backend `docs/model-lab-capabilities.v1.json` at commit 483d953 (branch wt/be-c),
 * copied as served: the served payload for a viewer on the `internal` plan.
 * The backend file is the source of truth; this copy is never sent. Re-copy it whenever the export changes:
 *   git -C <finance-backend> show <commit>:docs/model-lab-capabilities.v1.json, pasted after `= ` below.
 */
export const CAPABILITIES_V1: unknown = {
  "constraints": [
    {
      "availability": null,
      "effect": "block",
      "message": "Ridge predicts a return, so it cannot test a gain before a loss.",
      "reason_code": "invalid",
      "setting": "model",
      "values": [
        "ridge"
      ],
      "when": [
        {
          "label": [
            "barrier"
          ]
        }
      ]
    },
    {
      "availability": {
        "reason": "Scaling with confidence works only with a probability model for now.",
        "state": "not_yet"
      },
      "effect": "block",
      "message": "Scaling with confidence works only with a probability model for now.",
      "reason_code": "not_available",
      "setting": "sizing",
      "values": [
        "conviction"
      ],
      "when": [
        {
          "label": [
            "barrier"
          ]
        },
        {
          "model": [
            "ridge"
          ]
        }
      ]
    },
    {
      "availability": null,
      "effect": "adjust",
      "message": "Staying in until confidence drops applies only to probability models; it is off here.",
      "reason_code": "adjusted",
      "setting": "exitgap",
      "values": null,
      "when": [
        {
          "exitgap_below_conf": [
            true
          ],
          "label": [
            "barrier"
          ]
        },
        {
          "exitgap_below_conf": [
            true
          ],
          "model": [
            "ridge"
          ]
        }
      ]
    },
    {
      "availability": {
        "reason": "Beating cash needs an interest rate the data does not have yet.",
        "state": "not_yet"
      },
      "effect": "block",
      "message": "Beating cash needs an interest rate the data does not have yet.",
      "reason_code": "not_available",
      "setting": "bench",
      "values": [
        "cash"
      ],
      "when": [
        {
          "label": [
            "outperform"
          ]
        }
      ]
    },
    {
      "availability": null,
      "effect": "adjust",
      "message": "The placebo checks run only on a test of one variant for now.",
      "reason_code": "adjusted",
      "setting": "rigor",
      "values": [
        "thorough"
      ],
      "when": [
        {
          "variants_above": [
            1
          ]
        }
      ]
    }
  ],
  "example": false,
  "features": {
    "base_columns": [
      "daily_return",
      "log_return"
    ],
    "catalogue": null,
    "choose_columns": {
      "reason": "Runs take whole families for now; choosing single measures is not available yet.",
      "state": "not_yet"
    },
    "families": [
      {
        "availability": {
          "reason": null,
          "state": "available"
        },
        "columns": [
          "ret_5d",
          "ret_10d",
          "ret_20d",
          "dist_sma_200",
          "slope_sma_200_20",
          "rsi_14"
        ],
        "id": "Momentum",
        "table": "feature_store.technical_features_daily"
      },
      {
        "availability": {
          "reason": "Quality measures are not built yet.",
          "state": "not_yet"
        },
        "columns": [],
        "id": "Quality",
        "table": null
      },
      {
        "availability": {
          "reason": "Value measures are not in the research dataset yet.",
          "state": "needs_data"
        },
        "columns": [],
        "id": "Value",
        "table": "feature_store.market_metric_observations"
      },
      {
        "availability": {
          "reason": null,
          "state": "available"
        },
        "columns": [
          "rolling_vol_20",
          "rolling_vol_60",
          "atr_norm_14",
          "bb_width_20_2"
        ],
        "id": "Volatility",
        "table": "feature_store.technical_features_daily"
      },
      {
        "availability": {
          "reason": null,
          "state": "available"
        },
        "columns": [
          "relative_volume_20",
          "adv_20"
        ],
        "id": "Liquidity",
        "table": "feature_store.technical_features_daily"
      },
      {
        "availability": {
          "reason": "Growth measures are not in the research dataset yet.",
          "state": "needs_data"
        },
        "columns": [],
        "id": "Growth",
        "table": "source_cache.fundamentals"
      }
    ],
    "runnable_columns": [
      "daily_return",
      "log_return",
      "ret_5d",
      "ret_10d",
      "ret_20d",
      "dist_sma_200",
      "slope_sma_200_20",
      "rsi_14",
      "rolling_vol_20",
      "rolling_vol_60",
      "atr_norm_14",
      "bb_width_20_2",
      "relative_volume_20",
      "adv_20"
    ]
  },
  "jobs": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "derived_from": {
        "field": "sentence.does",
        "value": "outperform"
      },
      "id": "beat",
      "name": "Beat a benchmark",
      "question": "Will it do better than the benchmark?",
      "result_blocks": [
        "outcome.headline",
        "outcome.equity",
        "outcome.periods",
        "outcome.drawdowns",
        "outcome.named_episodes",
        "tradability.costs",
        "tradability.stress",
        "context.regimes",
        "prediction.calibration",
        "why.importance",
        "data.folds",
        "data.timing",
        "honesty.leakage_audit",
        "honesty.seed_variance",
        "honesty.hold_out",
        "honesty.checks",
        "honesty.envelope",
        "honesty.intervals",
        "honesty.chance_line",
        "honesty.check_families",
        "honesty.set_results"
      ],
      "task_type": "direction"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "derived_from": {
        "field": "sentence.does",
        "value": "rise"
      },
      "id": "rise",
      "name": "Go up",
      "question": "Will it rise?",
      "result_blocks": [
        "outcome.headline",
        "outcome.equity",
        "outcome.periods",
        "outcome.drawdowns",
        "outcome.named_episodes",
        "tradability.costs",
        "tradability.stress",
        "context.regimes",
        "context.benchmarks",
        "prediction.calibration",
        "why.importance",
        "data.folds",
        "data.timing",
        "honesty.leakage_audit",
        "honesty.seed_variance",
        "honesty.hold_out",
        "honesty.checks",
        "honesty.envelope",
        "honesty.intervals",
        "honesty.chance_line",
        "honesty.check_families",
        "honesty.set_results"
      ],
      "task_type": "direction"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "derived_from": {
        "field": "sentence.does",
        "value": "barrier"
      },
      "id": "barrier",
      "name": "Gain before loss",
      "question": "Will it gain X before losing Y?",
      "result_blocks": [
        "outcome.headline",
        "outcome.wins_losses",
        "outcome.time_to_outcome",
        "outcome.equity",
        "outcome.periods",
        "outcome.drawdowns",
        "outcome.named_episodes",
        "tradability.costs",
        "tradability.stress",
        "context.regimes",
        "context.benchmarks",
        "why.importance",
        "data.folds",
        "data.timing",
        "honesty.leakage_audit",
        "honesty.seed_variance",
        "honesty.hold_out",
        "honesty.checks",
        "honesty.envelope",
        "honesty.intervals",
        "honesty.chance_line",
        "honesty.check_families",
        "honesty.set_results"
      ],
      "task_type": "direction"
    },
    {
      "availability": {
        "reason": "Its own report (predicted against actual) is not built yet. Ridge runs today as a model choice inside Beat a benchmark and Go up.",
        "state": "not_yet"
      },
      "derived_from": null,
      "id": "size",
      "name": "How much it moves",
      "question": "How far will it move?",
      "result_blocks": [
        "prediction.predicted_vs_actual",
        "prediction.error_by_size"
      ],
      "task_type": "expected_return"
    },
    {
      "availability": {
        "reason": "The severe-fall target and its report are not built yet.",
        "state": "not_yet"
      },
      "derived_from": null,
      "id": "crash",
      "name": "Warn of severe falls",
      "question": "Will it fall 20% or more?",
      "result_blocks": [
        "risk_event.falls_caught",
        "risk_event.false_alarms",
        "risk_event.warning_time"
      ],
      "task_type": "risk_event"
    },
    {
      "availability": {
        "reason": "The swing target and its report are not built yet.",
        "state": "not_yet"
      },
      "derived_from": null,
      "id": "risk",
      "name": "Measure risk",
      "question": "Will it swing more than usual?",
      "result_blocks": [
        "risk_event.calibration"
      ],
      "task_type": "risk_event"
    },
    {
      "availability": {
        "reason": "Ranking targets and their report are not built yet. Holding the top N (rotation) is a rule of this job and waits for a decision.",
        "state": "not_yet"
      },
      "derived_from": null,
      "id": "rank",
      "name": "Rank stocks",
      "question": "Which stocks lead?",
      "result_blocks": [
        "ranking.top_vs_bottom",
        "ranking.rank_ic",
        "ranking.turnover"
      ],
      "task_type": "ranking"
    },
    {
      "availability": {
        "reason": "Built, and switched off until it is approved.",
        "state": "not_yet"
      },
      "derived_from": {
        "field": "kind",
        "value": "signal_test"
      },
      "id": "signal",
      "name": "Test one signal",
      "question": "Does this feature come before returns?",
      "result_blocks": [
        "signal.result"
      ],
      "task_type": null
    },
    {
      "availability": {
        "reason": "Our scores are not in the research data with their dated history.",
        "state": "needs_data"
      },
      "derived_from": null,
      "id": "rating",
      "name": "Test our ratings",
      "question": "Do our scores predict returns?",
      "result_blocks": [],
      "task_type": null
    },
    {
      "availability": {
        "reason": "Needs a definition of the fall and the bounce.",
        "state": "needs_decision"
      },
      "derived_from": null,
      "id": "rebound",
      "name": "Catch rebounds",
      "question": "Will it bounce after a fall?",
      "result_blocks": [],
      "task_type": "direction"
    },
    {
      "availability": {
        "reason": "No definition of fair value yet, and no dated fundamentals.",
        "state": "needs_decision"
      },
      "derived_from": null,
      "id": "fair",
      "name": "Fair value",
      "question": "Is the price above fair value?",
      "result_blocks": [],
      "task_type": null
    }
  ],
  "limits": {
    "history_years": {
      "max": 10,
      "min": 1
    },
    "max_assets": 100,
    "max_model_setting_values": 8,
    "max_values": 8,
    "max_variants": 64,
    "min_assets": 1,
    "min_price_rows": 252,
    "run": {
      "compressed_bytes": 536870912,
      "rows": 10000000,
      "shards": 2000
    },
    "symbol_years": {
      "estimate": true,
      "exact": "The quote gives the exact size; rows and bytes can bind first.",
      "limit": 662,
      "shards_per_symbol_year": 3
    }
  },
  "result_blocks": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "variants[].net_return",
        "variants[].excess_points",
        "variants[].sharpe",
        "variants[].hit_rate"
      ],
      "id": "outcome.headline",
      "plan": null,
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "series"
      ],
      "id": "outcome.equity",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "monthly",
        "calendar_years"
      ],
      "id": "outcome.periods",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "drawdown_episodes"
      ],
      "id": "outcome.drawdowns",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "named_episodes"
      ],
      "id": "outcome.named_episodes",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "cost_grid"
      ],
      "id": "tradability.costs",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "stress"
      ],
      "id": "tradability.stress",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "regimes"
      ],
      "id": "context.regimes",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "benchmarks"
      ],
      "id": "context.benchmarks",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "prediction"
      ],
      "id": "prediction.calibration",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "importance"
      ],
      "id": "why.importance",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "folds",
        "fold_metrics",
        "training_rows",
        "rows_by_filter"
      ],
      "id": "data.folds",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "timing"
      ],
      "id": "data.timing",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "leakage_audit"
      ],
      "id": "honesty.leakage_audit",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": "Refitting with other seeds needs its cost approved first.",
        "state": "needs_decision"
      },
      "fields": [
        "seed_variance"
      ],
      "id": "honesty.seed_variance",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "hold_out"
      ],
      "id": "honesty.hold_out",
      "plan": null,
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "variants[].checks"
      ],
      "id": "honesty.checks",
      "plan": "internal",
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "envelope",
        "variants[].envelope"
      ],
      "id": "honesty.envelope",
      "plan": "internal",
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "intervals"
      ],
      "id": "honesty.intervals",
      "plan": "internal",
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "chance_line"
      ],
      "id": "honesty.chance_line",
      "plan": "internal",
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "check_families"
      ],
      "id": "honesty.check_families",
      "plan": "internal",
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "set_results"
      ],
      "id": "honesty.set_results",
      "plan": "internal",
      "surface": "results"
    },
    {
      "availability": {
        "reason": "Built, and switched off until it is approved.",
        "state": "not_yet"
      },
      "fields": [
        "signal"
      ],
      "id": "signal.result",
      "plan": null,
      "surface": "results"
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "outcome.wins_losses",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "outcome.time_to_outcome",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "prediction.predicted_vs_actual",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "prediction.error_by_size",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.falls_caught",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.false_alarms",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.warning_time",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.calibration",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "ranking.top_vs_bottom",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "ranking.rank_ic",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "ranking.turnover",
      "plan": null,
      "surface": null
    }
  ],
  "schema": "vesconte.model-lab.capabilities",
  "sections": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "job",
      "label": "Job",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "outperform"
          ],
          "draft": "values.label",
          "id": "label",
          "kind": "choice",
          "label": "What counts as success",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": "sentence.does",
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "rise",
              "label": "Price is higher after the hold",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "outperform",
              "label": "Beats the benchmark",
              "note": null
            },
            {
              "availability": {
                "reason": "How \"falls less\" is measured is not decided yet.",
                "state": "needs_decision"
              },
              "id": "fall-less",
              "label": "Falls less than the benchmark",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "barrier",
              "label": "Gains before it loses",
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "stocks",
      "label": "Stocks",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [],
          "draft": "assets",
          "id": "universe",
          "kind": "universe",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "ref": "universes",
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            3
          ],
          "draft": "values.history",
          "id": "history",
          "kind": "number",
          "label": "How much history",
          "max": 10,
          "max_values": 1,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": false,
          "unit": "years"
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "target",
      "label": "Target",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            10
          ],
          "draft": "values.horizon",
          "id": "horizon",
          "kind": "number",
          "label": "Over how long",
          "max": 120,
          "max_values": 8,
          "min": 1,
          "mirrors": "sentence.horizons",
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": [
            {
              "label": [
                "barrier"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.gain",
          "id": "gain",
          "kind": "number",
          "label": "Target gain",
          "max": 50,
          "max_values": 8,
          "min": 1,
          "mirrors": "sentence.gains",
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": [
            {
              "label": [
                "barrier"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            3
          ],
          "draft": "values.loss",
          "id": "loss",
          "kind": "number",
          "label": "Stop-loss",
          "max": 50,
          "max_values": 8,
          "min": 1,
          "mirrors": "sentence.losses",
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "market"
          ],
          "draft": "values.bench",
          "id": "bench",
          "kind": "choice",
          "label": "Benchmark",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": "sentence.benchmark",
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "market",
              "label": "The market",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "big-tech",
              "label": "Big tech",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "total-market",
              "label": "The total market",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "small-caps",
              "label": "Small caps",
              "note": null
            },
            {
              "availability": {
                "reason": "A benchmark made of several stocks is not available yet.",
                "state": "not_yet"
              },
              "id": "peers",
              "label": "The rest of my list",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "cash",
              "label": "Cash",
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "features",
      "label": "Features",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "sentence.who",
          "id": "who",
          "kind": "choice",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "momentum",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "lowvol",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Value measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "value",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Quality measures are not built yet.",
                "state": "not_yet"
              },
              "id": "quality",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Growth measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "growth",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "liquid",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "\"Companies just after earnings\" needs a column the data does not have yet.",
                "state": "not_yet"
              },
              "id": "earnings",
              "label": null,
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [],
          "draft": "families",
          "id": "families",
          "kind": "list",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "Momentum",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Quality measures are not built yet.",
                "state": "not_yet"
              },
              "id": "Quality",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Value measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "Value",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "Volatility",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "Liquidity",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Growth measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "Growth",
              "label": null,
              "note": null
            }
          ],
          "ref": "features",
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            1
          ],
          "draft": "values.lag",
          "id": "lag",
          "kind": "number",
          "label": "Delay before a signal is usable",
          "max": 5,
          "max_values": 1,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": false,
          "unit": "days"
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "model",
      "label": "Model",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "gbm"
          ],
          "draft": "values.model",
          "id": "model",
          "kind": "choice",
          "label": "Model",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "logit",
              "label": "Logistic regression",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "ridge",
              "label": "Ridge regression",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "knn",
              "label": "Nearest neighbours",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "svm",
              "label": "Support vector machine",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "forest",
              "label": "Random forest",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "gbm",
              "label": "Gradient boosting",
              "note": null
            }
          ],
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            504
          ],
          "draft": "values.train",
          "id": "train",
          "kind": "number",
          "label": "Learning window",
          "max": 2520,
          "max_values": 8,
          "min": 60,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            63
          ],
          "draft": "values.test",
          "id": "test",
          "kind": "number",
          "label": "Test period length",
          "max": 252,
          "max_values": 8,
          "min": 5,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.embargo",
          "id": "embargo",
          "kind": "number",
          "label": "Gap between learning and testing",
          "max": 60,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            1
          ],
          "draft": "values.alpha",
          "id": "alpha",
          "kind": "number",
          "label": "Regularisation strength",
          "max": 1000,
          "max_values": 8,
          "min": 0.001,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": ""
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            300
          ],
          "draft": "values.trees",
          "id": "trees",
          "kind": "number",
          "label": "Number of trees",
          "max": 2000,
          "max_values": 8,
          "min": 10,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": ""
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "none"
          ],
          "draft": "values.calib",
          "id": "calib",
          "kind": "choice",
          "label": "Calibrate probabilities",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "none",
              "label": "No",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "sigmoid",
              "label": "Sigmoid",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "isotonic",
              "label": "Isotonic",
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "hyper",
          "id": "hyper",
          "kind": "settings_catalogue",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "ref": "settings_catalogue",
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "rules",
      "label": "Rules",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "any"
          ],
          "draft": "values.regime",
          "id": "regime",
          "kind": "choice",
          "label": "Only act when",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": "sentence.condition",
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "any",
              "label": "In any conditions",
              "note": null
            },
            {
              "availability": {
                "reason": "This market condition is not built yet.",
                "state": "not_yet"
              },
              "id": "falling",
              "label": "When the market is falling",
              "note": null
            },
            {
              "availability": {
                "reason": "This market condition is not built yet.",
                "state": "not_yet"
              },
              "id": "rising",
              "label": "When the market is rising",
              "note": null
            },
            {
              "availability": {
                "reason": "This market condition is not built yet.",
                "state": "not_yet"
              },
              "id": "pullback",
              "label": "After a pullback",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "calm",
              "label": "In calm markets",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "volatile",
              "label": "When volatility is high",
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            55
          ],
          "draft": "values.conf",
          "id": "conf",
          "kind": "number",
          "label": "How sure before acting",
          "max": 95,
          "max_values": 8,
          "min": 50,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            50
          ],
          "draft": "values.exitgap",
          "id": "exitgap",
          "kind": "number",
          "label": "Stay in until confidence falls below",
          "max": 90,
          "max_values": 8,
          "min": 40,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.smooth",
          "id": "smooth",
          "kind": "number",
          "label": "Smooth the signal over",
          "max": 60,
          "max_values": 8,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            0
          ],
          "draft": "values.minhold",
          "id": "minhold",
          "kind": "number",
          "label": "Minimum days to hold",
          "max": 60,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            0
          ],
          "draft": "values.cool",
          "id": "cool",
          "kind": "number",
          "label": "Cool-off after selling",
          "max": 30,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "ignore"
          ],
          "draft": "values.decay",
          "id": "decay",
          "kind": "choice",
          "label": "If the model is fading",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "ignore",
              "label": "Ignore it",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "reduce",
              "label": "Halve the position",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "suppress",
              "label": "Stand aside",
              "note": null
            }
          ],
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "constant"
          ],
          "draft": "values.sizing",
          "id": "sizing",
          "kind": "choice",
          "label": "Position size",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "constant",
              "label": "Fixed",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "conviction",
              "label": "Scale with confidence",
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            100
          ],
          "draft": "values.maxexp",
          "id": "maxexp",
          "kind": "number",
          "label": "Maximum invested",
          "max": 100,
          "max_values": 8,
          "min": 10,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "target"
          ],
          "draft": "values.pmode",
          "id": "pmode",
          "kind": "choice",
          "label": "How stocks share the portfolio",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "target",
              "label": "Follow signal sizes",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "equal",
              "label": "Equal weight",
              "note": null
            }
          ],
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.cost",
          "id": "cost",
          "kind": "number",
          "label": "Trading cost",
          "max": 100,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "bps"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            2
          ],
          "draft": "values.slip",
          "id": "slip",
          "kind": "number",
          "label": "Slippage",
          "max": 100,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": true,
          "unit": "bps"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "next_close"
          ],
          "draft": "values.exec",
          "id": "exec",
          "kind": "choice",
          "label": "When trades happen",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "signal_close",
              "label": "Same close",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "next_close",
              "label": "Next close",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "next_open",
              "label": "Next open",
              "note": null
            }
          ],
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "scale"
          ],
          "draft": "values.cash",
          "id": "cash",
          "kind": "choice",
          "label": "If cash runs short",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "scale",
              "label": "Scale positions down",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "reject",
              "label": "Fail the test",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "margin",
              "label": "Allow margin",
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "review",
      "label": "Review",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "rigor",
          "id": "rigor",
          "kind": "choice",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "quick",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "standard",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "thorough",
              "label": null,
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "holdout.months",
          "id": "holdout",
          "kind": "number",
          "label": null,
          "max": 36,
          "max_values": 1,
          "min": 12,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": false,
          "unit": "months"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "diagnostics",
          "id": "diagnostics",
          "kind": "flags",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "scout",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "decay",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "robust",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "lookahead",
              "label": null,
              "note": null
            }
          ],
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": "Reusing an earlier trained model is not available yet.",
            "state": "not_yet"
          },
          "default": null,
          "draft": "reuse_test_id",
          "id": "reuse_test_id",
          "kind": "reference",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": "Selecting candidates is not available yet.",
            "state": "not_yet"
          },
          "default": false,
          "draft": "register_candidate",
          "id": "register_candidate",
          "kind": "boolean",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "sweep": false,
          "unit": null
        }
      ]
    }
  ],
  "settings_catalogue": {
    "enabled": true,
    "route": "/v1/model-lab/settings",
    "sha256": "703977efafd62d1e39ac5aef4286cc0878c01daa4db165773b4135950a597ffa",
    "version": 1
  },
  "universes": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "one",
      "limit": null,
      "max_assets": 1,
      "membership": "chosen"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "list",
      "limit": null,
      "max_assets": 100,
      "membership": "chosen"
    },
    {
      "availability": {
        "reason": "Running on your watchlist is not wired yet.",
        "state": "not_yet"
      },
      "draft_universe": "picks",
      "kind": "watchlist",
      "limit": null,
      "max_assets": 100,
      "membership": "chosen"
    },
    {
      "availability": {
        "reason": "Choosing stocks by sector is not wired yet.",
        "state": "not_yet"
      },
      "draft_universe": "picks",
      "kind": "sector",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    },
    {
      "availability": {
        "reason": "Choosing every ETF in the research data is not wired yet. ETFs typed by hand run as a list.",
        "state": "not_yet"
      },
      "draft_universe": "picks",
      "kind": "etf",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    },
    {
      "availability": {
        "reason": "Choosing stocks by country is not wired yet.",
        "state": "not_yet"
      },
      "draft_universe": "picks",
      "kind": "country",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    },
    {
      "availability": {
        "reason": "Every stock at once needs higher run limits, dated membership and a ranking job.",
        "state": "needs_decision"
      },
      "draft_universe": "picks",
      "kind": "platform",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    }
  ],
  "version": 1,
  "viewer": {
    "plan": "internal"
  },
  "vocabulary": {
    "availability": [
      "available",
      "not_yet",
      "needs_data",
      "needs_decision",
      "locked_plan"
    ]
  }
}
