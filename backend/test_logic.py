import datetime
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.services.energy_logic import (
    calculate_energy_and_cost,
    evaluate_load_shedding,
    evaluate_pir_rule,
)


def make_zones(all_on=True):
    return [
        {"id": 1, "name": "Server & Security",       "priority": "CRITICAL", "rated_kw": 5.0,  "is_on": all_on, "auto_shed": False},
        {"id": 2, "name": "Hostel Essentials",       "priority": "CRITICAL", "rated_kw": 6.0,  "is_on": all_on, "auto_shed": False},
        {"id": 3, "name": "Classroom Block A (PIR)", "priority": "FLEXIBLE", "rated_kw": 5.4,  "is_on": all_on, "auto_shed": False},
        {"id": 4, "name": "Computer Lab",            "priority": "FLEXIBLE", "rated_kw": 8.5,  "is_on": all_on, "auto_shed": False},
        {"id": 5, "name": "Mechanical Workshop",     "priority": "FLEXIBLE", "rated_kw": 11.5, "is_on": all_on, "auto_shed": False},
        {"id": 6, "name": "Campus Canteen",          "priority": "FLEXIBLE", "rated_kw": 6.5,  "is_on": all_on, "auto_shed": False},
        {"id": 7, "name": "Admin & Offices",         "priority": "FLEXIBLE", "rated_kw": 5.0,  "is_on": all_on, "auto_shed": False},
        {"id": 8, "name": "Hostel Water Pumps",      "priority": "FLEXIBLE", "rated_kw": 9.0,  "is_on": all_on, "auto_shed": False},
    ]


# 1. Normal (< 70%)
r1 = evaluate_load_shedding(make_zones(), total_demand_kw=25.0)
assert r1["status_level"] == "NORMAL" and not r1["buzzer"] and r1["actions"] == []

# 2. Warning (70% - 85%)
r2 = evaluate_load_shedding(make_zones(), total_demand_kw=31.0)
assert r2["status_level"] == "WARNING" and not r2["buzzer"] and r2["actions"] == []

# 3. Greedy shed (> 85%): 56.9 -> sheds [5] 11.5, [8] 9.0, [4] 8.5 -> 27.9 kW
r3 = evaluate_load_shedding(make_zones(), total_demand_kw=56.9)
assert r3["status_level"] == "SHED" and r3["buzzer"]
assert [a["zone_id"] for a in r3["actions"]] == [5, 8, 4]
assert r3["projected_demand_kw"] == 27.9

# 4. Critical zones protected -> OVERLOAD if no flexible zones ON
z_crit = make_zones(all_on=False)
z_crit[0]["is_on"] = True
z_crit[1]["is_on"] = True
r4 = evaluate_load_shedding(z_crit, total_demand_kw=36.0)
assert r4["status_level"] == "OVERLOAD" and r4["actions"] == []

# 5. Hysteresis restore (< 70%): only auto_shed zones that fit <= 28.70 kW restore
z_res = make_zones(all_on=True)
z_res[4]["is_on"], z_res[4]["auto_shed"] = False, True  # Workshop 11.5
z_res[7]["is_on"], z_res[7]["auto_shed"] = False, True  # Pumps 9.0
z_res[3]["is_on"], z_res[3]["auto_shed"] = False, True  # Lab 8.5
r5 = evaluate_load_shedding(z_res, total_demand_kw=18.0)
assert r5["status_level"] == "NORMAL"
assert [a["zone_id"] for a in r5["actions"]] == [4]  # 18.0 + 8.5 = 26.5 <= 28.70
assert r5["projected_demand_kw"] == 26.5

# 6. MANUAL mode does not auto-shed
r6 = evaluate_load_shedding(make_zones(), total_demand_kw=56.9, mode="MANUAL")
assert r6["status_level"] == "OVERLOAD" and r6["actions"] == []

# 7. PIR 15-second idle rule
t0 = datetime.datetime(2026, 12, 24, 12, 0, 0)
p_wait = evaluate_pir_rule(True, False, t0, t0 + datetime.timedelta(seconds=10))
p_off = evaluate_pir_rule(True, False, t0, t0 + datetime.timedelta(seconds=15))
p_on = evaluate_pir_rule(False, True, t0, t0 + datetime.timedelta(seconds=20))
assert p_wait["action"] is None
assert p_off["action"] == "PIR_OFF" and p_off["new_state"] is False
assert p_on["action"] == "PIR_ON" and p_on["new_state"] is True

# 8. Energy & NPR cost math: 1000 W for 3600 s = 1000 Wh = 1 kWh = NPR 11.0
e = calculate_energy_and_cost(power_w=1000.0, elapsed_seconds=3600.0, tariff_npr_per_kwh=11.0)
assert e["energy_wh"] == 1000.0 and e["energy_kwh"] == 1.0 and e["cost_npr"] == 11.0

# 9. Demo layout: ACs and fans push 25.0 kW to 36.2 kW, and only the Computer Lab is shed
from seed import DEFAULT_ZONES

demo = [{**z, "is_on": z["id"] in (1, 6, 7, 4, 8, 2), "auto_shed": False} for z in DEFAULT_ZONES]
r9 = evaluate_load_shedding(demo, total_demand_kw=sum(z["rated_kw"] for z in demo if z["is_on"]))
assert r9["status_level"] == "SHED" and r9["projected_demand_kw"] == 27.7
assert [a["zone_id"] for a in r9["actions"]] == [4]

print("ALL 9 LOGIC TESTS PASSED!")