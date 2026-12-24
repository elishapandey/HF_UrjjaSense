import datetime
from typing import Any, Dict, List, Optional

DEFAULT_LIMIT_KW = 41.0
DEFAULT_TARIFF_NPR_PER_KWH = 11.0
SHED_RATIO = 0.85      # > 85% (34.85 kW) -> shed flexible zones
RESTORE_RATIO = 0.70   # < 70% (28.70 kW) -> restore auto-shed zones
DEFAULT_PIR_TIMEOUT_SECONDS = 15


def get_thresholds(limit_kw: float = DEFAULT_LIMIT_KW) -> Dict[str, float]:
    """Return shed (>85%) and restore (<70%) thresholds in kW."""
    return {
        "shed_threshold_kw": round(limit_kw * SHED_RATIO, 2),
        "restore_threshold_kw": round(limit_kw * RESTORE_RATIO, 2),
    }


def calculate_energy_and_cost(
    power_w: float,
    elapsed_seconds: float,
    tariff_npr_per_kwh: float = DEFAULT_TARIFF_NPR_PER_KWH,
) -> Dict[str, float]:
    """Calculate incremental energy (Wh/kWh) and NPR cost for one interval."""
    safe_power_w = max(float(power_w), 0.0)
    safe_elapsed = max(float(elapsed_seconds), 0.0)
    energy_wh = safe_power_w * (safe_elapsed / 3600.0)
    energy_kwh = energy_wh / 1000.0
    cost_npr = energy_kwh * float(tariff_npr_per_kwh)
    return {
        "energy_wh": round(energy_wh, 4),
        "energy_kwh": round(energy_kwh, 6),
        "cost_npr": round(cost_npr, 4),
    }


def evaluate_load_shedding(
    zones: List[Dict[str, Any]],
    total_demand_kw: float,
    limit_kw: float = DEFAULT_LIMIT_KW,
    mode: str = "AUTO",
) -> Dict[str, Any]:
    """
    Pure priority load-shedding and hysteresis restoration decision engine.

    Each zone dict expects:
      id, name, priority ("CRITICAL" | "FLEXIBLE"), rated_kw, is_on, auto_shed
    """
    thresholds = get_thresholds(limit_kw)
    shed_limit = thresholds["shed_threshold_kw"]
    restore_limit = thresholds["restore_threshold_kw"]

    projected = round(float(total_demand_kw), 2)
    actions: List[Dict[str, Any]] = []
    buzzer = False

    if projected > shed_limit:
        status_level = "SHED"
        buzzer = True
    elif projected >= restore_limit:
        status_level = "WARNING"
    else:
        status_level = "NORMAL"

    # MANUAL mode only reports alerts/status — never auto-switches relays
    if mode.upper() != "AUTO":
        if projected > shed_limit:
            status_level = "OVERLOAD"
        return {
            "status_level": status_level,
            "buzzer": buzzer,
            "shed_threshold_kw": shed_limit,
            "restore_threshold_kw": restore_limit,
            "projected_demand_kw": projected,
            "actions": actions,
        }

    # Case 1: Demand > 85% -> Shed ON FLEXIBLE zones from highest kW to lowest
    if projected > shed_limit:
        shed_candidates = sorted(
            [
                z for z in zones
                if z.get("priority", "").upper() == "FLEXIBLE" and z.get("is_on", False)
            ],
            key=lambda z: float(z["rated_kw"]),
            reverse=True,
        )

        for z in shed_candidates:
            if projected <= shed_limit:
                break
            kw = float(z["rated_kw"])
            projected = round(projected - kw, 2)
            actions.append({
                "zone_id": z["id"],
                "name": z["name"],
                "action": "AUTO_SHED",
                "previous_state": True,
                "new_state": False,
                "auto_shed": True,
                "reason": (
                    f"Demand {total_demand_kw:.2f} kW exceeded 85% limit "
                    f"({shed_limit:.2f} kW)"
                ),
            })

        # Still over 85% even with all flexible zones OFF -> OVERLOAD
        if projected > shed_limit:
            status_level = "OVERLOAD"

    # Case 2: Demand < 70% -> Restore previously auto-shed zones while staying <= 70%
    elif projected < restore_limit:
        restore_candidates = sorted(
            [
                z for z in zones
                if z.get("priority", "").upper() == "FLEXIBLE"
                and not z.get("is_on", False)
                and z.get("auto_shed", False)
            ],
            key=lambda z: float(z["rated_kw"]),
        )

        for z in restore_candidates:
            kw = float(z["rated_kw"])
            if round(projected + kw, 2) <= restore_limit:
                projected = round(projected + kw, 2)
                actions.append({
                    "zone_id": z["id"],
                    "name": z["name"],
                    "action": "AUTO_RESTORE",
                    "previous_state": False,
                    "new_state": True,
                    "auto_shed": False,
                    "reason": (
                        f"Demand below 70% restore threshold "
                        f"({restore_limit:.2f} kW)"
                    ),
                })

    return {
        "status_level": status_level,
        "buzzer": buzzer,
        "shed_threshold_kw": shed_limit,
        "restore_threshold_kw": restore_limit,
        "projected_demand_kw": projected,
        "actions": actions,
    }


def evaluate_pir_rule(
    zone_is_on: bool,
    motion_detected: bool,
    last_motion_time: Optional[datetime.datetime],
    now: datetime.datetime,
    timeout_seconds: int = DEFAULT_PIR_TIMEOUT_SECONDS,
    can_turn_on: bool = True,
) -> Dict[str, Any]:
    """
    PIR occupancy rule for Classroom Block A (Zone 3).
    Returns updated last_motion_time and optional action ("PIR_OFF" or "PIR_ON").
    """
    if motion_detected:
        if not zone_is_on and can_turn_on:
            return {
                "last_motion_time": now,
                "action": "PIR_ON",
                "new_state": True,
                "reason": "Occupancy Detected (PIR)",
            }
        return {
            "last_motion_time": now,
            "action": None,
            "new_state": zone_is_on,
            "reason": None,
        }

    # First boot with no motion yet -> start countdown safely
    if last_motion_time is None:
        return {
            "last_motion_time": now,
            "action": None,
            "new_state": zone_is_on,
            "reason": None,
        }

    idle_seconds = (now - last_motion_time).total_seconds()
    if zone_is_on and idle_seconds >= timeout_seconds:
        return {
            "last_motion_time": last_motion_time,
            "action": "PIR_OFF",
            "new_state": False,
            "reason": "No Occupancy Detected (PIR)",
        }

    return {
        "last_motion_time": last_motion_time,
        "action": None,
        "new_state": zone_is_on,
        "reason": None,
    }