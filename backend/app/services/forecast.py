import json
import os
import time
import warnings
from datetime import datetime, timedelta
from typing import List, Optional

import joblib
import numpy as np
import pandas as pd

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(CURRENT_DIR)))
MODEL_PATH = os.path.join(ROOT_DIR, "ml", "best_model.pkl")
METRICS_PATH = os.path.join(ROOT_DIR, "ml", "model_metrics.json")
SEED_CSV_PATH = os.path.join(ROOT_DIR, "ml", "synthetic_campus_readings.csv")

SAFE_LIMIT_KW = 34.85
NIGHT_START_HOUR = 0
NIGHT_END_HOUR = 5
NIGHT_MULTIPLIER = 1.4
NIGHT_HARD_CAP_KW = 20.0
DEFAULT_NIGHT_BASELINE_KW = 11.5

DEFAULT_HOURLY_PROFILE = {
    0: 11.5, 1: 11.2, 2: 11.0, 3: 11.0, 4: 11.3, 5: 12.0,
    6: 21.0, 7: 22.0, 8: 23.5, 9: 30.5, 10: 32.0, 11: 32.5,
    12: 31.0, 13: 25.0, 14: 25.0, 15: 25.5, 16: 33.0, 17: 33.5,
    18: 33.0, 19: 39.5, 20: 39.5, 21: 38.5, 22: 16.5, 23: 15.5,
}


def _load_metrics() -> dict:
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            raw = json.load(f)
        return {
            "mae": raw.get("mae"),
            "rmse": raw.get("rmse"),
            "mape": raw.get("mape"),
            "model_name": raw.get("model_name", "RandomForestRegressor"),
            "comparison": raw.get("comparison", []),
        }
    return {
        "mae": None,
        "rmse": None,
        "mape": None,
        "model_name": "Unavailable",
        "comparison": [],
    }


def _safe_float(value: Optional[float], fallback: float = 20.0) -> float:
    if value is None:
        return fallback
    try:
        num = float(value)
        if np.isnan(num) or np.isinf(num) or num < 0:
            return fallback
        return num
    except (TypeError, ValueError):
        return fallback


def _build_default_24h_history(base_dt: datetime) -> List[float]:
    return [DEFAULT_HOURLY_PROFILE[(base_dt - timedelta(hours=i)).hour] for i in range(23, -1, -1)]


class ForecastService:
    def __init__(self) -> None:
        self.model = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else None
        self.metrics_info = _load_metrics()
        self.model_name = self.metrics_info.get("model_name", "RandomForestRegressor")
        # Strip feature_names_in_ check only via fast tree inference fallback
        self._estimators = getattr(self.model, "estimators_", None)

    def _fast_predict_one(self, row: np.ndarray) -> float:
        # Fast direct tree average skips sklearn DataFrame validation overhead
        if self._estimators:
            return float(np.mean([tree.tree_.predict(row)[0, 0] for tree in self._estimators]))
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            return float(self.model.predict(row)[0])

    def get_24h_forecast(
        self,
        recent_history_kw: Optional[List[float]] = None,
        start_time: Optional[datetime] = None,
        current_power_kw: Optional[float] = None,
    ) -> dict:
        t0 = time.perf_counter()

        if self.model is None:
            return {
                "model_name": "Unavailable",
                "source": "SIMULATED",
                "metrics": {"mae": None, "rmse": None, "mape": None},
                "latency_ms": 0.0,
                "forecast": [],
            }

        base_dt = (start_time or datetime.now()).replace(minute=0, second=0, microsecond=0)

        if recent_history_kw and len(recent_history_kw) >= 24:
            history = [_safe_float(v, DEFAULT_HOURLY_PROFILE[base_dt.hour]) for v in recent_history_kw[-24:]]
        else:
            history = _build_default_24h_history(base_dt)
            if recent_history_kw:
                tail = [_safe_float(v, history[-1]) for v in recent_history_kw]
                history = (history + tail)[-24:]
            elif current_power_kw is not None:
                history[-1] = _safe_float(current_power_kw, history[-1])

        forecast_points = []
        peak_detected = False
        peak_hour = None
        row = np.empty((1, 6), dtype=np.float32)

        for h in range(1, 25):
            fut_dt = base_dt + timedelta(hours=h)
            row[0, 0] = fut_dt.hour
            row[0, 1] = fut_dt.weekday()
            row[0, 2] = 1.0 if fut_dt.weekday() >= 5 else 0.0
            row[0, 3] = history[-1]
            row[0, 4] = history[-24]
            row[0, 5] = (history[-1] + history[-2] + history[-3]) / 3.0

            pred_kw = round(max(0.0, min(56.9, self._fast_predict_one(row))), 2)
            history.append(pred_kw)

            if pred_kw > SAFE_LIMIT_KW and not peak_detected:
                peak_detected = True
                peak_hour = fut_dt.strftime("%I:00 %p")

            forecast_points.append({
                "forecast_time": fut_dt.strftime("%Y-%m-%dT%H:%M:%S"),
                "predicted_kw": pred_kw,
            })

        latency_ms = round((time.perf_counter() - t0) * 1000, 2)

        return {
            "model_name": self.model_name,
            "source": "SIMULATED",
            "metrics": {
                "mae": self.metrics_info.get("mae"),
                "rmse": self.metrics_info.get("rmse"),
                "mape": self.metrics_info.get("mape"),
            },
            "latency_ms": latency_ms,
            "peak_detected": peak_detected,
            "peak_hour": peak_hour,
            "forecast": forecast_points,
        }

    def predict_next_24h(self, current_power_kw: Optional[float] = None) -> dict:
        return self.get_24h_forecast(current_power_kw=current_power_kw)


forecast_engine = ForecastService()


def get_24h_forecast(
    recent_history_kw: Optional[List[float]] = None,
    start_time: Optional[datetime] = None,
    current_power_kw: Optional[float] = None,
) -> dict:
    return forecast_engine.get_24h_forecast(
        recent_history_kw=recent_history_kw,
        start_time=start_time,
        current_power_kw=current_power_kw,
    )


def check_night_anomaly(
    timestamp: Optional[datetime],
    demand_kw: float,
    expected_baseline_kw: float = DEFAULT_NIGHT_BASELINE_KW,
) -> dict:
    dt = timestamp
    if isinstance(dt, str):
        try:
            dt = datetime.fromisoformat(dt.replace("Z", "+00:00"))
        except ValueError:
            dt = datetime.now()
    elif dt is None:
        dt = datetime.now()

    demand = _safe_float(demand_kw, 0.0)
    baseline = _safe_float(expected_baseline_kw, DEFAULT_NIGHT_BASELINE_KW)
    in_night_window = NIGHT_START_HOUR <= dt.hour <= NIGHT_END_HOUR
    threshold_kw = round(baseline * NIGHT_MULTIPLIER, 2)

    if in_night_window and (demand > threshold_kw or demand > NIGHT_HARD_CAP_KW):
        return {
            "is_anomaly": True,
            "alert_type": "NIGHT_ANOMALY",
            "severity": "WARNING",
            "message": f"{dt.strftime('%H:%M')} demand ({demand:.1f} kW) exceeded 1.4x night baseline ({baseline:.1f} kW)",
        }

    return {
        "is_anomaly": False,
        "alert_type": None,
        "severity": "NORMAL",
        "message": "Normal consumption within expected baseline.",
    }
