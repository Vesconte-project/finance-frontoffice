# Fable: leakage-audit thresholds (ENG-375, placebo family v3)

This folder is a snapshot of the Fable thresholds investigation, copied from the session
scratchpad so the work survives the container.

- **Final decision:** `FABLE-THRESHOLDS.md` (finished 2026-12-06). It has the question, method, data, the
  decided rules, the page wording and what the backend must build. `interim.txt` holds the final state.
- **Earlier decisions:** `../FABLE-DECISION-AUDIT.md` holds Decision 1 (the lead-lag guard fix)
  and Decision 2 (the five checks).
- **Code:** the simulation harness and analysis scripts are the `.py` files in this folder.
- **Data:** `data/` has the simulation grids, and their outputs as `.jsonl.gz`.

The scripts ran in a local Python venv that is not kept here.
