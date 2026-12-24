export const INITIAL_ZONES = [
  { id: 1, name: 'Server & Security', priority: 'CRITICAL', rated_kw: 5.0, gpio: 13, confirmed_on: true, requested_on: true, pir_active: null, auto_shed: false },
  { id: 2, name: 'Hostel Essentials', priority: 'CRITICAL', rated_kw: 6.0, gpio: 16, confirmed_on: true, requested_on: true, pir_active: null, auto_shed: false },
  { id: 3, name: 'Classroom Block A (PIR)', priority: 'FLEXIBLE', rated_kw: 5.4, gpio: 27, confirmed_on: true, requested_on: true, pir_active: true, pir_idle_seconds: 0, auto_shed: false },
  { id: 4, name: 'Computer Lab', priority: 'FLEXIBLE', rated_kw: 8.5, gpio: 26, confirmed_on: true, requested_on: true, pir_active: null, auto_shed: false },
  { id: 5, name: 'Mechanical Workshop', priority: 'FLEXIBLE', rated_kw: 11.5, gpio: 25, confirmed_on: false, requested_on: false, pir_active: null, auto_shed: true },
  { id: 6, name: 'Campus Canteen', priority: 'FLEXIBLE', rated_kw: 6.5, gpio: 33, confirmed_on: true, requested_on: true, pir_active: null, auto_shed: false },
  { id: 7, name: 'Admin & Offices', priority: 'FLEXIBLE', rated_kw: 5.0, gpio: 18, confirmed_on: false, requested_on: false, pir_active: null, auto_shed: false },
  { id: 8, name: 'Hostel Water Pumps', priority: 'FLEXIBLE', rated_kw: 9.0, gpio: 19, confirmed_on: false, requested_on: false, pir_active: null, auto_shed: false },
];

export const MOCK_FORECAST_24H = [
  { hour: '00:00', actual_kw: 11.2, forecast_kw: 11.5 },
  { hour: '03:00', actual_kw: 10.8, forecast_kw: 10.9 },
  { hour: '06:00', actual_kw: 13.4, forecast_kw: 12.6 },
  { hour: '09:00', actual_kw: 24.5, forecast_kw: 24.0 },
  { hour: '11:00', actual_kw: 32.1, forecast_kw: 33.0 },
  { hour: '13:00', actual_kw: 26.8, forecast_kw: 26.2 },
  { hour: '15:00', actual_kw: 31.4, forecast_kw: 31.9 },
  { hour: '16:00', actual_kw: null, forecast_kw: 35.4 },
  { hour: '19:00', actual_kw: null, forecast_kw: 39.8 },
  { hour: '21:00', actual_kw: null, forecast_kw: 29.5 },
  { hour: '23:00', actual_kw: null, forecast_kw: 16.0 },
];

export const MOCK_ML_INFO = {
  model_name: 'RandomForestRegressor',
  data_source: 'SIMULATED',
  metrics: { mae_kw: 1.42, rmse_kw: 1.89, mape_pct: 5.8 },
  comparison: [
    { model: 'Naive Baseline (t-24h)', mae_kw: 3.15, rmse_kw: 4.10, mape_pct: 12.4 },
    { model: 'Linear Regression', mae_kw: 2.04, rmse_kw: 2.65, mape_pct: 8.1 },
    { model: 'Random Forest Regressor', mae_kw: 1.42, rmse_kw: 1.89, mape_pct: 5.8 },
  ],
};

const mockState = {
  mode: 'AUTO',
  demand_limit_kw: 41.0,
  tariff_npr_per_kwh: 11.0,
  energy_wh: 129800,
  zones: structuredClone(INITIAL_ZONES),
  alerts: [
    {
      id: 1,
      type: 'NIGHT_ANOMALY',
      severity: 'HIGH',
      message: '02:15 AM demand (21.4 kW) exceeded 1.4x night baseline in Classroom Block A.',
      timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 2,
      type: 'LOAD_SHED',
      severity: 'WARNING',
      message: 'Mechanical Workshop (11.5 kW) auto-shed earlier when demand crossed 85% (34.85 kW).',
      timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    },
  ],
  audit_logs: [
    {
      id: 102,
      timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
      zone_name: 'Mechanical Workshop',
      action: 'OFF (Confirmed)',
      actor: 'AUTO_SHED',
      reason: 'Demand > 85% cap (34.85 kW)',
    },
    {
      id: 101,
      timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
      zone_name: 'Classroom Block A (PIR)',
      action: 'ON (Confirmed)',
      actor: 'PIR_SENSOR',
      reason: 'Occupancy detected on GPIO 35',
    },
  ],
};

function runAutoLoadShedding() {
  if (mockState.mode !== 'AUTO') return;
  const shedLimit = mockState.demand_limit_kw * 0.85;
  const restoreLimit = mockState.demand_limit_kw * 0.70;
  let totalKw = mockState.zones.filter((z) => z.confirmed_on).reduce((s, z) => s + z.rated_kw, 0);

  // Greedy Shed (>85%): highest-kW FLEXIBLE zones first
  if (totalKw > shedLimit) {
    const flexOn = mockState.zones
      .filter((z) => z.priority === 'FLEXIBLE' && z.confirmed_on)
      .sort((a, b) => b.rated_kw - a.rated_kw);
    for (const z of flexOn) {
      if (totalKw <= shedLimit) break;
      z.confirmed_on = false;
      z.requested_on = false;
      z.auto_shed = true;
      totalKw -= z.rated_kw;
      mockState.audit_logs.unshift({
        id: Date.now() + z.id,
        timestamp: new Date().toISOString(),
        zone_name: z.name,
        action: 'OFF (Confirmed)',
        actor: 'AUTO_SHED',
        reason: `Auto-shed (>85% cap: ${shedLimit.toFixed(2)} kW)`,
      });
    }
  } else if (totalKw < restoreLimit) {
    // Hysteresis Restore (<70%)
    const shedZones = mockState.zones
      .filter((z) => z.auto_shed && !z.confirmed_on)
      .sort((a, b) => a.rated_kw - b.rated_kw);
    for (const z of shedZones) {
      if (totalKw + z.rated_kw <= restoreLimit) {
        z.confirmed_on = true;
        z.requested_on = true;
        z.auto_shed = false;
        totalKw += z.rated_kw;
        mockState.audit_logs.unshift({
          id: Date.now() + z.id,
          timestamp: new Date().toISOString(),
          zone_name: z.name,
          action: 'ON (Confirmed)',
          actor: 'HYSTERESIS_RESTORE',
          reason: `Restored (<70% cap: ${restoreLimit.toFixed(2)} kW)`,
        });
      }
    }
  }
}

export function getMockDashboard() {
  runAutoLoadShedding();
  const activeKw = mockState.zones.filter((z) => z.confirmed_on).reduce((s, z) => s + z.rated_kw, 0);
  const loadPct = (activeKw / mockState.demand_limit_kw) * 100;

  let status_level = 'NORMAL';
  if (loadPct > 85) {
    const anyFlexOn = mockState.zones.some((z) => z.priority === 'FLEXIBLE' && z.confirmed_on);
    status_level = anyFlexOn ? 'SHED_WARNING' : 'OVERLOAD';
  } else if (loadPct >= 70) {
    status_level = 'WARNING';
  }

  const onCount = mockState.zones.filter((z) => z.confirmed_on).length;
  const dcVoltage = 12.1;
  const dcCurrent = Number((0.08 + onCount * 0.11).toFixed(2));
  const dcPowerW = Number((dcVoltage * dcCurrent).toFixed(2));

  mockState.energy_wh += (activeKw * 1000 * 1.5) / 3600;
  const totalKwh = Number((mockState.energy_wh / 1000).toFixed(2));

  return {
    timestamp: new Date().toISOString(),
    device_online: true,
    data_source: 'LIVE',
    scale_source: 'SIMULATED',
    mode: mockState.mode,
    demand_limit_kw: mockState.demand_limit_kw,
    shed_threshold_kw: Number((mockState.demand_limit_kw * 0.85).toFixed(2)),
    restore_threshold_kw: Number((mockState.demand_limit_kw * 0.70).toFixed(2)),
    tariff_npr_per_kwh: mockState.tariff_npr_per_kwh,
    status_level,
    scaled_power_kw: Number(activeKw.toFixed(2)),
    raw_dc: { voltage_v: dcVoltage, current_a: dcCurrent, power_w: dcPowerW },
    energy_kwh: totalKwh,
    estimated_cost_npr: Number((totalKwh * mockState.tariff_npr_per_kwh).toFixed(2)),
    zones: structuredClone(mockState.zones),
    forecast_24h: MOCK_FORECAST_24H,
    ml_info: MOCK_ML_INFO,
    alerts: structuredClone(mockState.alerts),
    audit_logs: structuredClone(mockState.audit_logs),
  };
}

export function mockToggleZone(zoneId, targetState) {
  const zone = mockState.zones.find((z) => z.id === zoneId);
  if (!zone) throw new Error('Zone not found');
  if (zone.priority === 'CRITICAL' && targetState === false) {
    throw new Error('CRITICAL zone cannot be shed/turned OFF');
  }

  zone.requested_on = targetState;
  zone.auto_shed = false;

  setTimeout(() => {
    zone.confirmed_on = targetState;
    mockState.audit_logs.unshift({
      id: Date.now(),
      timestamp: new Date().toISOString(),
      zone_name: zone.name,
      action: targetState ? 'ON (Confirmed)' : 'OFF (Confirmed)',
      actor: 'ADMIN_DASHBOARD',
      reason: 'Manual toggle confirmed by ESP32',
    });
  }, 1100);

  return { status: 'PENDING_CONFIRMATION', zone_id: zoneId, requested_on: targetState };
}

export function mockUpdateSettings({ demand_limit_kw, tariff_npr_per_kwh, mode }) {
  if (demand_limit_kw) mockState.demand_limit_kw = Number(demand_limit_kw);
  if (tariff_npr_per_kwh) mockState.tariff_npr_per_kwh = Number(tariff_npr_per_kwh);
  if (mode) mockState.mode = mode;
  return { ok: true };
}

export function mockAddZone({ name, priority, rated_kw, gpio }) {
  const newZone = {
    id: mockState.zones.length + 1,
    name,
    priority,
    rated_kw: Number(rated_kw),
    gpio: Number(gpio),
    confirmed_on: false,
    requested_on: false,
    pir_active: null,
    auto_shed: false,
  };
  mockState.zones.push(newZone);
  mockState.audit_logs.unshift({
    id: Date.now(),
    timestamp: new Date().toISOString(),
    zone_name: name,
    action: 'ADDED',
    actor: 'ADMIN_DASHBOARD',
    reason: `Hot-added ${priority} zone (${rated_kw} kW, GPIO ${gpio})`,
  });
  return newZone;
}

export function mockImportCsv(fileName, rowCount = 24) {
  mockState.alerts.unshift({
    id: Date.now(),
    type: 'CSV_IMPORT',
    severity: 'INFO',
    message: `Imported ${rowCount} historical rows from "${fileName}" (labeled CSV_IMPORT).`,
    timestamp: new Date().toISOString(),
  });
  return { imported_rows: rowCount, source: 'CSV_IMPORT', file: fileName };
}

export function mockTriggerNightAnomaly() {
  mockState.alerts.unshift({
    id: Date.now(),
    type: 'NIGHT_ANOMALY',
    severity: 'HIGH',
    message: 'DEMO TEST: 02:30 AM spike (22.8 kW) flagged (>1.4x baseline). Review recommended.',
    timestamp: new Date().toISOString(),
  });
  return { ok: true };
}