import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="admin", nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class Zone(Base):
    __tablename__ = "zones"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    priority = Column(String, nullable=False)  # "CRITICAL" or "FLEXIBLE"
    rated_kw = Column(Float, nullable=False)
    relay_pin = Column(Integer, nullable=True)

    # Confirmed-State Rule: UI shows physical state confirmed by ESP32
    is_on = Column(Boolean, default=False, nullable=False)
    requested_on = Column(Boolean, nullable=True)
    auto_shed = Column(Boolean, default=False, nullable=False)
    last_updated = Column(DateTime, nullable=True)

    appliances = relationship("Appliance", back_populates="zone")
    readings = relationship("Reading", back_populates="zone")


class Appliance(Base):
    __tablename__ = "appliances"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=False)
    rated_kw = Column(Float, default=0.0, nullable=False)
    is_on = Column(Boolean, default=False, nullable=False)

    zone = relationship("Zone", back_populates="appliances")


class Reading(Base):
    __tablename__ = "readings"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String, index=True, nullable=False)
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=True)
    voltage = Column(Float, nullable=True)
    current = Column(Float, nullable=True)
    power = Column(Float, nullable=False)          # Measured W or total kW (check source)
    scaled_kw = Column(Float, nullable=True)       # Campus Reference Scaling Mode kW
    motion_detected = Column(Boolean, nullable=True)
    source = Column(String, default="LIVE", nullable=False)  # LIVE | SIMULATED | CSV_IMPORT
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)

    zone = relationship("Zone", back_populates="readings")


class Forecast(Base):
    __tablename__ = "forecasts"

    id = Column(Integer, primary_key=True, index=True)
    forecast_time = Column(DateTime, index=True, nullable=False)
    predicted_kw = Column(Float, nullable=False)
    model_name = Column(String, nullable=False)
    source = Column(String, default="SIMULATED", nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=True)
    actor = Column(String, nullable=False)         # ADMIN | AUTO_SHED | PIR | MANUAL_BUTTON
    action = Column(String, nullable=False)        # e.g., TURN_ON, TURN_OFF, AUTO_SHED
    reason = Column(String, nullable=True)
    previous_state = Column(Boolean, nullable=True)
    new_state = Column(Boolean, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=True)
    alert_type = Column(String, nullable=False)    # WARNING | OVERLOAD | NIGHT_ANOMALY
    message = Column(String, nullable=False)
    severity = Column(String, default="INFO", nullable=False)  # INFO | WARNING | CRITICAL
    is_resolved = Column(Boolean, default=False, nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)


class HardwareCatalog(Base):
    __tablename__ = "hardware_catalog"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String, unique=True, nullable=False)
    category = Column(String, nullable=False)
    prototype_spec = Column(String, nullable=True)
    production_spec = Column(String, nullable=True)
    unit_price_npr = Column(Float, nullable=False)
    notes = Column(String, nullable=True)

class Setting(Base):
    __tablename__ = "settings"

    key = Column(String, primary_key=True, index=True)
    value = Column(String, nullable=False)