from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # ── Service ──────────────────────────────────────────────────────
    ai_service_name: str = "rista-ai-service"
    ai_port: int = 8000

    # ── Model paths ──────────────────────────────────────────────────
    rf_model_path: str = "./models/coffee_sales_rf.joblib"
    xgb_model_path: str = "./models/coffee_sales_xgb.joblib"
    rf_pipeline_path: str = "../../src/models/coffee_rf_pipeline.joblib"
    demo_data_path: str = "../../data/raw/Coffee Shop Sales.csv"

    # ── Database source for model training/forecasting ───────────────
    db_host: str = "localhost"
    db_port: int = 3306
    db_user: str = "root"
    db_password: str = ""
    db_name: str = "rista_db_v2"

    # ── CORS: comma-separated allowed origins ────────────────────────
    cors_origins: str = "http://localhost:5173,http://localhost:5000"

    # ── Static baseline metrics (overridden dynamically once DB is hooked up) ──
    baseline_r2: float = 0.92
    baseline_mae: float = 168.4
    baseline_rmse: float = 241.3


settings = Settings()
