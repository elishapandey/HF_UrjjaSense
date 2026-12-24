import datetime
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Alert, AuditLog, Reading, Zone
from ..schemas import TelemetryRequest, TelemetryResponse
from ..services.energy_logic import (
    DEFAULT_LIMIT_KW,
    DEFAULT_PIR_TIMEOUT_SECONDS,
    DEFAULT_TARIFF_NPR_PER_KWH,
    calculate_energy_and_cost,
    evaluate_load_shedding,
    evaluate_pir_rule,
)

router = APIRouter()

PIR_ZONE_ID = 3  # Classroom Block A (PIR)
MAX_ELAPSED_SECONDS = 60.0  # Cap gap so idle test pauses don't spike Wh

# Shared runtime state (updated by settings routes in Mini-Project 4)
system_state: Dict[str, Any] = {
    "limit_kw": DEFAULT_LIMIT_KW,
    "tariff_npr_per_kwh": DEFAULT_TARIFF_NPR_PER_KWH,
    "mode": "AUTO",  # "AUTO" or "MANUAL"
    "pir_timeout_seconds": DEFAULT_PIR_TIMEOUT_SECONDS,
    "last_motion_time": None,
    "last_reading_time": None,
    "cumulative_wh": 0.0,
    "last_status_level": "NORMAL",
}


@router.post("/telemetry", response_model=TelemetryResponse)
def receive_telemetry(data: TelemetryRequest, db: Session = Depends(get_db)):
    now = datetime.datetime.utcnow()

    zones = db.query(Zone).order_by(Zone.id).all()
    if not zones:
        raise HTTPException(
            status_code=500,
            detail="No zones found in database. Run backend/seed.py first.",
        )

    zone_by_id = {z.id: z for z in zones}

    # 1. Confirmed-State Rule: update physical is_on ONLY from ESP32 relay_states
    if data.relay_states is not None:
        for z_key, physical_on in data.relay_states.items():
            try:
                z_id = int(z_key)
            except ValueError:
                continue
            zone = zone_by_id.get(z_id)
            if zone is None:
                continue
            zone.is_on = bool(physical_on)
            zone.last_updated = now
            # Clear pending request once ESP32 confirms matching physical state
            if zone.requested_on is not None and zone.requested_on == zone.is_on:
                zone.requested_on = None

    # 2. Calculate active campus demand (kW)
    # Priority: explicit scaled_kw -> sum of confirmed-ON zones -> raw data.power (for tests)
    if data.scaled_kw is not None:
        total_demand_kw = round(float(data.scaled_kw), 2)
    elif data.relay_states is not None:
        total_demand_kw = round(sum(z.rated_kw for z in zones if z.is_on), 2)
    else:
        total_demand_kw = round(float(data.power), 2)

    # 3. Incremental energy (Wh) & NPR cost calculation
    last_time = system_state["last_reading_time"]
    if last_time is not None:
        elapsed = min((now - last_time).total_seconds(), MAX_ELAPSED_SECONDS)
    else:
        elapsed = 1.5  # Default 1.5 s telemetry interval for first sample
    system_state["last_reading_time"] = now

    energy_info = calculate_energy_and_cost(
        power_w=total_demand_kw * 1000.0,
        elapsed_seconds=elapsed,
        tariff_npr_per_kwh=system_state["tariff_npr_per_kwh"],
    )
    system_state["cumulative_wh"] = round(
        system_state["cumulative_wh"] + energy_info["energy_wh"], 4
    )
    estimated_cost_npr = round(
        (system_state["cumulative_wh"] / 1000.0) * system_state["tariff_npr_per_kwh"],
        4,
    )

    # 4. Save timestamped reading with explicit data-source tag
    db.add(Reading(
        device_id=data.device_id,
        voltage=data.voltage,
        current=data.current,
        power=data.power,
        scaled_kw=total_demand_kw,
        motion_detected=data.motion_detected,
        source=data.source,
        timestamp=now,
    ))

    # 5. Evaluate 85% / 70% priority load-shedding rules
    zone_dicts = [
        {
            "id": z.id,
            "name": z.name,
            "priority": z.priority,
            "rated_kw": z.rated_kw,
            "is_on": z.is_on,
            "auto_shed": z.auto_shed,
        }
        for z in zones
    ]
    decision = evaluate_load_shedding(
        zones=zone_dicts,
        total_demand_kw=total_demand_kw,
        limit_kw=system_state["limit_kw"],
        mode=system_state["mode"],
    )

    # Start target_relays from current confirmed states (or pending requests)
    target_relays: Dict[str, bool] = {
        str(z.id): (z.requested_on if z.requested_on is not None else z.is_on)
        for z in zones
    }
    actions_out: List[Dict[str, Any]] = []
    shed_zone_ids = set()

    # Apply shedding/restore recommendations as requested targets + audit logs
    for act in decision["actions"]:
        z_id = act["zone_id"]
        zone = zone_by_id[z_id]
        new_state = act["new_state"]
        target_relays[str(z_id)] = new_state
        if act["action"] == "AUTO_SHED":
            shed_zone_ids.add(z_id)

        # Avoid duplicate audit logs while waiting for ESP32 confirmation
        if zone.requested_on != new_state:
            zone.requested_on = new_state
            zone.auto_shed = act["auto_shed"]
            db.add(AuditLog(
                zone_id=z_id,
                actor="AUTO_SHED",
                action=act["action"],
                reason=act["reason"],
                previous_state=zone.is_on,
                new_state=new_state,
                timestamp=now,
            ))

        actions_out.append({
            "zone_id": z_id,
            "name": zone.name,
            "action": act["action"],
            "new_state": new_state,
            "reason": act["reason"],
        })

    # 6. Evaluate PIR occupancy rule for Zone 3 (Classroom Block A)
    pir_zone = zone_by_id.get(PIR_ZONE_ID)
    if pir_zone is not None and system_state["mode"].upper() == "AUTO":
        can_turn_on = (
            PIR_ZONE_ID not in shed_zone_ids
            and round(decision["projected_demand_kw"] + pir_zone.rated_kw, 2)
            <= decision["shed_threshold_kw"]
        )
        pir_res = evaluate_pir_rule(
            zone_is_on=pir_zone.is_on,
            motion_detected=data.motion_detected,
            last_motion_time=system_state["last_motion_time"],
            now=now,
            timeout_seconds=system_state["pir_timeout_seconds"],
            can_turn_on=can_turn_on,
        )
        system_state["last_motion_time"] = pir_res["last_motion_time"]

        if pir_res["action"] is not None and PIR_ZONE_ID not in shed_zone_ids:
            new_state = pir_res["new_state"]
            target_relays[str(PIR_ZONE_ID)] = new_state
            if pir_zone.requested_on != new_state:
                pir_zone.requested_on = new_state
                if pir_res["action"] == "PIR_ON":
                    pir_zone.auto_shed = False
                db.add(AuditLog(
                    zone_id=PIR_ZONE_ID,
                    actor="PIR",
                    action=pir_res["action"],
                    reason=pir_res["reason"],
                    previous_state=pir_zone.is_on,
                    new_state=new_state,
                    timestamp=now,
                ))
            actions_out.append({
                "zone_id": PIR_ZONE_ID,
                "name": pir_zone.name,
                "action": pir_res["action"],
                "new_state": new_state,
                "reason": pir_res["reason"],
            })

    # 7. Create Alert on status transition (prevents spamming DB every 1.5 s)
    status_level = decision["status_level"]
    prev_status = system_state["last_status_level"]
    buzzer = status_level in ("SHED", "OVERLOAD") and prev_status not in ("SHED", "OVERLOAD")

    if status_level != prev_status and status_level in ("WARNING", "SHED", "OVERLOAD"):
        severity = "WARNING" if status_level == "WARNING" else "CRITICAL"
        alert_type = "WARNING" if status_level == "WARNING" else "OVERLOAD"
        db.add(Alert(
            alert_type=alert_type,
            severity=severity,
            message=(
                f"Demand {total_demand_kw:.2f} kW triggered {status_level} "
                f"(cap {system_state['limit_kw']:.1f} kW, shed > {decision['shed_threshold_kw']:.2f} kW)"
            ),
            is_resolved=False,
            timestamp=now,
        ))
    system_state["last_status_level"] = status_level

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "status": "success",
        "status_level": status_level,
        "buzzer": buzzer,
        "mode": system_state["mode"],
        "source": data.source,
        "total_demand_kw": total_demand_kw,
        "projected_demand_kw": decision["projected_demand_kw"],
        "limit_kw": system_state["limit_kw"],
        "shed_threshold_kw": decision["shed_threshold_kw"],
        "restore_threshold_kw": decision["restore_threshold_kw"],
        "cumulative_wh": system_state["cumulative_wh"],
        "estimated_cost_npr": estimated_cost_npr,
        "target_relays": target_relays,
        "actions": actions_out,
    }