from sqlalchemy import Column, Integer, String, Float, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base

class Zone(Base):
    __tablename__ = "zones"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    priority = Column(String)  # CRITICAL / FLEXIBLE
    rated_kw = Column(Float)
    
    # Relationship: A zone can have many appliances
    appliances = relationship("Appliance", back_populates="zone")

class Appliance(Base):
    __tablename__ = "appliances"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    zone_id = Column(Integer, ForeignKey("zones.id"))
    is_on = Column(Integer, default=0) # 0 for OFF, 1 for ON
    
    zone = relationship("Zone", back_populates="appliances")