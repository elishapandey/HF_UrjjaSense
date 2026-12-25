import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

DataSource = Literal["LIVE", "SIMULATED", "CSV_IMPORT"]
ZonePriority = Literal["CRITICAL", "FLEXIBLE"]
SystemMode = Literal["AUTO", "MANUAL"]


# --- Telemetry (Mini-Project 3) ---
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


# --- Zones (Mini-Project 4) ---
class ZoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    priority: str
    rated_kw: float
    relay_pin: Optional[int] = None
    is_on: bool
    requested_on: Optional[bool] = None
    auto_shed: bool
    last_updated: Optional[datetime.datetime] = None


class ZoneCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    priority: ZonePriority
    rated_kw: float = Field(..., gt=0.0)
    relay_pin: Optional[int] = Field(None, ge=0, le=39)


class ToggleZoneRequest(BaseModel):
    target_state: Optional[bool] = None  # None = flip current state
    actor: str = Field("ADMIN", min_length=1)
    reason: str = Field("Manual dashboard toggle", min_length=1)


class ToggleZoneResponse(BaseModel):
    status: str
    message: str
    zone: ZoneOut


# --- Settings (Mini-Project 4) ---
class SettingsUpdateRequest(BaseModel):
    limit_kw: Optional[float] = Field(None, gt=0.0)
    tariff_npr_per_kwh: Optional[float] = Field(None, ge=0.0)
    mode: Optional[SystemMode] = None
    pir_timeout_seconds: Optional[int] = Field(None, ge=1, le=3600)


class SettingsResponse(BaseModel):
    limit_kw: float
    shed_threshold_kw: float
    restore_threshold_kw: float
    tariff_npr_per_kwh: float
    mode: str
    pir_timeout_seconds: int


# --- Logs, Alerts, Forecast & Dashboard (Mini-Project 4) ---
class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    zone_id: Optional[int] = None
    zone_name: Optional[str] = None  # Added: matches UI table column
    zone: Optional[str] = None       # Added: fallback for legacy components
    actor: str
    action: str
    reason: Optional[str] = None
    previous_state: Optional[bool] = None
    new_state: Optional[bool] = None
    timestamp: datetime.datetime

class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    zone_id: Optional[int] = None
    alert_type: str
    message: str
    severity: str
    is_resolved: bool
    timestamp: datetime.datetime


class ForecastItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    forecast_time: datetime.datetime
    predicted_kw: float
    model_name: str
    source: str


class ModelMetricsOut(BaseModel):
    model_name: str
    source: str
    mae: Optional[float] = None
    rmse: Optional[float] = None
    mape: Optional[float] = None


class ForecastResponse(BaseModel):
    model_name: str
    source: str
    metrics: ModelMetricsOut
    forecast: List[ForecastItemOut]


class DashboardResponse(BaseModel):
    status_level: str
    mode: str
    source: str
    device_online: bool
    last_updated: Optional[datetime.datetime] = None
    total_demand_kw: float
    limit_kw: float
    shed_threshold_kw: float
    restore_threshold_kw: float
    cumulative_wh: float
    estimated_cost_npr: float
    tariff_npr_per_kwh: float
    zones: List[ZoneOut]
    forecast: List[ForecastItemOut]
    model_metrics: ModelMetricsOut
    alerts: List[AlertOut]
    audit_logs: List[AuditLogOut]