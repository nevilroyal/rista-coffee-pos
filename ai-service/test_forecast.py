import requests
import json

try:
    r = requests.get('http://localhost:8000/api/forecast-6m', timeout=180)
    j = r.json()
    
    model_data = j.get('model', {})
    eval_data = j.get('evaluation', {})
    
    print(f"Source: {model_data.get('source')}")
    print(f"Model: {model_data.get('name')}")
    print(f"History rows: {model_data.get('history_rows')}")
    print(f"\nEvaluation Metrics:")
    print(f"  Accuracy: {eval_data.get('accuracy')}%")
    print(f"  MAE: {eval_data.get('mae')}")
    print(f"  RMSE: {eval_data.get('rmse')}")
    print(f"  R²: {eval_data.get('r2_score')}")
    print(f"  MAPE: {eval_data.get('mape')}%")
except Exception as e:
    print(f"Error: {e}")
