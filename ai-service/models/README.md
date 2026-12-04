# ai-service/models/

Place the trained model files here before starting the service:

| File | Source | Notes |
|---|---|---|
| `coffee_sales_rf.joblib` | `src/models/coffee_rf_pipeline.joblib` (legacy repo) | Random Forest pipeline — features: lag_1, lag_7, lag_14, roll_mean_7, dow, is_weekend, month, store_id |
| `coffee_sales_xgb.joblib` | `notebooks/coffee_sales.ipynb` (re-export) | XGBoost model — features: lag_1, lag_7, roll_mean_7, dow, is_weekend, month, store_id |

## Re-exporting from the legacy notebooks

```python
# In the coffee_sales_rf.ipynb / coffee_sales.ipynb terminal:
import joblib, shutil

# RF pipeline (already saved as coffee_rf_pipeline.joblib)
shutil.copy("src/models/coffee_rf_pipeline.joblib",
            "rista-coffee-pro/ai-service/models/coffee_sales_rf.joblib")

# XGBoost — re-save from the notebook's fitted model object
joblib.dump(final_xgb_model,
            "rista-coffee-pro/ai-service/models/coffee_sales_xgb.joblib")
```

Both files are gitignored (binary blobs). The service starts without them and
logs a warning; all model-dependent endpoints return HTTP 503 until at least
one file is present.
