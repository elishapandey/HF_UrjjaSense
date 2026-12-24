from sqlalchemy import Column, Integer, String, Float, DateTime
from .database import Base
import datetime

class Zone(Base):
    __tablename__ = "zones"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    priority = Column(String)
    rated_kw = Column(Float)

class Appliance(Base):
    __tablename__ = "appliances"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    zone_id = Column(Integer)
    is_on = Column(Integer, default=0)

class Reading(Base):
    __tablename__ = "readings"
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String)
    power = Column(Float)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)