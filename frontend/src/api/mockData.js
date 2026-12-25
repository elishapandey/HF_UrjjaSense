export const INITIAL_ZONES = [
  { id: 1, name: 'Server & Security', priority: 'CRITICAL', rated_kw: 5.0, relay_pin: 13, is_on: true, requested_on: null, auto_shed: false, pir_active: null, last_updated: new Date().toISOString() },
  { id: 2, name: 'Computer Lab', priority: 'FLEXIBLE', rated_kw: 8.5, relay_pin: 26, is_on: true, requested_on: null, auto_shed: false, pir_active: null, last_updated: new Date().toISOString() },
  { id: 3, name: 'Hostel', priority: 'CRITICAL', rated_kw: 6.0, relay_pin: 16, is_on: true, requested_on: null, auto_shed: false, pir_active: null, last_updated: new Date().toISOString() },
  { id: 4, name: 'Classroom', priority: 'FLEXIBLE', rated_kw: 5.4, relay_pin: 27, is_on: true, requested_on: null, auto_shed: false, pir_active: true, pir_idle_seconds: 0, last_updated: new Date().toISOString() },
  {
    id: 5,
    name: 'Admin & Offices',
    priority: 'FLEXIBLE',
    rated_kw: 5.0,
    relay_pin: 18,
    is_on: true,
    requested_on: null,
    auto_shed: false,
    pir_active: null,
    last_updated: new Date().toISOString(),
    sub_zones: [
      { id: 'admin_bulb', name: 'Bulb / Lights', type: 'bulb', rated_kw: 0.2, is_on: true },
      { id: 'admin_fan', name: 'Ceiling Fan', type: 'fan', rated_kw: 0.3, is_on: true },
      { id: 'admin_tv', name: 'Smart TV', type: 'tv', rated_kw: 0.5, is_on: false },
      { id: 'admin_ac', name: 'Air Conditioner (AC)', type: 'ac', rated_kw: 4.0, is_on: false },
    ],
  },
];

export const MOCK_FORECAST = [
  { forecast_time: '2026-12-25T00:00:00', predicted_kw: 11.5, actual_kw: 11.2 },
  { forecast_time: '2026-12-25T03:00:00', predicted_kw: 10.9, actual_kw: 10.8 },
  { forecast_time: '2026-12-25T06:00:00', predicted_kw: 12.6, actual_kw: 13.4 },
  { forecast_time: '2026-12-25T09:00:00', predicted_kw: 24.0, actual_kw: 24.5 },
  { forecast_time: '2026-12-25T11:00:00', predicted_kw: 33.0, actual_kw: 32.1 },
  { forecast_time: '2026-12-25T13:00:00', predicted_kw: 26.2, actual_kw: 26.8 },
  { forecast_time: '2026-12-25T15:00:00', predicted_kw: 31.9, actual_kw: 31.4 },
  { forecast_time: '2026-12-25T16:00:00', predicted_kw: 35.4, actual_kw: null },
  { forecast_time: '2026-12-25T19:00:00', predicted_kw: 39.8, actual_kw: null },
  { forecast_time: '2026-12-25T21:00:00', predicted_kw: 29.5, actual_kw: null },
  { forecast_time: '2026-12-25T23:00:00', predicted_kw: 16.0, actual_kw: null },
];

export const MOCK_MODEL_METRICS = {
  model_name: 'RandomForestRegressor',
  source: 'SIMULATED',
  mae: 1.24,
  rmse: 1.68,
  mape: 4.9,
  comparison: [
    { model: 'Naive Baseline (t-24h)', mae: 3.15, rmse: 4.10, mape: 12.4 },
    { model: 'Linear Regression', mae: 2.04, rmse: 2.65, mape: 8.1 },
    { model: 'RandomForestRegressor', mae: 1.24, rmse: 1.68, mape: 4.9 },
  ],
};

const mockState = {
  mode: 'AUTO',
  limit_kw: 41.0,
  tariff_npr_per_kwh: 11.0,
  cumulative_wh: 488.71,
  zones: structuredClone(INITIAL_ZONES),
  alerts: [
    {
      id: 1,
      zone_id: 3,
      alert_type: 'NIGHT_ANOMALY',
      severity: 'WARNING',
      message: '02:00 demand (22.5 kW) exceeded 1.4x night baseline (11.5 kW)',
      is_resolved: false,
      timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 2,
      zone_id: 5,
      alert_type: 'AUTO_SHED',
      severity: 'WARNING',
      message: 'Mechanical Workshop (11.5 kW) auto-shed when demand exceeded 85% limit (34.85 kW)',
      is_resolved: false,
      timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    },
  ],
  audit_logs: [
    {
      id: 102,
      timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
      zone_name: 'Mechanical Workshop',
      action: 'AUTO_SHED',
      actor: 'AUTO_SHED',
      previous_state: 'ON',
      new_state: 'OFF',
      reason: 'Demand exceeded 85% limit (34.85 kW)',
    },
    {
      id: 101,
      timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
      zone_name: 'Classroom Block A (PIR)',
      action: 'PIR_RESTORE',
      actor: 'PIR',
      previous_state: 'OFF',
      new_state: 'ON',
      reason: 'Motion detected on GPIO 35',
    },
  ],
};

function runAutoLoadShedding() {
  if (mockState.mode !== 'AUTO') return;
  const shedLimit = mockState.limit_kw * 0.85;
  const restoreLimit = mockState.limit_kw * 0.70;
  let totalKw = mockState.zones.filter((z) => z.is_on).reduce((s, z) => s + z.rated_kw, 0);

  if (totalKw > shedLimit) {
    const flexOn = mockState.zones
      .filter((z) => z.priority === 'FLEXIBLE' && z.is_on)
      .sort((a, b) => b.rated_kw - a.rated_kw);
    for (const z of flexOn) {
      if (totalKw <= shedLimit) break;
      z.is_on = false;
      z.requested_on = null;
      z.auto_shed = true;
      z.last_updated = new Date().toISOString();
      totalKw -= z.rated_kw;
      mockState.audit_logs.unshift({
        id: Date.now() + z.id,
        timestamp: new Date().toISOString(),
        zone_name: z.name,
        action: 'AUTO_SHED',
        actor: 'AUTO_SHED',
        previous_state: 'ON',
        new_state: 'OFF',
        reason: `Demand exceeded 85% limit (${shedLimit.toFixed(2)} kW)`,
      });
    }
  } else if (totalKw < restoreLimit) {
    const shedZones = mockState.zones
      .filter((z) => z.auto_shed && !z.is_on)
      .sort((a, b) => a.rated_kw - b.rated_kw);
    for (const z of shedZones) {
      if (totalKw + z.rated_kw <= restoreLimit) {
        z.is_on = true;
        z.requested_on = null;
        z.auto_shed = false;
        z.last_updated = new Date().toISOString();
        totalKw += z.rated_kw;
        mockState.audit_logs.unshift({
          id: Date.now() + z.id,
          timestamp: new Date().toISOString(),
          zone_name: z.name,
          action: 'HYSTERESIS_RESTORE',
          actor: 'AUTO_SHED',
          previous_state: 'OFF',
          new_state: 'ON',
          reason: `Load dropped below 70% (${restoreLimit.toFixed(2)} kW)`,
        });
      }
    }
  }
}

export function getMockDashboard() {
  runAutoLoadShedding();
  const totalKw = mockState.zones.filter((z) => z.is_on).reduce((s, z) => s + z.rated_kw, 0);
  const loadPct = (totalKw / mockState.limit_kw) * 100;

  let status_level = 'NORMAL';
  if (loadPct > 85) {
    const anyFlexOn = mockState.zones.some((z) => z.priority === 'FLEXIBLE' && z.is_on);
    status_level = anyFlexOn ? 'SHED' : 'OVERLOAD';
  } else if (loadPct >= 70) {
    status_level = 'WARNING';
  }

  const onCount = mockState.zones.filter((z) => z.is_on).length;
  const voltage = 12.0;
  const current = Number((0.08 + onCount * 0.1).toFixed(2));
  const power = Number((voltage * current).toFixed(2));

  mockState.cumulative_wh += (totalKw * 1000 * 1.5) / 3600;
  const costNpr = (mockState.cumulative_wh / 1000) * mockState.tariff_npr_per_kwh;

  return {
    status_level,
    mode: mockState.mode,
    source: 'SIMULATED',
    device_online: true,
    last_updated: new Date().toISOString(),
    total_demand_kw: Number(totalKw.toFixed(2)),
    limit_kw: mockState.limit_kw,
    shed_threshold_kw: Number((mockState.limit_kw * 0.85).toFixed(2)),
    restore_threshold_kw: Number((mockState.limit_kw * 0.70).toFixed(2)),
    cumulative_wh: Number(mockState.cumulative_wh.toFixed(2)),
    estimated_cost_npr: Number(costNpr.toFixed(2)),
    tariff_npr_per_kwh: mockState.tariff_npr_per_kwh,
    raw_dc: { voltage, current, power },
    zones: structuredClone(mockState.zones),
    forecast: MOCK_FORECAST,
    model_metrics: MOCK_MODEL_METRICS,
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
    const prev = zone.is_on ? 'ON' : 'OFF';
    zone.is_on = targetState;
    zone.requested_on = null;
    zone.last_updated = new Date().toISOString();
    mockState.audit_logs.unshift({
      id: Date.now(),
      timestamp: new Date().toISOString(),
      zone_name: zone.name,
      action: targetState ? 'MANUAL_ON' : 'MANUAL_OFF',
      actor: 'ADMIN',
      previous_state: prev,
      new_state: targetState ? 'ON' : 'OFF',
      reason: 'Manual toggle confirmed by ESP32',
    });
  }, 1100);

  return { status: 'PENDING_CONFIRMATION', zone_id: zoneId, requested_on: targetState };
}

export function mockUpdateSettings({ limit_kw, tariff_npr_per_kwh, mode }) {
  if (limit_kw) mockState.limit_kw = Number(limit_kw);
  if (tariff_npr_per_kwh) mockState.tariff_npr_per_kwh = Number(tariff_npr_per_kwh);
  if (mode) mockState.mode = mode;
  return { ok: true };
}

export function mockAddZone({ name, priority, rated_kw, relay_pin }) {
  const newZone = {
    id: mockState.zones.length + 1,
    name,
    priority,
    rated_kw: Number(rated_kw),
    relay_pin: Number(relay_pin),
    is_on: false,
    requested_on: null,
    auto_shed: false,
    pir_active: null,
    last_updated: new Date().toISOString(),
  };
  mockState.zones.push(newZone);
  mockState.audit_logs.unshift({
    id: Date.now(),
    timestamp: new Date().toISOString(),
    zone_name: name,
    action: 'ZONE_ADDED',
    actor: 'ADMIN',
    previous_state: 'N/A',
    new_state: 'OFF',
    reason: `Hot-added ${priority} zone (${rated_kw} kW, GPIO ${relay_pin})`,
  });
  return newZone;
}

export function mockImportCsv(fileName, rowCount = 24) {
  mockState.alerts.unshift({
    id: Date.now(),
    zone_id: null,
    alert_type: 'CSV_IMPORT',
    severity: 'INFO',
    message: `Imported ${rowCount} historical rows from "${fileName}" (labeled CSV_IMPORT).`,
    is_resolved: true,
    timestamp: new Date().toISOString(),
  });
  return { imported_rows: rowCount, source: 'CSV_IMPORT', file: fileName };
}

export function mockTriggerNightAnomaly() {
  mockState.alerts.unshift({
    id: Date.now(),
    zone_id: 3,
    alert_type: 'NIGHT_ANOMALY',
    severity: 'WARNING',
    message: 'DEMO TEST: 02:30 demand (22.5 kW) exceeded 1.4x night baseline (11.5 kW).',
    is_resolved: false,
    timestamp: new Date().toISOString(),
  });
  return { ok: true };
}

export function mockTogglePirMotion(hasMotion) {
  const z3 = mockState.zones.find((z) => z.id === 3);
  if (!z3) return { ok: false };

  z3.pir_active = hasMotion;

  if (!hasMotion) {
    z3.pir_idle_seconds = 15;
    z3.is_on = false;
    z3.requested_on = null;
    z3.last_updated = new Date().toISOString();

    mockState.alerts.unshift({
      id: Date.now(),
      zone_id: 3,
      alert_type: 'PIR_IDLE_SHUTOFF',
      severity: 'INFO',
      message: 'Classroom Block A (Zone 3) auto-shut OFF after 15s with no detected motion.',
      is_resolved: true,
      timestamp: new Date().toISOString(),
    });

    mockState.audit_logs.unshift({
      id: Date.now() + 3,
      timestamp: new Date().toISOString(),
      zone_name: z3.name,
      action: 'AUTO_OFF',
      actor: 'PIR',
      previous_state: 'ON',
      new_state: 'OFF',
      reason: 'No Occupancy Detected (PIR 15s timeout)',
    });
  } else {
    z3.pir_idle_seconds = 0;
    z3.is_on = true;
    z3.requested_on = null;
    z3.last_updated = new Date().toISOString();

    mockState.audit_logs.unshift({
      id: Date.now() + 3,
      timestamp: new Date().toISOString(),
      zone_name: z3.name,
      action: 'AUTO_ON',
      actor: 'PIR',
      previous_state: 'OFF',
      new_state: 'ON',
      reason: 'Motion detected on GPIO 27 (HC-SR501)',
    });
  }

  return { ok: true, pir_active: hasMotion };
}


export function mockToggleSubZone(zoneId, subZoneId, targetState) {
  const zone = mockState.zones.find((z) => z.id === zoneId);
  if (!zone || !zone.sub_zones) return { ok: false };

  const sub = zone.sub_zones.find((s) => s.id === subZoneId);
  if (!sub) return { ok: false };

  sub.is_on = targetState;

  // If any sub-zone is on, admin zone is considered on
  zone.is_on = zone.sub_zones.some((s) => s.is_on);
  zone.last_updated = new Date().toISOString();

  mockState.audit_logs.unshift({
    id: Date.now(),
    timestamp: new Date().toISOString(),
    zone_name: `${zone.name} → ${sub.name}`,
    action: targetState ? 'MANUAL_ON' : 'MANUAL_OFF',
    actor: 'ADMIN',
    previous_state: targetState ? 'OFF' : 'ON',
    new_state: targetState ? 'ON' : 'OFF',
    reason: `Direct appliance switch in ${zone.name}`,
  });

  return { ok: true, sub };
}