from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import joblib

from .settings import settings

logger = logging.getLogger(__name__)


class ModelStore:
    """
    Singleton that holds the in-memory model objects.
    load() is called once inside the FastAPI lifespan context manager,
    guaranteeing that both models are ready before the first request is served.
    """

    def __init__(self) -> None:
        self.rf_model:  Any | None = None
        self.xgb_model: Any | None = None
        self._rf_loaded:  bool = False
        self._xgb_loaded: bool = False

    # ── Feature column order ─────────────────────────────────────────────────
    # Must match the exact order used during model training.
    # lag_14 is optional — models trained without it won't receive it.
    RF_FEATURES  = ["lag_1", "lag_7", "lag_14", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]
    XGB_FEATURES = ["lag_1", "lag_7", "roll_mean_7", "dow", "is_weekend", "month", "store_id"]

    def load(self) -> None:
        """Load (or reload) both models from disk into memory."""
        rf_candidates = [
            Path(settings.rf_pipeline_path),
            Path(settings.rf_model_path),
        ]
        xgb_path = Path(settings.xgb_model_path)

        chosen_rf = next((p for p in rf_candidates if p.exists()), None)
        if chosen_rf:
            self.rf_model   = joblib.load(chosen_rf)
            self._rf_loaded = True
            logger.info("RF model loaded from %s", chosen_rf)
        else:
            logger.warning(
                "RF model NOT found at configured paths: %s",
                ", ".join(str(p) for p in rf_candidates),
            )

        if xgb_path.exists():
            self.xgb_model    = joblib.load(xgb_path)
            self._xgb_loaded  = True
            logger.info("XGBoost model loaded from %s", xgb_path)
        else:
            logger.warning("XGBoost model NOT found at %s", xgb_path)

    @property
    def rf_ready(self) -> bool:
        return self._rf_loaded and self.rf_model is not None

    @property
    def xgb_ready(self) -> bool:
        return self._xgb_loaded and self.xgb_model is not None

    @property
    def any_model_ready(self) -> bool:
        return self.rf_ready or self.xgb_ready


model_store = ModelStore()
