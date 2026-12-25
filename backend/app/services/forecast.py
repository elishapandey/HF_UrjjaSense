import json
import os
import time
from datetime import datetime, timedelta
from typing import List, Optional

import joblib
import numpy as np
import pandas as pd

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(CURRENT_DIR)))
MODEL_PATH = os.path.join(ROOT_DIR, "ml", "best_model.pkl")
METRICS_PATH = os.path.join(ROOT_DIR, "ml", "model_metrics.json")
CAMPUS_CSV_PATH = os.path.join(ROOT_DIR, "ml", "smartgrid_campus_readings.csv")

SAFE_LIMIT_KW = 34.85
NIGHT_START_HOUR = 0
NIGHT_END_HOUR = 5
NIGHT_MULTIPLIER = 1.4
NIGHT_HARD_CAP_KW = 20.0
DEFAULT_NIGHT_BASELINE_KW = 11.5


def _load_metrics() -> dict:
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            raw = json.load(f)
        return {
            "mae": raw.get("mae"),
            "rmse": raw.get("rmse"),
            "mape": raw.get("mape"),
            "model_name": raw.get("model_name", "HistGradientBoosting (24h Smooth)"),
            "comparison": raw.get("comparison", []),
        }
    return {
        "mae": None,
        "rmse": None,
        "mape": None,
        "model_name": "Unavailable",
        "comparison": [],
    }


def _safe_float(value: Optional[float], fallback: float = 28.0) -> float:
    if value is None:
        return fallback
    try:
        num = float(value)
        if np.isnan(num) or np.isinf(num) or num < 0:
            return fallback
        return num
    except (TypeError, ValueError):
        return fallback


def _load_active_campus_series() -> Optional[pd.DataFrame]:
    if not os.path.exists(CAMPUS_CSV_PATH):
        return None
    raw = pd.read_csv(CAMPUS_CSV_PATH)
    raw["timestamp"] = pd.to_datetime(raw["timestamp"])
    hourly = (
        raw.groupby("timestamp")["power"]
        .sum()
        .reset_index()
        .rename(columns={"power": "total_kw"})
        .sort_values("timestamp")
        .reset_index(drop=True)
    )
    active = hourly[hourly["timestamp"] <= pd.Timestamp("2017-11-17 23:00:00")]
    return active if len(active) >= 360 else hourly


class ForecastService:
    def __init__(self) -> None:
        self.model = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else None
        self.metrics_info = _load_metrics()
        self.model_name = self.metrics_info.get("model_name", "HistGradientBoosting (24h Smooth)")
        self.campus_hourly = _load_active_campus_series()

    def _get_336h_history(self, base_dt: datetime) -> List[float]:
        if self.campus_hourly is not None and len(self.campus_hourly) >= 336:
            matches = self.campus_hourly[
                (self.campus_hourly["timestamp"].dt.day_of_week == base_dt.weekday())
                & (self.campus_hourly["timestamp"].dt.hour == base_dt.hour)
                & (self.campus_hourly.index >= 335)
            ]
            if not matches.empty:
                end_idx = int(matches.index[-1])
                return self.campus_hourly.iloc[end_idx - 335 : end_idx + 1]["total_kw"].tolist()
            return self.campus_hourly.tail(336)["total_kw"].tolist()

        return [28.0 + 7.0 * np.sin(2 * np.pi * ((base_dt - timedelta(hours=i)).hour - 7) / 24.0) for i in range(335, -1, -1)]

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
        history = self._get_336h_history(base_dt)

        if recent_history_kw:
            cleaned = [_safe_float(v, history[-1]) for v in recent_history_kw]
            history = (history + cleaned)[-336:]
        elif current_power_kw is not None:
            history[-1] = _safe_float(current_power_kw, history[-1])

        n_hist = len(history)
        X_batch = np.empty((24, 15), dtype=np.float64)
        fut_times = []

        # For SIMULATED baseline without live DB history, evaluate active weekday diurnal pattern (Wed -> Thu)
        model_base_dt = base_dt if recent_history_kw else base_dt.replace(year=2017, month=11, day=15)
        for idx, h in enumerate(range(1, 25)):
            display_dt = base_dt + timedelta(hours=h)
            fut_dt = model_base_dt + timedelta(hours=h)
            fut_times.append(display_dt)

            end_pos = n_hist + h - 24
            win_24 = history[end_pos - 24 : end_pos]

            X_batch[idx, 0] = np.sin(2 * np.pi * 1 * fut_dt.hour / 24.0)
            X_batch[idx, 1] = np.cos(2 * np.pi * 1 * fut_dt.hour / 24.0)
            X_batch[idx, 2] = np.sin(2 * np.pi * 2 * fut_dt.hour / 24.0)
            X_batch[idx, 3] = np.cos(2 * np.pi * 2 * fut_dt.hour / 24.0)
            X_batch[idx, 4] = np.sin(2 * np.pi * 3 * fut_dt.hour / 24.0)
            X_batch[idx, 5] = np.cos(2 * np.pi * 3 * fut_dt.hour / 24.0)
            X_batch[idx, 6] = np.sin(2 * np.pi * fut_dt.weekday() / 7.0)
            X_batch[idx, 7] = np.cos(2 * np.pi * fut_dt.weekday() / 7.0)
            X_batch[idx, 8] = 1.0 if fut_dt.weekday() >= 5 else 0.0
            X_batch[idx, 9] = (
                0.5 * history[end_pos - 1]
                + 0.3 * history[end_pos - 2]
                + 0.2 * history[end_pos - 3]
            )
            X_batch[idx, 10] = float(np.mean([history[end_pos - 1 - 24 * d] for d in range(7)]))
            X_batch[idx, 11] = float(np.mean([history[end_pos - 1 - 24 * d] for d in range(14)]))
            X_batch[idx, 12] = float(np.mean(win_24))
            X_batch[idx, 13] = float(np.max(win_24))
            X_batch[idx, 14] = float(np.min(win_24))

        raw_preds = self.model.predict(X_batch)
        smooth_preds = pd.Series(raw_preds).rolling(window=3, min_periods=1, center=True).mean().values

        forecast_points = []
        peak_detected = False
        peak_hour = None

        for fut_dt, p in zip(fut_times, smooth_preds):
            pred_kw = round(float(max(0.0, min(56.9, p))), 2)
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

_pred_cache = {"ts": 0.0, "data": None}


def get_24h_prediction() -> List[dict]:
    """Alias expected by backend/app/api/dashboard.py (cached 60s for 1.5s polling)."""
    now_ts = time.monotonic()
    if _pred_cache["data"] is not None and (now_ts - _pred_cache["ts"]) < 60.0:
        return _pred_cache["data"]
    res = get_24h_forecast()
    out = []
    for pt in res.get("forecast", []):
        iso = pt["forecast_time"]
        out.append({
            "hour": iso[11:16],
            "predicted_kw": round(float(pt["predicted_kw"]), 2),
            "timestamp": iso,
            "forecast_time": iso,
        })
    _pred_cache["data"] = out
    _pred_cache["ts"] = now_ts
    return out


def get_model_metrics() -> dict:
    """Alias expected by backend/app/api/dashboard.py."""
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return _load_metrics()
