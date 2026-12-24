import os
import sys

# Make sure imports work whether run from root, backend/, or VS Code Play button
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text
from app.database import Base, SessionLocal, engine
from app.models import Zone

# Master 8-Zone Campus Reference Model (Total: 56.9 kW | Limit: 41.0 kW)
DEFAULT_ZONES = [
    {"id": 1, "name": "Server & Security",        "priority": "CRITICAL", "rated_kw": 5.0,  "relay_pin": 13},
    {"id": 2, "name": "Hostel Essentials",        "priority": "CRITICAL", "rated_kw": 6.0,  "relay_pin": 16},
    {"id": 3, "name": "Classroom Block A (PIR)",  "priority": "FLEXIBLE", "rated_kw": 5.4,  "relay_pin": 27},
    {"id": 4, "name": "Computer Lab",             "priority": "FLEXIBLE", "rated_kw": 8.5,  "relay_pin": 26},
    {"id": 5, "name": "Mechanical Workshop",      "priority": "FLEXIBLE", "rated_kw": 11.5, "relay_pin": 25},
    {"id": 6, "name": "Campus Canteen",           "priority": "FLEXIBLE", "rated_kw": 6.5,  "relay_pin": 33},
    {"id": 7, "name": "Admin & Offices",          "priority": "FLEXIBLE", "rated_kw": 5.0,  "relay_pin": 18},
    {"id": 8, "name": "Hostel Water Pumps",       "priority": "FLEXIBLE", "rated_kw": 9.0,  "relay_pin": 19},
]


def seed_zones():
    # Ensure tables exist (safe no-op if already created)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        added = 0
        for z in DEFAULT_ZONES:
            existing = db.query(Zone).filter(Zone.id == z["id"]).first()
            if existing:
                continue
            db.add(Zone(
                id=z["id"],
                name=z["name"],
                priority=z["priority"],
                rated_kw=z["rated_kw"],
                relay_pin=z["relay_pin"],
                is_on=False,
                requested_on=None,
                auto_shed=False,
            ))
            added += 1

        db.commit()

        # Sync PostgreSQL ID sequence so future POST /api/zones starts at ID 9
        if engine.dialect.name == "postgresql":
            db.execute(text(
                "SELECT setval("
                "pg_get_serial_sequence('zones', 'id'), "
                "COALESCE((SELECT MAX(id) FROM zones), 1), "
                "true);"
            ))
            db.commit()

        # Verify & print what is in the DB
        zones = db.query(Zone).order_by(Zone.id).all()
        total_kw = sum(z.rated_kw for z in zones)
        print(f"Seed complete. Added {added} new zone(s). Total zones: {len(zones)} ({total_kw:.1f} kW)")
        for z in zones:
            print(f"  [{z.id}] {z.name} | {z.priority} | {z.rated_kw} kW | GPIO {z.relay_pin} | ON={z.is_on}")
    except Exception as e:
        db.rollback()
        print(f"Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_zones()