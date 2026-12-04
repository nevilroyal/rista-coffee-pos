from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ── Request ───────────────────────────────────────────────────────────────────

class PredictRequest(BaseModel):
    """
    Feature payload for a single-row sales forecast.

    All lag / roll values represent REAL historical figures, pre-calculated
    by the Node.js backend from the MySQL `transactions` table.
    Never supply synthetic or random values.
    """

    store_id:    int   = Field(default=1, ge=1, description="Internal store identifier")
    lag_1:       float = Field(..., ge=0, description="Actual net sales on T-1")
    lag_7:       float = Field(..., ge=0, description="Actual net sales on T-7")
    lag_14:      Optional[float] = Field(None, ge=0, description="Actual net sales on T-14 (RF model only)")
    roll_mean_7: float = Field(..., ge=0, description="7-day rolling mean of net sales ending at T-1")
    dow:         int   = Field(..., ge=0, le=6, description="Day of week (0=Monday … 6=Sunday)")
    month:       int   = Field(..., ge=1, le=12, description="Calendar month")
    is_weekend:  int   = Field(..., ge=0, le=1, description="1 if Saturday or Sunday, else 0")

    @model_validator(mode="after")
    def weekend_consistent_with_dow(self) -> "PredictRequest":
        """Warn (not error) if is_weekend and dow are inconsistent."""
        expected = 1 if self.dow in (5, 6) else 0
        if self.is_weekend != expected:
            # Allow it — caller may have a custom weekend definition —
            # but surface it in documentation as a soft validation.
            pass
        return self


# ── Response ──────────────────────────────────────────────────────────────────

class PredictResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    model_used:    str
    predicted_qty: float = Field(..., description="Forecasted sales quantity / revenue")
    store_id:      int
    dow:           int
    month:         int


# ── Metrics ───────────────────────────────────────────────────────────────────

class ModelMetrics(BaseModel):
    r2_score:        float
    mae:             float
    rmse:            float
    models_loaded:   list[str]
    source:          Literal["static", "database"] = "static"


# ── Health ────────────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status:        str
    models_loaded: bool
    loaded_models: list[str]


class ForecastPoint(BaseModel):
    date: str
    actual: Optional[float] = None
    predicted: Optional[float] = None


class MonthlyForecastPoint(BaseModel):
    month: str
    actual: Optional[float] = None
    predicted: float


class ForecastEvaluation(BaseModel):
    r2_score: float
    mae: float
    rmse: float
    mape: float
    accuracy: float


class ForecastResponse(BaseModel):
    store_id: int
    points: list[ForecastPoint]
    monthly: list[MonthlyForecastPoint]
    evaluation: ForecastEvaluation
    model: dict
