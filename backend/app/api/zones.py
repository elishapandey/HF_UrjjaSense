import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AuditLog, Zone
from ..schemas import (
    ToggleZoneRequest,
    ToggleZoneResponse,
    ZoneCreateRequest,
    ZoneOut,
)

router = APIRouter()


@router.get("/zones", response_model=List[ZoneOut])
def list_zones(db: Session = Depends(get_db)):
    """Return all configured zones ordered by ID with confirmed & pending states."""
    return db.query(Zone).order_by(Zone.id).all()


@router.post("/zones", response_model=ZoneOut, status_code=201)
def create_zone(payload: ZoneCreateRequest, db: Session = Depends(get_db)):
    """Hot-add a new campus zone without restarting FastAPI."""
    clean_name = payload.name.strip()
    existing = db.query(Zone).filter(Zone.name == clean_name).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Zone '{clean_name}' already exists.",
        )

    new_zone = Zone(
        name=clean_name,
        priority=payload.priority,
        rated_kw=payload.rated_kw,
        relay_pin=payload.relay_pin,
        is_on=False,
        requested_on=None,
        auto_shed=False,
    )
    db.add(new_zone)
    db.flush()

    db.add(AuditLog(
        zone_id=new_zone.id,
        actor="ADMIN",
        action="ZONE_CREATED",
        reason=f"Added {new_zone.priority} zone '{new_zone.name}' ({new_zone.rated_kw} kW)",
        previous_state=None,
        new_state=False,
        timestamp=datetime.datetime.utcnow(),
    ))

    try:
        db.commit()
        db.refresh(new_zone)
    except Exception:
        db.rollback()
        raise

    return new_zone


@router.post("/zones/{zone_id}/toggle", response_model=ToggleZoneResponse)
def toggle_zone(
    zone_id: int,
    payload: Optional[ToggleZoneRequest] = None,
    db: Session = Depends(get_db),
):
    """
    Request a manual ON/OFF change (Confirmed-State Rule).
    Updates requested_on only — is_on updates once ESP32 confirms via /api/telemetry.
    """
    zone = db.query(Zone).filter(Zone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail=f"Zone {zone_id} not found.")

    req = payload or ToggleZoneRequest()
    current_reference = zone.requested_on if zone.requested_on is not None else zone.is_on
    desired_state = (not current_reference) if req.target_state is None else bool(req.target_state)

    now = datetime.datetime.utcnow()
    zone.requested_on = desired_state
    # Manual override clears auto_shed flag so hysteresis won't fight the admin
    zone.auto_shed = False

    db.add(AuditLog(
        zone_id=zone.id,
        actor=req.actor.strip(),
        action="MANUAL_ON" if desired_state else "MANUAL_OFF",
        reason=req.reason.strip(),
        previous_state=zone.is_on,
        new_state=desired_state,
        timestamp=now,
    ))

    try:
        db.commit()
        db.refresh(zone)
    except Exception:
        db.rollback()
        raise

    return {
        "status": "pending_confirmation",
        "message": (
            f"Requested {'ON' if desired_state else 'OFF'} for {zone.name}. "
            "Awaiting ESP32 physical state confirmation."
        ),
        "zone": zone,
    }