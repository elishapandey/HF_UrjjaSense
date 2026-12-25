"""
UrjaSense - Unified Dashboard, Analytics & Settings Router
Provides live system telemetry, confirmed zone states, ML 24h load forecasts,
audit logs with resolved zone names, CSV import/export, and demo anomaly triggers.
"""
import csv
import io
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Alert, AuditLog, Forecast, Reading, Setting, Zone
from ..schemas import (
    AuditLogOut,
    DashboardResponse,
    PirDemoRequest,
    SettingsResponse,
    SettingsUpdateRequest,
)
from ..services.energy_logic import evaluate_load_shedding
from ..services.system_state import (
    PIR_ZONE_ID,
    get_system_settings,
    pir_idle_seconds,
    system_state,
)

# Resilient import for Alisha's ML forecasting service
try:
    from ..services.forecast import get_24h_prediction, get_model_metrics
except ImportError:
    try:
        from ..services import forecast as forecast_service
        get_24h_prediction = getattr(forecast_service, "get_24h_prediction", None)
        get_model_metrics = getattr(forecast_service, "get_model_metrics", None)
    except Exception:
        get_24h_prediction = None
        get_model_metrics = None

router = APIRouter(tags=["Dashboard & Settings"])


# ------------------------------------------------------------------
# Helper Functions
# ------------------------------------------------------------------
def as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """DB times are UTC without a zone. Mark them, or browsers read them as local time."""
    if dt is None or dt.tzinfo is not None:
        return dt
    return dt.replace(tzinfo=timezone.utc)


def generate_synthetic_24h_forecast(base_kw: float = 24.0):
    """Fallback smooth 24-hour campus load curve matching Master Guide patterns."""
    now = datetime.utcnow()
    hourly_factors = [
        0.35, 0.32, 0.30, 0.31, 0.34, 0.40,
        0.55, 0.70, 0.85, 0.95, 0.98, 0.88,
        0.80, 0.75, 0.82, 0.90, 0.94, 0.99,
        1.02, 0.92, 0.80, 0.65, 0.50, 0.40
    ]
    forecast_list = []
    for h in range(24):
        target_time = (now + timedelta(hours=h + 1)).replace(minute=0, second=0, microsecond=0)
        hour_of_day = target_time.hour
        val = round(base_kw * hourly_factors[hour_of_day], 2)
        forecast_list.append({
            "hour": target_time.strftime("%H:00"),
            "predicted_kw": val,
            "timestamp": target_time.isoformat()
        })
    return forecast_list


# ------------------------------------------------------------------
# 1. PRIMARY UNIFIED DASHBOARD ENDPOINT
# ------------------------------------------------------------------
@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard(db: Session = Depends(get_db)):
    limit_kw, tariff_npr, auto_mode = get_system_settings(db)

    zones = db.query(Zone).order_by(Zone.id).all()
    active_kw_from_zones = sum(z.rated_kw for z in zones if getattr(z, "is_on", False))

    latest_reading = (
        db.query(Reading)
        .filter(Reading.source != "CSV_IMPORT")  # Imported history is not live demand
        .order_by(Reading.timestamp.desc())
        .first()
    )

    if latest_reading:
        # scaled_kw is the campus demand; power is only the watts measured on the demo board
        if latest_reading.scaled_kw is not None:
            current_demand_kw = round(latest_reading.scaled_kw, 2)
        else:
            current_demand_kw = round(latest_reading.power / 1000.0, 2)
        data_source = getattr(latest_reading, "source", "SIMULATED")
        last_updated = latest_reading.timestamp
    else:
        current_demand_kw = round(active_kw_from_zones if active_kw_from_zones > 0 else 18.5, 2)
        data_source = "SIMULATED"
        last_updated = datetime.utcnow()

    # Same rules as telemetry, so the dashboard and the ESP32 always agree
    decision = evaluate_load_shedding(
        zones=[
            {
                "id": z.id,
                "name": z.name,
                "priority": z.priority,
                "rated_kw": z.rated_kw,
                "is_on": z.is_on,
                "auto_shed": z.auto_shed,
            }
            for z in zones
        ],
        total_demand_kw=current_demand_kw,
        limit_kw=limit_kw,
        mode="AUTO" if auto_mode else "MANUAL",
    )
    status_level = decision["status_level"]

    # Energy counted from telemetry since the server started
    cumulative_wh = system_state["cumulative_wh"]
    total_energy_kwh = round(cumulative_wh / 1000.0, 4)
    estimated_cost_npr = round(total_energy_kwh * tariff_npr, 2)
    estimated_savings_npr = round(estimated_cost_npr * 0.14, 2)

    db_forecasts = (
        db.query(Forecast)
        .order_by(Forecast.forecast_time.asc())
        .limit(24)
        .all()
    )

    if db_forecasts and len(db_forecasts) >= 12:
        forecast_data = [
            {
                "hour": f.forecast_time.strftime("%H:00"),
                "predicted_kw": round(f.predicted_kw, 2),
                "timestamp": f.forecast_time.isoformat()
            }
            for f in db_forecasts
        ]
    elif callable(get_24h_prediction):
        try:
            forecast_data = get_24h_prediction()
        except Exception:
            forecast_data = generate_synthetic_24h_forecast(base_kw=current_demand_kw or 28.0)
    else:
        forecast_data = generate_synthetic_24h_forecast(base_kw=current_demand_kw or 28.0)

    alerts = (
        db.query(Alert)
        .order_by(Alert.timestamp.desc())
        .limit(10)
        .all()
    )

    raw_logs = (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc())
        .limit(25)
        .all()
    )
    zone_name_map = {z.id: z.name for z in zones}

    formatted_audit_logs = []
    for log in raw_logs:
        resolved_name = (
            getattr(log, "zone_name", None)
            or zone_name_map.get(getattr(log, "zone_id", None))
            or "Campus Grid"
        )
        formatted_audit_logs.append(
            AuditLogOut(
                id=log.id,
                zone_id=getattr(log, "zone_id", None),
                zone_name=resolved_name,
                zone=resolved_name,
                actor=log.actor or "System",
                action=log.action or "SWITCH",
                reason=log.reason or "Automatic Rule",
                previous_state=getattr(log, "previous_state", None),
                new_state=getattr(log, "new_state", None),
                timestamp=as_utc(log.timestamp or datetime.utcnow()),
            )
        )

    formatted_zones = [
        {
            "id": z.id,
            "name": z.name,
            "priority": z.priority,
            "rated_kw": z.rated_kw,
            "relay_pin": z.relay_pin,
            "gpio": z.relay_pin,
            "is_on": z.is_on,
            "requested_on": z.requested_on,
            "auto_shed": z.auto_shed,
            "last_updated": as_utc(z.last_updated),
            "pir_active": system_state["motion_active"] if z.id == PIR_ZONE_ID else None,
            "pir_idle_seconds": pir_idle_seconds() if z.id == PIR_ZONE_ID else None,
        }
        for z in zones
    ]
    formatted_alerts = [
        {
            "id": a.id,
            "zone_id": a.zone_id,
            "alert_type": a.alert_type,
            "message": a.message,
            "severity": a.severity,
            "is_resolved": a.is_resolved,
            "timestamp": as_utc(a.timestamp),
        }
        for a in alerts
    ]
    ml_metrics_obj = get_model_metrics() if callable(get_model_metrics) else None

    return {
        "current_demand_kw": current_demand_kw,
        "total_demand_kw": current_demand_kw,
        "limit_kw": limit_kw,
        "current_limit_kw": limit_kw,
        "demand_limit_kw": limit_kw,
        "shed_threshold_kw": round(limit_kw * 0.85, 2),
        "restore_threshold_kw": round(limit_kw * 0.70, 2),
        "status_level": status_level,
        "auto_mode": auto_mode,
        "mode": "AUTO" if auto_mode else "MANUAL",
        "zones": formatted_zones,
        "forecast": forecast_data,
        "model_metrics": {
            "model_name": ml_metrics_obj.get("model_name") if ml_metrics_obj else "HistGradientBoosting (24h Smooth)",
            "source": ml_metrics_obj.get("source", "SIMULATED") if ml_metrics_obj else "SIMULATED",
            "mae": ml_metrics_obj.get("mae") if ml_metrics_obj else None,
            "rmse": ml_metrics_obj.get("rmse") if ml_metrics_obj else None,
            "mape": ml_metrics_obj.get("mape") if ml_metrics_obj else None,
        },
        "alerts": formatted_alerts,
        "audit_logs": formatted_audit_logs,
        "total_energy_kwh": total_energy_kwh,
        "cumulative_wh": round(cumulative_wh, 2),
        "estimated_cost_npr": estimated_cost_npr,
        "estimated_savings_npr": estimated_savings_npr,
        "tariff_npr": tariff_npr,
        "tariff_npr_kwh": tariff_npr,
        "tariff_npr_per_kwh": tariff_npr,
        "raw_dc": {
            "voltage": latest_reading.voltage,
            "current": latest_reading.current,
            "power": latest_reading.power,
        } if latest_reading else None,
        "data_source": data_source,
        "source": data_source,
        "last_updated": as_utc(last_updated)
    }


# ------------------------------------------------------------------
# 2. AUDIT LOGS ENDPOINTS (FIXES 404)
# ------------------------------------------------------------------
@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db)
):
    """Returns the list of recent audit logs with populated zone names."""
    raw_logs = (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc())
        .limit(limit)
        .all()
    )
    zone_name_map = {z.id: z.name for z in db.query(Zone).all()}

    output = []
    for log in raw_logs:
        resolved_name = (
            getattr(log, "zone_name", None)
            or zone_name_map.get(getattr(log, "zone_id", None))
            or "Campus Grid"
        )
        output.append(
            AuditLogOut(
                id=log.id,
                zone_id=getattr(log, "zone_id", None),
                zone_name=resolved_name,
                zone=resolved_name,
                actor=log.actor or "System",
                action=log.action or "SWITCH",
                reason=log.reason or "Automatic Rule",
                previous_state=getattr(log, "previous_state", None),
                new_state=getattr(log, "new_state", None),
                timestamp=as_utc(log.timestamp or datetime.utcnow()),
            )
        )
    return output


@router.get("/audit-logs/export")
@router.get("/dashboard/audit-logs/export")
def export_audit_logs_csv(db: Session = Depends(get_db)):
    """Exports all switching history as a downloadable CSV."""
    logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).all()
    zones = {z.id: z.name for z in db.query(Zone).all()}

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Timestamp (UTC)", "Zone Name", "Actor", "Action", "Reason", "Previous State", "New State"])

    for log in logs:
        zone_title = getattr(log, "zone_name", None) or zones.get(getattr(log, "zone_id", None)) or "System"
        writer.writerow([
            log.id,
            log.timestamp.isoformat() if log.timestamp else "",
            zone_title,
            log.actor,
            log.action,
            log.reason or "",
            log.previous_state if getattr(log, "previous_state", None) is not None else "",
            log.new_state if getattr(log, "new_state", None) is not None else ""
        ])

    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=urjasense_audit_logs.csv"}
    )


# ------------------------------------------------------------------
# 3. RUNTIME SETTINGS & LIMIT CONTROLS (FIXES 500)
# ------------------------------------------------------------------
@router.get("/settings", response_model=SettingsResponse)
def get_settings(db: Session = Depends(get_db)):
    limit_kw, tariff_npr, auto_mode = get_system_settings(db)
    return {
        "limit_kw": limit_kw,
        "demand_limit_kw": limit_kw,
        "tariff_npr": tariff_npr,
        "tariff_npr_kwh": tariff_npr,
        "auto_mode": auto_mode,
        "mode": "AUTO" if auto_mode else "MANUAL",
    }


@router.put("/settings/limit", response_model=SettingsResponse)
@router.put("/settings", response_model=SettingsResponse)
def update_settings(payload: SettingsUpdateRequest, db: Session = Depends(get_db)):
    def upsert(key: str, val: str):
        row = db.query(Setting).filter(Setting.key == key).first()
        if not row:
            row = Setting(key=key, value=val)
            db.add(row)
        else:
            row.value = val

    new_limit = payload.limit_kw if payload.limit_kw is not None else payload.demand_limit_kw
    if new_limit is not None:
        upsert("demand_limit_kw", str(new_limit))
        upsert("limit_kw", str(new_limit))

    new_tariff = next(
        (
            t for t in (payload.tariff_npr, payload.tariff_npr_kwh, payload.tariff_npr_per_kwh)
            if t is not None
        ),
        None,
    )
    if new_tariff is not None:
        upsert("tariff_npr", str(new_tariff))
        upsert("tariff_npr_kwh", str(new_tariff))

    # The frontend sends mode ("AUTO" | "MANUAL"); auto_mode (bool) also works
    new_auto = payload.auto_mode
    if payload.mode is not None:
        new_auto = payload.mode == "AUTO"
    if new_auto is not None:
        upsert("auto_mode", "true" if new_auto else "false")

    db.flush()
    limit_kw, tariff_npr, auto_mode = get_system_settings(db)
    mode = "AUTO" if auto_mode else "MANUAL"

    db.add(AuditLog(
        timestamp=datetime.utcnow(),
        actor="ADMIN",
        action="CONFIG_UPDATE",
        reason=f"Limit: {limit_kw} kW | Tariff: Rs {tariff_npr}/kWh | Mode: {mode}",
    ))
    db.commit()

    return {
        "limit_kw": limit_kw,
        "demand_limit_kw": limit_kw,
        "tariff_npr": tariff_npr,
        "tariff_npr_kwh": tariff_npr,
        "auto_mode": auto_mode,
        "mode": mode,
    }


# ------------------------------------------------------------------
# 4. CSV METER DATA IMPORT (source='CSV_IMPORT')
# ------------------------------------------------------------------
@router.post("/import-csv")
async def import_meter_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")

    contents = await file.read()
    decoded = contents.decode("utf-8").splitlines()
    reader = csv.DictReader(decoded)

    imported_count = 0
    for row in reader:
        try:
            ts_str = row.get("timestamp") or row.get("time") or row.get("datetime")
            ts = datetime.fromisoformat(ts_str) if ts_str else datetime.utcnow()
            v = float(row.get("voltage", 230.0))
            c = float(row.get("current", 0.0))
            p = float(row.get("power", row.get("power_w", v * c)))

            reading = Reading(
                device_id=row.get("device_id") or "csv-import",
                timestamp=ts,
                voltage=v,
                current=c,
                power=p,
                source="CSV_IMPORT"
            )
            db.add(reading)
            imported_count += 1
        except Exception:
            continue

    db.commit()
    return {
        "status": "success",
        "imported_rows": imported_count,
        "source": "CSV_IMPORT",
        "message": f"Successfully imported {imported_count} historical rows with CSV_IMPORT tag."
    }


# ------------------------------------------------------------------
# 5. DEMO NIGHT ANOMALY TRIGGER
# ------------------------------------------------------------------
@router.post("/alerts/test-anomaly")
def trigger_test_anomaly(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    fake_night_time = now.replace(hour=2, minute=15, second=0)
    if fake_night_time > now:
        fake_night_time -= timedelta(days=1)  # A future reading would replace the live one

    anomaly_reading = Reading(
        device_id="demo-anomaly",
        timestamp=fake_night_time,
        voltage=228.4,
        current=96.5,
        power=22040.0,
        scaled_kw=22.04,
        source="SIMULATED"
    )
    db.add(anomaly_reading)

    alert = Alert(
        timestamp=datetime.utcnow(),
        alert_type="NIGHT_ANOMALY",
        severity="WARNING",
        message="NIGHT_ANOMALY (Campus Canteen & Labs): High demand (22.04 kW) detected outside operational hours (00:00–05:00)."
    )
    db.add(alert)

    audit = AuditLog(
        timestamp=datetime.utcnow(),
        action="FLAGGED",
        reason="NIGHT_ANOMALY: Campus Canteen & Labs (Demo Trigger)",
        actor="System Anomaly Engine"
    )
    db.add(audit)

    db.commit()
    return {
        "status": "triggered",
        "type": "NIGHT_ANOMALY",
        "time": "02:15 AM",
        "demand_kw": 22.04,
        "message": "Demo night anomaly injected. Check UI AlertsPanel and AuditLogTable."
    }


# ------------------------------------------------------------------
# 6. PIR DEMO BUTTONS
# ------------------------------------------------------------------
@router.post("/demo/pir-motion")
def demo_pir_motion(payload: PirDemoRequest):
    """
    motion_detected=false: report the room as empty, so the PIR rule turns the zone OFF
    after the idle time. motion_detected=true: report motion once and use the real sensor again.
    """
    system_state["demo_room_empty"] = not payload.motion_detected
    system_state["demo_motion_pulse"] = payload.motion_detected
    system_state["motion_active"] = payload.motion_detected
    return {"ok": True, "pir_active": payload.motion_detected}
