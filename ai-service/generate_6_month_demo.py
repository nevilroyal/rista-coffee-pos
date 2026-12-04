from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from xgboost import XGBRegressor

SEED = 42
rng = np.random.default_rng(SEED)

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
MODELS_DIR = ROOT / "models"
DATA_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)


def build_demo_data(days: int = 180) -> pd.DataFrame:
    dates = pd.date_range(end=pd.Timestamp.today().normalize(), periods=days, freq="D")
    stores = [1, 2, 3]
    rows = []

    for store in stores:
        base = 220 + (store * 25)
        seasonal_wave = np.sin(np.linspace(0, 6 * np.pi, days)) * 30

        for i, d in enumerate(dates):
            dow = d.dayofweek
            is_weekend = int(dow >= 5)
            month = d.month
            noise = rng.normal(0, 12)
            trend = i * 0.4
            daily_qty = max(20, base + seasonal_wave[i] + trend + is_weekend * 35 + noise)
            rows.append(
                {
                    "date": d.date().isoformat(),
                    "store_id": store,
                    "dow": dow,
                    "is_weekend": is_weekend,
                    "month": month,
                    "daily_qty": round(float(daily_qty), 2),
                }
            )

    df = pd.DataFrame(rows).sort_values(["store_id", "date"]).reset_index(drop=True)

    # Feature engineering for lag and rolling windows per store
    df["lag_1"] = df.groupby("store_id")["daily_qty"].shift(1)
    df["lag_7"] = df.groupby("store_id")["daily_qty"].shift(7)
    df["lag_14"] = df.groupby("store_id")["daily_qty"].shift(14)
    df["roll_mean_7"] = (
        df.groupby("store_id")["daily_qty"].rolling(7).mean().reset_index(level=0, drop=True)
    )

    df = df.dropna().reset_index(drop=True)
    return df


def train_and_save(df: pd.DataFrame) -> None:
    rf_features = ["lag_1", "lag_7", "lag_14", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]
    xgb_features = ["lag_1", "lag_7", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]
    y = df["daily_qty"]

    rf = RandomForestRegressor(n_estimators=120, max_depth=10, random_state=SEED, n_jobs=-1)
    rf.fit(df[rf_features], y)

    xgb = XGBRegressor(
        n_estimators=250,
        max_depth=7,
        learning_rate=0.08,
        subsample=0.9,
        colsample_bytree=0.9,
        random_state=SEED,
        verbosity=0,
    )
    xgb.fit(df[xgb_features], y)

    joblib.dump(rf, MODELS_DIR / "coffee_sales_rf.joblib")
    joblib.dump(xgb, MODELS_DIR / "coffee_sales_xgb.joblib")


def main() -> None:
    df = build_demo_data(days=180)
    out_csv = DATA_DIR / "coffee_sales_6_month_demo.csv"
    df.to_csv(out_csv, index=False)
    train_and_save(df)
    print(f"Saved demo data: {out_csv}")
    print(f"Rows: {len(df)}")
    print("Saved models: coffee_sales_rf.joblib, coffee_sales_xgb.joblib")


if __name__ == "__main__":
    main()
