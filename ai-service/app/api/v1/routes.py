from __future__ import annotations

import logging
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from app.core.model_store import model_store
from app.core.settings import settings
from .schemas import (
    ForecastEvaluation,
    ForecastPoint,
    ForecastResponse,
    HealthResponse,
    ModelMetrics,
    MonthlyForecastPoint,
    PredictRequest,
    PredictResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["ai"])


# ────────────────────────────────────────────────────────────────────────────
# Health
# ────────────────────────────────────────────────────────────────────────────

@router.get("/health", response_model=HealthResponse, tags=["health"])
def health() -> HealthResponse:
    """Service liveness probe. Also reports which model files were loaded."""
    loaded: list[str] = []
    if model_store.rf_ready:
        loaded.append("random-forest")
    if model_store.xgb_ready:
        loaded.append("xgboost")

    return HealthResponse(
        status="Active",
        models_loaded=model_store.any_model_ready,
        loaded_models=loaded,
    )


# ────────────────────────────────────────────────────────────────────────────
# Prediction
# ────────────────────────────────────────────────────────────────────────────

@router.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    """
    Forecast sales for a single future day.

    Priority: Random Forest > XGBoost.
    The RF model expects lag_14; XGBoost was trained without it.
    All feature values MUST be real historical figures, pre-computed
    from the database by the Node.js backend — never synthetic/random.
    """
    if not model_store.any_model_ready:
        raise HTTPException(status_code=503, detail="No model loaded. Check model file paths.")

    # ── Prefer RF; fall back to XGBoost ────────────────────────────────────
    use_rf = model_store.rf_ready
    model  = model_store.rf_model if use_rf else model_store.xgb_model
    model_name = "random-forest" if use_rf else "xgboost"

    # ── Build a single-row DataFrame matching the training feature order ────
    # The RF pipeline was trained on:
    #   lag_1, lag_7, lag_14, roll_mean_7, dow, is_weekend, month, store_id
    # XGBoost was trained on:
    #   lag_1, lag_7, roll_mean_7, dow, is_weekend, month, store_id
    # We construct the correct column set at inference time.
    if use_rf:
        feature_cols = list(model_store.RF_FEATURES)
        row_data = {
            "lag_1":       payload.lag_1,
            "lag_7":       payload.lag_7,
            "lag_14":      payload.lag_14 if payload.lag_14 is not None else payload.lag_7,
            "roll_mean_7": payload.roll_mean_7,
            "dow":         payload.dow,
            "is_weekend":  payload.is_weekend,
            "month":       payload.month,
            "store_id":    payload.store_id,
        }
    else:
        feature_cols = list(model_store.XGB_FEATURES)
        row_data = {
            "lag_1":       payload.lag_1,
            "lag_7":       payload.lag_7,
            "roll_mean_7": payload.roll_mean_7,
            "dow":         payload.dow,
            "is_weekend":  payload.is_weekend,
            "month":       payload.month,
            "store_id":    payload.store_id,
        }

    # Build DataFrame — preserves column names that sklearn pipelines rely on
    X = pd.DataFrame([row_data], columns=feature_cols)

    try:
        raw_pred = model.predict(X)[0]
        predicted_qty = round(float(raw_pred), 2)
    except Exception as exc:
        logger.exception("Prediction failed")
        raise HTTPException(status_code=500, detail=f"Prediction error: {exc}") from exc

    return PredictResponse(
        model_used=model_name,
        predicted_qty=predicted_qty,
        store_id=payload.store_id,
        dow=payload.dow,
        month=payload.month,
    )


# ────────────────────────────────────────────────────────────────────────────
# Metrics
# ────────────────────────────────────────────────────────────────────────────

@router.get("/metrics", response_model=ModelMetrics)
def get_metrics() -> ModelMetrics:
    """
    Return model performance metrics.

    Currently served from static settings (R2=0.92, MAE=168.4, RMSE=241.3)
    as established during notebook training.  When the Node.js backend
    POSTs new metric rows to the `model_metrics` table, this endpoint
    will be upgraded to query those live values.
    """
    loaded: list[str] = []
    if model_store.rf_ready:
        loaded.append("random-forest")
    if model_store.xgb_ready:
        loaded.append("xgboost")

    return ModelMetrics(
        r2_score=settings.baseline_r2,
        mae=settings.baseline_mae,
        rmse=settings.baseline_rmse,
        models_loaded=loaded,
        source="static",
    )


def _load_daily_sales_from_db(requested_store_id: int | None = None) -> tuple[pd.DataFrame, int]:
    """Load completed transactions from MySQL and aggregate to daily revenue by store."""
    try:
        import pymysql
    except ImportError as exc:
        raise HTTPException(status_code=500, detail="Missing dependency: install PyMySQL in ai-service.") from exc

    conn = None
    try:
        conn = pymysql.connect(
            host=settings.db_host,
            port=settings.db_port,
            user=settings.db_user,
            password=settings.db_password,
            database=settings.db_name,
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=True,
        )

        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT DATE(created_at) AS txn_day,
                       COALESCE(NULLIF(TRIM(location), ''), 'store-1') AS location,
                       COALESCE(SUM(total_net), 0) AS daily_qty
                FROM transactions
                WHERE status = 'completed'
                GROUP BY DATE(created_at), location
                ORDER BY txn_day ASC
                """
            )
            rows = cursor.fetchall()
    except Exception as exc:
        logger.exception("Failed reading transaction history from MySQL")
        raise HTTPException(status_code=500, detail=f"Unable to load transactions from DB: {exc}") from exc
    finally:
        if conn is not None:
            conn.close()

    if not rows:
        raise HTTPException(status_code=404, detail="No completed transactions found in database.")

    raw_df = pd.DataFrame(rows)
    raw_df["date"] = pd.to_datetime(raw_df["txn_day"], errors="coerce")
    raw_df["daily_qty"] = pd.to_numeric(raw_df["daily_qty"], errors="coerce").fillna(0.0)
    raw_df["location"] = raw_df["location"].astype(str)
    raw_df = raw_df.dropna(subset=["date"])
    if raw_df.empty:
        raise HTTPException(status_code=422, detail="Transactions found but have invalid dates.")

    location_order = sorted(raw_df["location"].dropna().unique().tolist())
    location_to_store = {location: idx + 1 for idx, location in enumerate(location_order)}
    raw_df["store_id"] = raw_df["location"].map(location_to_store).astype(int)

    if requested_store_id is None:
        store_summary = (
            raw_df.groupby("store_id", as_index=False)["daily_qty"]
            .sum()
            .sort_values(["daily_qty", "store_id"], ascending=[False, True])
        )
        selected_store_id = int(store_summary.iloc[0]["store_id"])
    else:
        selected_store_id = int(requested_store_id)

    selected_df = raw_df[raw_df["store_id"] == selected_store_id].copy()
    if selected_df.empty:
        raise HTTPException(status_code=404, detail=f"No transaction history found for store_id={selected_store_id}.")

    daily_df = (
        selected_df.groupby("date", as_index=False)["daily_qty"]
        .sum()
        .sort_values("date")
    )
    return daily_df, selected_store_id


@router.get("/forecast-6m", response_model=ForecastResponse)
def forecast_6m(store_id: int | None = None) -> ForecastResponse:
    """
    Build a 6-month forecast by training a fresh model on full completed transactions
    from MySQL (fallback to CSV only when DB is unavailable).
    """
    data_source = "database"
    logger.info(f"forecast_6m called with store_id={store_id}, attempting DB connection...")
    try:
        daily_df, selected_store_id = _load_daily_sales_from_db(store_id)
    except HTTPException as db_error:
        logger.warning(f"DB connection failed, falling back to CSV: {db_error.detail}")
        csv_path = Path(settings.demo_data_path)
        if not csv_path.exists():
            raise db_error

        data_source = "csv-fallback"
        raw_df = pd.read_csv(csv_path)
        if raw_df.empty:
            raise db_error

        raw_df.columns = [str(c).strip().lower().replace(" ", "_") for c in raw_df.columns]
        if "date" in raw_df.columns:
            raw_df["date"] = pd.to_datetime(raw_df["date"], errors="coerce")
        elif "transaction_date" in raw_df.columns:
            raw_df["date"] = pd.to_datetime(raw_df["transaction_date"], dayfirst=True, errors="coerce")
        else:
            raise db_error

        raw_df = raw_df.dropna(subset=["date"]).copy()
        if "daily_qty" in raw_df.columns:
            raw_df["daily_qty"] = pd.to_numeric(raw_df["daily_qty"], errors="coerce").fillna(0.0)
        elif {"transaction_qty", "unit_price"}.issubset(raw_df.columns):
            raw_df["daily_qty"] = (
                pd.to_numeric(raw_df["transaction_qty"], errors="coerce").fillna(0.0)
                * pd.to_numeric(raw_df["unit_price"], errors="coerce").fillna(0.0)
            )
        else:
            raise db_error

        selected_store_id = int(store_id or 1)
        daily_df = (
            raw_df.groupby("date", as_index=False)["daily_qty"]
            .sum()
            .sort_values("date")
        )

    if daily_df.empty:
        raise HTTPException(status_code=422, detail="Not enough data to build forecast.")

    full_range = pd.date_range(daily_df["date"].min(), daily_df["date"].max(), freq="D")
    daily_df = (
        daily_df.set_index("date")
        .reindex(full_range, fill_value=0.0)
        .rename_axis("date")
        .reset_index()
    )

    feat_df = daily_df.copy()
    feat_df["lag_1"] = feat_df["daily_qty"].shift(1)
    feat_df["lag_7"] = feat_df["daily_qty"].shift(7)
    feat_df["lag_14"] = feat_df["daily_qty"].shift(14)
    feat_df["roll_mean_7"] = feat_df["daily_qty"].shift(1).rolling(7).mean()
    feat_df["dow"] = feat_df["date"].dt.dayofweek
    feat_df["month"] = feat_df["date"].dt.month
    feat_df["is_weekend"] = feat_df["dow"].isin([5, 6]).astype(int)
    feat_df["store_id"] = int(selected_store_id)

    model_df = feat_df.dropna(subset=["lag_1", "lag_7", "lag_14", "roll_mean_7"]).copy()
    if len(model_df) < 45:
        raise HTTPException(status_code=422, detail="Need at least 45 days of transaction history for forecasting.")

    feature_cols = ["lag_1", "lag_7", "lag_14", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]
    X_all = model_df[feature_cols]
    y_all = model_df["daily_qty"].astype(float).to_numpy()

    split_idx = int(len(model_df) * 0.8)
    split_idx = max(14, min(split_idx, len(model_df) - 14))

    X_train = X_all.iloc[:split_idx]
    y_train = y_all[:split_idx]

    model = RandomForestRegressor(
        n_estimators=450,
        random_state=42,
        n_jobs=-1,
        min_samples_leaf=1,
    )

    try:
        model.fit(X_train, y_train)
        y_pred_all = np.asarray(model.predict(X_all), dtype=float)
    except Exception as exc:
        logger.exception("Training or inference failed for DB-based forecast")
        raise HTTPException(status_code=500, detail=f"Forecast training error: {exc}") from exc

    y_test = y_all[split_idx:]
    y_test_pred = y_pred_all[split_idx:]

    mae = float(mean_absolute_error(y_test, y_test_pred))
    rmse = float(np.sqrt(mean_squared_error(y_test, y_test_pred)))
    r2 = float(r2_score(y_test, y_test_pred))
    mape = float(np.mean(np.abs((y_test - y_test_pred) / np.where(y_test == 0, 1, y_test))) * 100)
    accuracy = float(max(0.0, min(100.0, 100.0 - mape)))

    hist_df = model_df[["date", "daily_qty"]].copy()
    hist_df["predicted"] = y_pred_all
    hist_df = hist_df.tail(180)

    points = [
        ForecastPoint(
            date=row.date.strftime("%Y-%m-%d"),
            actual=round(float(row.daily_qty), 2),
            predicted=round(float(row.predicted), 2),
        )
        for row in hist_df.itertuples(index=False)
    ]

    series_values = daily_df["daily_qty"].astype(float).tolist()
    last_date = pd.to_datetime(daily_df["date"]).iloc[-1]
    future_end = last_date + pd.DateOffset(months=6)
    future_dates = pd.date_range(last_date + pd.Timedelta(days=1), future_end, freq="D")

    future_rows: list[dict] = []
    for future_date in future_dates:
        lag_1 = series_values[-1]
        lag_7 = series_values[-7] if len(series_values) >= 7 else lag_1
        lag_14 = series_values[-14] if len(series_values) >= 14 else lag_7
        roll_mean_7 = float(np.mean(series_values[-7:])) if len(series_values) >= 7 else lag_1

        feature_row = {
            "lag_1": lag_1,
            "lag_7": lag_7,
            "lag_14": lag_14,
            "roll_mean_7": roll_mean_7,
            "dow": int(future_date.dayofweek),
            "is_weekend": int(future_date.dayofweek in (5, 6)),
            "month": int(future_date.month),
            "store_id": int(selected_store_id),
        }

        X_future = pd.DataFrame([feature_row], columns=feature_cols)
        future_pred = max(0.0, float(model.predict(X_future)[0]))

        series_values.append(future_pred)
        future_rows.append({"date": future_date, "predicted": future_pred})
        points.append(
            ForecastPoint(
                date=future_date.strftime("%Y-%m-%d"),
                actual=None,
                predicted=round(future_pred, 2),
            )
        )

    future_df = pd.DataFrame(future_rows)
    monthly_df = (
        future_df.assign(month=future_df["date"].dt.to_period("M").astype(str))
        .groupby("month", as_index=False)["predicted"]
        .sum()
        .head(6)
    )

    monthly = [
        MonthlyForecastPoint(
            month=row.month,
            actual=None,
            predicted=round(float(row.predicted), 2),
        )
        for row in monthly_df.itertuples(index=False)
    ]

    evaluation = ForecastEvaluation(
        r2_score=round(r2, 4),
        mae=round(mae, 3),
        rmse=round(rmse, 3),
        mape=round(mape, 3),
        accuracy=round(accuracy, 2),
    )

    return ForecastResponse(
        store_id=int(selected_store_id),
        points=points,
        monthly=monthly,
        evaluation=evaluation,
            model={
                "name": f"random-forest-retrained-v9999",
                "source": f"SOURCE:{data_source}",
                "history_rows": int(len(model_df)),
                "forecast_days": int(len(future_rows)),
            },
        )
