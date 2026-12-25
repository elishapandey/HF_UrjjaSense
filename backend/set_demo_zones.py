"""
Sets the 8 rows of the zones table to the demo layout in seed.py.
seed.py only adds missing zones, so use this when the database has older ones.

Run it from the backend folder:
    python set_demo_zones.py

It changes the database that the backend uses: DATABASE_URL from .env, or the
local SQLite file. It only updates zones 1 to 8. Readings and logs stay.
"""
import sys

from app.database import Base, SessionLocal, engine
from app.models import Zone
from seed import DEFAULT_ZONES


def main():
    kind = engine.dialect.name
    print(f"Database: {kind}")
    if kind != "sqlite":
        print("This is a shared database. Everyone on the team will see the change.")
        if input("Type yes to continue: ").strip().lower() != "yes":
            sys.exit("Nothing was changed.")

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        for row in DEFAULT_ZONES:
            zone = db.get(Zone, row["id"])
            if zone is None:
                zone = Zone(is_on=False, **row)
                db.add(zone)
            for key, value in row.items():
                setattr(zone, key, value)
            zone.requested_on = None
            zone.auto_shed = False
        db.commit()
        for zone in db.query(Zone).order_by(Zone.id):
            print(f"  {zone.id}  {zone.name:<24} {zone.priority:<9} {zone.rated_kw} kW")
    finally:
        db.close()


if __name__ == "__main__":
    main()
