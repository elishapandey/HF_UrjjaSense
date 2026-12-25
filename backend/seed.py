import os
import sys

# Make sure imports work whether run from root, backend/, or VS Code Play button
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text
from app.database import Base, SessionLocal, engine
from app.models import Zone

# Demo layout: 4 zones (relays) and 4 device groups (LEDs). Total: 38.2 kW | Limit: 41.0 kW
# The ESP32 firmware and the Zones page use these ids, so do not renumber them.
DEFAULT_ZONES = [
    {"id": 1, "name": "Security & Server Room", "priority": "CRITICAL", "rated_kw": 5.0,  "relay_pin": 13},
    {"id": 2, "name": "Fans (15 units)",        "priority": "FLEXIBLE", "rated_kw": 1.2,  "relay_pin": 33},
    {"id": 3, "name": "Bulbs (50 units, PIR)",  "priority": "FLEXIBLE", "rated_kw": 1.0,  "relay_pin": 18},
    {"id": 4, "name": "Computer Lab",           "priority": "FLEXIBLE", "rated_kw": 8.5,  "relay_pin": 25},
    {"id": 5, "name": "TVs (8 units)",          "priority": "FLEXIBLE", "rated_kw": 1.0,  "relay_pin": 19},
    {"id": 6, "name": "Campus Canteen",         "priority": "FLEXIBLE", "rated_kw": 6.5,  "relay_pin": 27},
    {"id": 7, "name": "Admin & Offices",        "priority": "FLEXIBLE", "rated_kw": 5.0,  "relay_pin": 26},
    # CRITICAL so that the Computer Lab is shed before the ACs
    {"id": 8, "name": "ACs (5 units)",          "priority": "CRITICAL", "rated_kw": 10.0, "relay_pin": 32},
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