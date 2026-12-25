import json
import os
from datetime import datetime
from fastapi import APIRouter, HTTPException

from ..services.forecast import check_night_anomaly, get_24h_forecast

router = APIRouter()

ROOT_DIR = os.path.dirname(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
)
METRICS_PATH = os.path.join(ROOT_DIR, "ml", "model_metrics.json")


@router.get("/forecast")
@router.get("/analytics/forecast-24h")
def api_forecast():
    return get_24h_forecast()


@router.get("/analytics/metrics")
def api_metrics():
    if not os.path.exists(METRICS_PATH):
        raise HTTPException(status_code=404, detail="model_metrics.json not found")
    with open(METRICS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


@router.post("/analytics/test-night-anomaly")
@router.post("/anomaly/test")
def api_night_anomaly(power_kw: float = 22.5):
    return check_night_anomaly(datetime(2026, 12, 25, 2, 0), power_kw)