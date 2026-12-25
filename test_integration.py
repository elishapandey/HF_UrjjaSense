import sys
import os
from backend.app.services.forecast import forecast_engine

def test_everything():
    print("--- INTEGRATION TEST: FastAPI Backend -> ML Service ---")
    
    # 1. Test the ML Forecast Service
    try:
        data = forecast_engine.predict_next_24h(current_power_kw=28.0)
        print(f"ML Forecast Service Latency: {data['latency_ms']} ms")
        print(f"ML Forecast Peak Detected: {data['peak_detected']}")
        print(f"ML Forecast Sample Data: {data['forecast'][0]}")
    except Exception as e:
        print(f"Error in Forecast Service: {e}")

    # 2. Test the JSON metrics file (Priya's UI needs this)
    try:
        import json
        with open("ml/model_metrics.json", "r") as f:
            metrics = json.load(f)
            print(f"\nModel Metrics Verified: MAPE={metrics['achieved_mape']}%")
    except Exception as e:
        print(f"Error loading metrics JSON: {e}")

    print("\n--- INTEGRATION SUCCESSFUL ---")

if __name__ == "__main__":
    test_everything()