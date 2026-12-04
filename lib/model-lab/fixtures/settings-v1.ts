/**
 * finance-backend `configs/model-lab-settings/v1.json` (merge f9efe12, #184), copied as served for the
 * fixture source and the composer tests. The platform's file is the source of truth; this copy is never sent.
 */
export const SETTINGS_V1 = {
  "schema": "vesconte.model-lab.settings",
  "version": 1,
  "libraries": {
    "python": "3.12",
    "scikit-learn": "1.9.1",
    "xgboost": "3.4.1"
  },
  "max_values": 8,
  "sections": [
    {
      "stage": "training",
      "target": "ml_lab.config.model.params",
      "draft_block": "hyper",
      "models": {
        "logit": {
          "label": "Logistic regression",
          "ml_lab_type": "logistic_regression",
          "tasks": [
            "binary",
            "multiclass"
          ],
          "settings": [
            {
              "id": "class_weight",
              "key": "class_weight",
              "label": "Class weights",
              "hint": "Balanced weighs the rarer outcome up.",
              "kind": "choice",
              "options": [
                {
                  "id": "none",
                  "label": "Equal",
                  "library": null
                },
                {
                  "id": "balanced",
                  "label": "Balanced",
                  "library": "balanced"
                }
              ],
              "default": "none"
            },
            {
              "id": "fit_intercept",
              "key": "fit_intercept",
              "label": "Fit an intercept",
              "hint": "Off forces the score through zero.",
              "kind": "choice",
              "options": [
                {
                  "id": "yes",
                  "label": "Yes",
                  "library": true
                },
                {
                  "id": "no",
                  "label": "No",
                  "library": false
                }
              ],
              "default": "yes"
            }
          ]
        },
        "ridge": {
          "label": "Ridge regression",
          "ml_lab_type": "ridge_regression",
          "tasks": [
            "regression"
          ],
          "settings": [
            {
              "id": "fit_intercept",
              "key": "fit_intercept",
              "label": "Fit an intercept",
              "hint": "Off forces the prediction through zero.",
              "kind": "choice",
              "options": [
                {
                  "id": "yes",
                  "label": "Yes",
                  "library": true
                },
                {
                  "id": "no",
                  "label": "No",
                  "library": false
                }
              ],
              "default": "yes"
            }
          ]
        },
        "knn": {
          "label": "Nearest neighbours",
          "ml_lab_type": "knn_classifier",
          "tasks": [
            "binary",
            "multiclass"
          ],
          "settings": [
            {
              "id": "n_neighbors",
              "key": "n_neighbors",
              "label": "Neighbours",
              "hint": "How many past rows vote on each prediction.",
              "kind": "integer",
              "min": 1,
              "max": 500,
              "step": 1,
              "scale": "log",
              "default": 5
            },
            {
              "id": "weights",
              "key": "weights",
              "label": "Vote weights",
              "hint": "Distance lets nearer rows count more.",
              "kind": "choice",
              "options": [
                {
                  "id": "uniform",
                  "label": "Equal",
                  "library": "uniform"
                },
                {
                  "id": "distance",
                  "label": "By distance",
                  "library": "distance"
                }
              ],
              "default": "uniform"
            },
            {
              "id": "p",
              "key": "p",
              "label": "Distance power",
              "hint": "1 is city-block distance, 2 is straight-line.",
              "kind": "integer",
              "min": 1,
              "max": 2,
              "step": 1,
              "scale": "linear",
              "default": 2
            }
          ]
        },
        "svm": {
          "label": "Support vector machine",
          "ml_lab_type": "svm_classifier",
          "tasks": [
            "binary",
            "multiclass"
          ],
          "settings": [
            {
              "id": "C",
              "key": "C",
              "label": "Penalty (C)",
              "hint": "Lower values allow more errors and a smoother boundary.",
              "kind": "number",
              "min": 0.001,
              "max": 1000,
              "step": 0.001,
              "scale": "log",
              "default": 1
            },
            {
              "id": "kernel",
              "key": "kernel",
              "label": "Kernel",
              "hint": "The shape of the boundary.",
              "kind": "choice",
              "options": [
                {
                  "id": "rbf",
                  "label": "Radial",
                  "library": "rbf"
                },
                {
                  "id": "linear",
                  "label": "Linear",
                  "library": "linear"
                },
                {
                  "id": "poly",
                  "label": "Polynomial",
                  "library": "poly"
                },
                {
                  "id": "sigmoid",
                  "label": "Sigmoid",
                  "library": "sigmoid"
                }
              ],
              "default": "rbf"
            },
            {
              "id": "gamma",
              "key": "gamma",
              "label": "Kernel width (gamma)",
              "hint": "How far one row reaches. 0 uses the library's scale rule.",
              "kind": "number",
              "min": 0,
              "max": 100,
              "step": 0.001,
              "scale": "linear",
              "default": 0,
              "special": {
                "value": 0,
                "library": "scale",
                "label": "Scale rule"
              },
              "when": {
                "kernel": [
                  "rbf",
                  "poly",
                  "sigmoid"
                ]
              }
            },
            {
              "id": "degree",
              "key": "degree",
              "label": "Polynomial degree",
              "hint": "Only for the polynomial kernel.",
              "kind": "integer",
              "min": 1,
              "max": 6,
              "step": 1,
              "scale": "linear",
              "default": 3,
              "when": {
                "kernel": [
                  "poly"
                ]
              }
            },
            {
              "id": "coef0",
              "key": "coef0",
              "label": "Kernel offset",
              "hint": "Only for polynomial and sigmoid kernels.",
              "kind": "number",
              "min": -10,
              "max": 10,
              "step": 0.01,
              "scale": "linear",
              "default": 0,
              "when": {
                "kernel": [
                  "poly",
                  "sigmoid"
                ]
              }
            },
            {
              "id": "class_weight",
              "key": "class_weight",
              "label": "Class weights",
              "hint": "Balanced weighs the rarer outcome up.",
              "kind": "choice",
              "options": [
                {
                  "id": "none",
                  "label": "Equal",
                  "library": null
                },
                {
                  "id": "balanced",
                  "label": "Balanced",
                  "library": "balanced"
                }
              ],
              "default": "none"
            }
          ]
        },
        "forest": {
          "label": "Random forest",
          "ml_lab_type": "random_forest_classifier",
          "tasks": [
            "binary",
            "multiclass"
          ],
          "settings": [
            {
              "id": "max_depth",
              "key": "max_depth",
              "label": "Maximum depth",
              "hint": "How many splits a tree may stack. 0 is no limit.",
              "kind": "integer",
              "min": 0,
              "max": 64,
              "step": 1,
              "scale": "linear",
              "default": 0,
              "special": {
                "value": 0,
                "library": null,
                "label": "No limit"
              }
            },
            {
              "id": "min_samples_leaf",
              "key": "min_samples_leaf",
              "label": "Rows per leaf",
              "hint": "The fewest rows a leaf may hold.",
              "kind": "integer",
              "min": 1,
              "max": 500,
              "step": 1,
              "scale": "log",
              "default": 1
            },
            {
              "id": "min_samples_split",
              "key": "min_samples_split",
              "label": "Rows to split",
              "hint": "The fewest rows a node needs before it splits.",
              "kind": "integer",
              "min": 2,
              "max": 500,
              "step": 1,
              "scale": "log",
              "default": 2
            },
            {
              "id": "max_features",
              "key": "max_features",
              "label": "Inputs per split",
              "hint": "How many inputs each split may look at.",
              "kind": "choice",
              "options": [
                {
                  "id": "sqrt",
                  "label": "Square root",
                  "library": "sqrt"
                },
                {
                  "id": "log2",
                  "label": "Log2",
                  "library": "log2"
                },
                {
                  "id": "all",
                  "label": "All",
                  "library": 1.0
                }
              ],
              "default": "sqrt"
            },
            {
              "id": "max_samples",
              "key": "max_samples",
              "label": "Rows per tree",
              "hint": "The share of rows each tree draws.",
              "kind": "number",
              "min": 0.1,
              "max": 1,
              "step": 0.01,
              "scale": "linear",
              "default": 1
            },
            {
              "id": "criterion",
              "key": "criterion",
              "label": "Split rule",
              "hint": "How a split is scored.",
              "kind": "choice",
              "options": [
                {
                  "id": "gini",
                  "label": "Gini",
                  "library": "gini"
                },
                {
                  "id": "entropy",
                  "label": "Entropy",
                  "library": "entropy"
                },
                {
                  "id": "log_loss",
                  "label": "Log loss",
                  "library": "log_loss"
                }
              ],
              "default": "gini"
            },
            {
              "id": "class_weight",
              "key": "class_weight",
              "label": "Class weights",
              "hint": "Balanced weighs the rarer outcome up.",
              "kind": "choice",
              "options": [
                {
                  "id": "none",
                  "label": "Equal",
                  "library": null
                },
                {
                  "id": "balanced",
                  "label": "Balanced",
                  "library": "balanced"
                },
                {
                  "id": "balanced_subsample",
                  "label": "Balanced per tree",
                  "library": "balanced_subsample"
                }
              ],
              "default": "none"
            },
            {
              "id": "ccp_alpha",
              "key": "ccp_alpha",
              "label": "Pruning",
              "hint": "Higher values cut back branches that add little.",
              "kind": "number",
              "min": 0,
              "max": 1,
              "step": 0.0001,
              "scale": "linear",
              "default": 0
            }
          ]
        },
        "gbm": {
          "label": "Gradient boosting",
          "ml_lab_type": "xgboost_classifier",
          "tasks": [
            "binary",
            "multiclass"
          ],
          "settings": [
            {
              "id": "max_depth",
              "key": "max_depth",
              "label": "Maximum depth",
              "hint": "How many splits a tree may stack.",
              "kind": "integer",
              "min": 1,
              "max": 16,
              "step": 1,
              "scale": "linear",
              "default": 6
            },
            {
              "id": "learning_rate",
              "key": "learning_rate",
              "label": "Learning rate",
              "hint": "How much each tree corrects the last.",
              "kind": "number",
              "min": 0.001,
              "max": 1,
              "step": 0.001,
              "scale": "log",
              "default": 0.3
            },
            {
              "id": "subsample",
              "key": "subsample",
              "label": "Rows per tree",
              "hint": "The share of rows each tree draws.",
              "kind": "number",
              "min": 0.1,
              "max": 1,
              "step": 0.01,
              "scale": "linear",
              "default": 1
            },
            {
              "id": "colsample_bytree",
              "key": "colsample_bytree",
              "label": "Inputs per tree",
              "hint": "The share of inputs each tree draws.",
              "kind": "number",
              "min": 0.1,
              "max": 1,
              "step": 0.01,
              "scale": "linear",
              "default": 1
            },
            {
              "id": "min_child_weight",
              "key": "min_child_weight",
              "label": "Minimum leaf weight",
              "hint": "Higher values need more rows in each leaf.",
              "kind": "number",
              "min": 0,
              "max": 100,
              "step": 0.1,
              "scale": "linear",
              "default": 1
            },
            {
              "id": "gamma",
              "key": "gamma",
              "label": "Minimum split gain",
              "hint": "A split must improve the loss by at least this.",
              "kind": "number",
              "min": 0,
              "max": 100,
              "step": 0.01,
              "scale": "linear",
              "default": 0
            },
            {
              "id": "reg_lambda",
              "key": "reg_lambda",
              "label": "L2 penalty",
              "hint": "Pulls leaf values towards zero.",
              "kind": "number",
              "min": 0,
              "max": 1000,
              "step": 0.01,
              "scale": "linear",
              "default": 1
            },
            {
              "id": "reg_alpha",
              "key": "reg_alpha",
              "label": "L1 penalty",
              "hint": "Sets small leaf values to zero.",
              "kind": "number",
              "min": 0,
              "max": 1000,
              "step": 0.01,
              "scale": "linear",
              "default": 0
            },
            {
              "id": "scale_pos_weight",
              "key": "scale_pos_weight",
              "label": "Weight of rises",
              "hint": "Weighs the positive outcome up or down.",
              "kind": "number",
              "min": 0.01,
              "max": 100,
              "step": 0.01,
              "scale": "log",
              "default": 1
            }
          ]
        }
      },
      "presets": [
        {
          "id": "standard",
          "label": "Standard",
          "reason": "The libraries' defaults, with 300 trees and regularisation 1: every run before presets compiled to this job.",
          "models": {
            "logit": {
              "values": {}
            },
            "ridge": {
              "values": {}
            },
            "knn": {
              "values": {}
            },
            "svm": {
              "values": {}
            },
            "forest": {
              "values": {}
            },
            "gbm": {
              "values": {}
            }
          }
        },
        {
          "id": "prudent",
          "label": "Prudent for few rows",
          "reason": "Fixed on 04/12/2026, before any result was read (ENG-346). Each model keeps less of each training row.",
          "models": {
            "logit": {
              "values": {},
              "reason": "Its only capacity control is the regularisation strength, which the composer sets directly. The preset changes nothing, so that field keeps its meaning."
            },
            "ridge": {
              "values": {},
              "reason": "As logistic regression: the regularisation strength is set directly; the preset changes nothing."
            },
            "knn": {
              "values": {
                "n_neighbors": 25
              },
              "reason": "With k = 5 each prediction is the vote of five rows, most of them neighbouring days of the same stock. k = 25 is about the square root of the rows of a default window with a few stocks, and odd, so a vote cannot tie."
            },
            "svm": {
              "values": {
                "C": 0.25
              },
              "reason": "C = 0.25 allows more margin errors than the default 1, so the boundary follows fewer single rows."
            },
            "forest": {
              "values": {
                "max_depth": 6,
                "min_samples_leaf": 20,
                "max_samples": 0.7
              },
              "reason": "Unlimited trees grow to one row per leaf and memorise a few hundred rows. Depth 6 and at least 20 rows per leaf (about 6% of ~340) keep each leaf an average; each tree draws 70% of the rows, so the trees differ more."
            },
            "gbm": {
              "values": {
                "max_depth": 3,
                "learning_rate": 0.05,
                "subsample": 0.8,
                "colsample_bytree": 0.8,
                "min_child_weight": 5,
                "reg_lambda": 5
              },
              "reason": "The 04/12 diagnosis saw the default boosting (depth 6, learning rate 0.3) memorise ~340 training rows: in-sample AUC 1.00 in every fold. Depth 3 keeps each tree to three-way interactions; learning rate 0.05 shrinks each of the 300 trees; subsample and colsample 0.8 make each tree see a different 80% of rows and inputs (stochastic boosting); a leaf needs a hessian sum of 5, at least 20 rows at p = 0.5; L2 penalty 5 pulls leaf values towards 0."
            }
          }
        }
      ],
      "default_preset": "prudent"
    }
  ]
}
