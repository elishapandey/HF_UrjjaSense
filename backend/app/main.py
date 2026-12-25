from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import analytics, dashboard, telemetry, zones
from .database import Base, engine
from . import models  # noqa: F401 — ensure all 8 tables are registered

# Safe no-op on Supabase (already exists); auto-creates tables on local SQLite
Base.metadata.create_all(bind=engine)

app = FastAPI(title="UrjaSense API", version="1.0.0")

# Allow React frontend (Vite dev server) to call this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Tighten to frontend URL in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(telemetry.router, prefix="/api", tags=["Telemetry"])
app.include_router(zones.router, prefix="/api", tags=["Zones"])
app.include_router(dashboard.router, prefix="/api", tags=["Dashboard & Settings"])
app.include_router(analytics.router, prefix="/api", tags=["Analytics"])


@app.get("/")
def read_root():
    return {
        "status": "UrjaSense API is live",
        "database": engine.dialect.name,
    }