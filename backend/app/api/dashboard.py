import csv
import datetime
import io
from typing import List
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Alert, AuditLog, Forecast, Reading, Zone
from ..schemas import (
    AuditLogOut,
    DashboardResponse,
    ForecastResponse,
    SettingsResponse,
    SettingsUpdateRequest,
)
from ..services.energy_logic import get_thresholds
from .telemetry import system_state

router = APIRouter()

DEVICE_OFFLINE_SECONDS = 10  # Flag device offline/stale if no telemetry in 10 s


@router.put("/settings/limit", response_model=SettingsResponse)
def update_settings(payload: SettingsUpdateRequest, db: Session = Depends(get_db)):
    """Update demand cap (kW), editable NPR/kWh tariff, mode, or PIR timeout."""
    changes = []

    if payload.limit_kw is not None:
        system_state["limit_kw"] = round(float(payload.limit_kw), 2)
        changes.append(f"limit_kw={system_state['limit_kw']}")

    if payload.tariff_npr_per_kwh is not None:
        system_state["tariff_npr_per_kwh"] = round(float(payload.tariff_npr_per_kwh), 2)
        changes.append(f"tariff={system_state['tariff_npr_per_kwh']}")

    if payload.mode is not None:
        system_state["mode"] = payload.mode
        changes.append(f"mode={system_state['mode']}")

    if payload.pir_timeout_seconds is not None:
        system_state["pir_timeout_seconds"] = int(payload.pir_timeout_seconds)
        changes.append(f"pir_timeout={system_state['pir_timeout_seconds']}s")

    if changes:
        db.add(AuditLog(
            zone_id=None,
            actor="ADMIN",
            action="UPDATE_SETTINGS",
            reason=", ".join(changes),
            previous_state=None,
            new_state=None,
            timestamp=datetime.datetime.utcnow(),
        ))
        try:
            db.commit()
        except Exception:
            db.rollback()
            raise

    thresholds = get_thresholds(system_state["limit_kw"])
    return {
        "limit_kw": system_state["limit_kw"],
        "shed_threshold_kw": thresholds["shed_threshold_kw"],
        "restore_threshold_kw": thresholds["restore_threshold_kw"],
        "tariff_npr_per_kwh": system_state["tariff_npr_per_kwh"],
        "mode": system_state["mode"],
        "pir_timeout_seconds": system_state["pir_timeout_seconds"],
    }


@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Return newest-first switching & settings audit history."""
    return (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc(), AuditLog.id.desc())
        .limit(limit)
        .all()
    )


@router.get("/audit-logs/export")
def export_audit_logs_csv(db: Session = Depends(get_db)):
    """Download all audit logs as a CSV file."""
    logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc(), AuditLog.id.desc()).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "id",
        "timestamp",
        "zone_id",
        "actor",
        "action",
        "reason",
        "previous_state",
        "new_state",
    ])
    for row in logs:
        writer.writerow([
            row.id,
            row.timestamp.isoformat() if row.timestamp else "",
            row.zone_id if row.zone_id is not None else "",
            row.actor,
            row.action,
            row.reason or "",
            row.previous_state if row.previous_state is not None else "",
            row.new_state if row.new_state is not None else "",
        ])

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=urjasense_audit_logs.csv"},
    )


@router.get("/forecast", response_model=ForecastResponse)
def get_forecast(db: Session = Depends(get_db)):
    """Return up to 24 hourly forecast rows from DB (honestly empty until ML runs)."""
    items = (
        db.query(Forecast)
        .order_by(Forecast.forecast_time.asc())
        .limit(24)
        .all()
    )
    model_name = items[0].model_name if items else "Pending"
    source = items[0].source if items else "SIMULATED"

    return {
        "model_name": model_name,
        "source": source,
        "metrics": {
            "model_name": model_name,
            "source": source,
            "mae": None,
            "rmse": None,
            "mape": None,
        },
        "forecast": items,
    }


@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard(db: Session = Depends(get_db)):
    """Unified live snapshot polled by the React dashboard every 1.5 s."""
    now = datetime.datetime.utcnow()

    zones = db.query(Zone).order_by(Zone.id).all()
    latest = (
        db.query(Reading)
        .order_by(Reading.timestamp.desc(), Reading.id.desc())
        .first()
    )
    alerts = (
        db.query(Alert)
        .order_by(Alert.timestamp.desc(), Alert.id.desc())
        .limit(20)
        .all()
    )
    audit_logs = (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc(), AuditLog.id.desc())
        .limit(20)
        .all()
    )
    forecasts = (
        db.query(Forecast)
        .order_by(Forecast.forecast_time.asc())
        .limit(24)
        .all()
    )

    thresholds = get_thresholds(system_state["limit_kw"])
    estimated_cost_npr = round(
        (system_state["cumulative_wh"] / 1000.0) * system_state["tariff_npr_per_kwh"],
        4,
    )

    if latest is not None:
        age_seconds = (now - latest.timestamp).total_seconds()
        device_online = age_seconds <= DEVICE_OFFLINE_SECONDS
        total_demand_kw = round(
            float(latest.scaled_kw if latest.scaled_kw is not None else latest.power), 2
        )
        source = latest.source
        last_updated = latest.timestamp
    else:
        device_online = False
        total_demand_kw = 0.0
        source = "SIMULATED"
        last_updated = None

    model_name = forecasts[0].model_name if forecasts else "Pending"
    forecast_source = forecasts[0].source if forecasts else "SIMULATED"

    return {
        "status_level": system_state["last_status_level"],
        "mode": system_state["mode"],
        "source": source,
        "device_online": device_online,
        "last_updated": last_updated,
        "total_demand_kw": total_demand_kw,
        "limit_kw": system_state["limit_kw"],
        "shed_threshold_kw": thresholds["shed_threshold_kw"],
        "restore_threshold_kw": thresholds["restore_threshold_kw"],
        "cumulative_wh": system_state["cumulative_wh"],
        "estimated_cost_npr": estimated_cost_npr,
        "tariff_npr_per_kwh": system_state["tariff_npr_per_kwh"],
        "zones": zones,
        "forecast": forecasts,
        "model_metrics": {
            "model_name": model_name,
            "source": forecast_source,
            "mae": None,
            "rmse": None,
            "mape": None,
        },
        "alerts": alerts,
        "audit_logs": audit_logs,
    }