import json
import os
from datetime import datetime
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.services.forecast import get_24h_forecast, check_night_anomaly

app = FastAPI(title="UrjaSense ML Test Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def health():
    return {"status": "ML test server live", "source": "SIMULATED"}


@app.get("/api/forecast")
@app.get("/api/analytics/forecast-24h")
def api_forecast():
    return get_24h_forecast()


@app.get("/api/analytics/metrics")
def api_metrics():
    metrics_path = os.path.join("ml", "model_metrics.json")
    with open(metrics_path, "r", encoding="utf-8") as f:
        return json.load(f)


@app.post("/api/analytics/test-night-anomaly")
def api_night_anomaly(power_kw: float = 22.5):
    return check_night_anomaly(datetime(2026, 12, 25, 2, 0), power_kw)
