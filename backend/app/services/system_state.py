"""Settings and runtime state shared by the telemetry, zones and dashboard routes."""
import datetime
from typing import Any, Dict, Tuple

from sqlalchemy.orm import Session

from ..models import Setting
from .energy_logic import (
    DEFAULT_LIMIT_KW,
    DEFAULT_PIR_TIMEOUT_SECONDS,
    DEFAULT_TARIFF_NPR_PER_KWH,
)

PIR_ZONE_ID = 3  # Bulbs

# In memory only, so it resets when the server restarts.
# Limit, tariff and mode are refreshed from the settings table on each reading.
system_state: Dict[str, Any] = {
    "limit_kw": DEFAULT_LIMIT_KW,
    "tariff_npr_per_kwh": DEFAULT_TARIFF_NPR_PER_KWH,
    "mode": "AUTO",  # "AUTO" or "MANUAL"
    "pir_timeout_seconds": DEFAULT_PIR_TIMEOUT_SECONDS,
    "last_motion_time": None,
    "motion_active": True,
    "last_reading_time": None,
    "cumulative_wh": 0.0,
    "last_status_level": "NORMAL",
    # PIR demo buttons on the Zones page
    "demo_room_empty": False,    # True = ignore the real sensor and report no motion
    "demo_motion_pulse": False,  # True = count the next reading as motion
}


def get_system_settings(db: Session) -> Tuple[float, float, bool]:
    """Return (limit_kw, tariff_npr, auto_mode), using Master Guide defaults for unset values."""
    rows = {s.key: s.value for s in db.query(Setting).all()}

    limit_kw = float(rows.get("demand_limit_kw") or rows.get("limit_kw") or DEFAULT_LIMIT_KW)
    tariff_npr = float(
        rows.get("tariff_npr_kwh") or rows.get("tariff_npr") or DEFAULT_TARIFF_NPR_PER_KWH
    )
    auto_mode = (rows.get("auto_mode") or "true").lower() in ("true", "1", "yes")

    return limit_kw, tariff_npr, auto_mode


def resolve_motion(sensor_motion: bool) -> bool:
    """Apply the PIR demo buttons on top of the real sensor value."""
    if system_state["demo_room_empty"]:
        motion = False
    else:
        motion = sensor_motion or system_state["demo_motion_pulse"]
    system_state["demo_motion_pulse"] = False
    system_state["motion_active"] = motion
    return motion


def pir_idle_seconds() -> int:
    last = system_state["last_motion_time"]
    if last is None or system_state["motion_active"]:
        return 0
    return int((datetime.datetime.utcnow() - last).total_seconds())
