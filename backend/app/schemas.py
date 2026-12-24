from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

DataSource = Literal["LIVE", "SIMULATED", "CSV_IMPORT"]


class TelemetryRequest(BaseModel):
    device_id: str = Field(..., min_length=1)
    voltage: float = Field(0.0, ge=0.0)
    current: float = Field(0.0, ge=0.0)
    power: float = Field(0.0, ge=0.0)
    scaled_kw: Optional[float] = Field(None, ge=0.0)
    relay_state: Optional[int] = Field(None, ge=0, le=1)
    relay_states: Optional[Dict[str, bool]] = None
    motion_detected: bool = False
    source: DataSource = "LIVE"


class ControlActionOut(BaseModel):
    zone_id: int
    name: str
    action: str
    new_state: bool
    reason: str


class TelemetryResponse(BaseModel):
    status: str
    status_level: str
    buzzer: bool
    mode: str
    source: str
    total_demand_kw: float
    projected_demand_kw: float
    limit_kw: float
    shed_threshold_kw: float
    restore_threshold_kw: float
    cumulative_wh: float
    estimated_cost_npr: float
    target_relays: Dict[str, bool]
    actions: List[ControlActionOut]