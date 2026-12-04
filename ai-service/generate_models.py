"""
generate_models.py — Generates dummy trained .joblib files for local development.

Run from the ai-service directory:
    python generate_models.py

Produces:
    models/coffee_sales_rf.joblib   (RandomForestRegressor)
    models/coffee_sales_xgb.joblib  (XGBRegressor)

Feature sets match the column order expected by model_store.py:
    RF:  lag_1, lag_7, lag_14, roll_mean_7, dow, is_weekend, month, store_id
    XGB: lag_1, lag_7, roll_mean_7, dow, is_weekend, month, store_id
"""

import os
from pathlib import Path

import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor
from xgboost import XGBRegressor

SEED = 42
N_SAMPLES = 2000
MODELS_DIR = Path(__file__).parent / "models"
MODELS_DIR.mkdir(exist_ok=True)

rng = np.random.default_rng(SEED)

# ── Generate dummy dataset ──────────────────────────────────────────────────

def make_dataset(features: list[str], n: int = N_SAMPLES) -> tuple[pd.DataFrame, pd.Series]:
    data: dict = {}
    for col in features:
        if col in ("lag_1", "lag_7", "lag_14", "roll_mean_7"):
            data[col] = rng.uniform(100, 5000, n)
        elif col == "dow":
            data[col] = rng.integers(0, 7, n)
        elif col == "is_weekend":
            data[col] = rng.integers(0, 2, n)
        elif col == "month":
            data[col] = rng.integers(1, 13, n)
        elif col == "store_id":
            data[col] = rng.integers(1, 4, n)
        else:
            data[col] = rng.uniform(0, 1000, n)

    X = pd.DataFrame(data)
    # Simple synthetic target: weighted sum of lags + noise
    y = (
        0.4 * X.get("lag_1", pd.Series(rng.uniform(100, 5000, n)))
        + 0.3 * X.get("lag_7", pd.Series(rng.uniform(100, 5000, n)))
        + 0.1 * X.get("roll_mean_7", pd.Series(rng.uniform(100, 5000, n)))
        + rng.normal(0, 50, n)
    ).clip(lower=0)
    return X, pd.Series(y, name="daily_qty")


# ── Random Forest ───────────────────────────────────────────────────────────

RF_FEATURES = ["lag_1", "lag_7", "lag_14", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]
X_rf, y_rf = make_dataset(RF_FEATURES)

rf_model = RandomForestRegressor(n_estimators=50, max_depth=8, random_state=SEED, n_jobs=-1)
rf_model.fit(X_rf, y_rf)

rf_path = MODELS_DIR / "coffee_sales_rf.joblib"
joblib.dump(rf_model, rf_path)
print(f"[OK] RF model saved  → {rf_path}")


# ── XGBoost ─────────────────────────────────────────────────────────────────

XGB_FEATURES = ["lag_1", "lag_7", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]
X_xgb, y_xgb = make_dataset(XGB_FEATURES)

xgb_model = XGBRegressor(
    n_estimators=100,
    max_depth=6,
    learning_rate=0.1,
    random_state=SEED,
    verbosity=0,
)
xgb_model.fit(X_xgb, y_xgb)

xgb_path = MODELS_DIR / "coffee_sales_xgb.joblib"
joblib.dump(xgb_model, xgb_path)
print(f"[OK] XGB model saved → {xgb_path}")

print("\nDone. Both model files are now in ai-service/models/")
