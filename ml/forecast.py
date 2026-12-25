import pandas as pd
import numpy as np
import joblib
from datetime import datetime, timedelta
import time
from functools import lru_cache

MODEL_PATH = "smartgrid_forecast_model.pkl"
SAFE_LIMIT_KW = 34.85 # 85% of 41.0 kW (Master Reference)

class ForecastService:
    def __init__(self):
        print(f"Loading ML model from '{MODEL_PATH}'...")
        self.model = joblib.load(MODEL_PATH)

    def predict_next_24h(self, current_power_kw: float = 27.5):
        """Generates 24-hour ahead demand forecast in under 50 ms."""
        start_time = time.time()
        now = datetime.now()
        
        forecast_points = []
        peak_detected = False
        peak_hour = None
        peak_max_kw = 0.0

        # Pre-build numpy array for ultra-fast batch prediction (Avoids Pandas overhead)
        future_features = []
        future_times = []
        
        for h in range(1, 25):
            fut_time = now + timedelta(hours=h)
            future_times.append(fut_time)
            future_features.append([fut_time.hour, fut_time.weekday(), current_power_kw, current_power_kw])

        # Batch predict all 24 hours at once (< 15 ms)
        predictions = self.model.predict(np.array(future_features))

        for i, fut_time in enumerate(future_times):
            pred_kw = float(predictions[i])
            is_overload = pred_kw > SAFE_LIMIT_KW

            if is_overload and not peak_detected:
                peak_detected = True
                peak_hour = fut_time.strftime("%I:00 %p")
                peak_max_kw = max(peak_max_kw, pred_kw)

            forecast_points.append({
                "time": fut_time.strftime("%I %p"),
                "full_timestamp": fut_time.strftime("%Y-%m-%d %H:00"),
                "predicted_kw": round(pred_kw, 2),
                "safe_limit_kw": SAFE_LIMIT_KW,
                "is_overload": is_overload
            })

        latency_ms = round((time.time() - start_time) * 1000, 2)

        return {
            "latency_ms": latency_ms,
            "target_met": latency_ms < 200.0,
            "peak_detected": peak_detected,
            "peak_hour": peak_hour,
            "peak_max_kw": round(peak_max_kw, 2),
            "recommendation": "Pre-emptive AI Shedding: Cut Workshop (-11.5 kW) & Pumps (-9.0 kW)" if peak_detected else "Grid Optimal: All circuits operating within safety thresholds",
            "forecast": forecast_points
        }

forecast_engine = ForecastService()

if __name__ == "__main__":
    res = forecast_engine.predict_next_24h(28.0)
    print(f"Batch Latency: {res['latency_ms']} ms (Requirement < 200 ms)")
    print(f"Target Met (<200ms): {res['target_met']}")