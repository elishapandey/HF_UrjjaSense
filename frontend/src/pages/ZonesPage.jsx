import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  PlusCircle,
  ShieldAlert,
  Cpu,
  Radio,
  CheckCircle,
  AlertTriangle,
  Building2,
  Lightbulb,
  Fan,
  Tv,
  AirVent,
} from 'lucide-react';
import ZoneGrid from '../components/ZoneGrid';
import VoiceZoneControl from '../components/VoiceZoneControl';
import { api } from '../api/client';
import { DEVICE_TYPES, isDeviceGroup } from '../api/deviceGroups';

const PIR_ZONE_ID = 3; // Bulbs

export default function ZonesPage() {
  const {
    data,
    handleToggleZone,
    onOpenAddZone,
    isAdmin = false,
    canToggleZones = true,
  } = useOutletContext();

  const [filter, setFilter] = useState('ALL');
  const [pirLoading, setPirLoading] = useState(false);

  const zones = data.zones || [];

  const devices = zones.filter(isDeviceGroup);
  const gridZones = zones.filter((z) => !isDeviceGroup(z));

  const z3 = zones.find((z) => z.id === PIR_ZONE_ID);
  const isMotionActive = z3?.pir_active !== false;

  const handlePirDemoToggle = async (targetMotion) => {
    setPirLoading(true);
    try {
      await api.togglePirMotion(targetMotion);
    } finally {
      setPirLoading(false);
    }
  };

  const filteredGridZones = gridZones.filter((z) => {
    if (filter === 'CRITICAL') return z.priority === 'CRITICAL';
    if (filter === 'FLEXIBLE') return z.priority === 'FLEXIBLE';
    if (filter === 'SHED') return z.auto_shed;
    return true;
  });

  const getDeviceIcon = (type) => {
    switch (type) {
      case 'bulb':
        return <Lightbulb className="w-4 h-4 text-amber-400" />;
      case 'fan':
        return <Fan className="w-4 h-4 text-sky-400" />;
      case 'tv':
        return <Tv className="w-4 h-4 text-purple-400" />;
      case 'ac':
        return <AirVent className="w-4 h-4 text-cyan-400" />;
      default:
        return <Building2 className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {canToggleZones && (
        <VoiceZoneControl
          zones={zones}
          totalDemandKw={data.total_demand_kw}
          limitKw={data.limit_kw}
          onToggleZone={handleToggleZone}
        />
      )}

      {/* Top Title Banner */}
      <div
        className="rounded-xl p-5 border shadow-sm flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center font-bold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
          >
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Campus Zone &amp; Load Management</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {gridZones.length} Zones • {devices.length} Device Groups • Demand Cap: {data.limit_kw || 41.0} kW
            </p>
          </div>
        </div>
      </div>

      {/* Control Toolbar: Filters + Add Zone */}
      <div
        className="rounded-xl p-4 border shadow-sm flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <h3 className="text-sm font-bold">Zones</h3>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-lg p-1 border text-xs font-semibold"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
          >
            {['ALL', 'CRITICAL', 'FLEXIBLE', 'SHED'].map((key) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className="px-2.5 py-1 rounded-md transition cursor-pointer"
                style={
                  filter === key
                    ? { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {key}
              </button>
            ))}
          </div>

          <button
            disabled={!isAdmin}
            title={!isAdmin ? 'Admin access required to add new zones' : undefined}
            onClick={onOpenAddZone}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition hover:opacity-90 cursor-pointer shadow-sm disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Add Zone</span>
          </button>
        </div>
      </div>

      {/* Auto-Shed Priority Flowchart Bar */}
      <div
        className="rounded-xl p-3.5 border flex items-center gap-3 text-xs"
        style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500" />
        <p style={{ color: 'var(--accent-soft-text)' }}>
          <strong>Greedy Shed Priority Order (&gt;85% / 34.85 kW):</strong> Computer Lab (8.5 kW) → Campus Canteen (6.5 kW) → Admin &amp; Offices (5.0 kW) → Fans, Bulbs and TVs. Security &amp; Server Room and the ACs are never shed.
        </p>
      </div>

      {/* Dedicated PIR Live Demo Control Bar */}
      <div
        className="rounded-xl p-4 border shadow-sm flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-sky-500/15 text-sky-500">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide">
                Bulbs PIR Occupancy Automation Demo
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  isMotionActive ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                {isMotionActive ? '● Motion Active' : '○ Room Empty (15s Idle)'}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              HC-SR501 Sensor on GPIO 35 • Bulbs turn ON with motion and OFF after 15s idle
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isMotionActive ? (
            <button
              disabled={pirLoading}
              onClick={() => handlePirDemoToggle(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer hover:opacity-85 text-amber-500 border-amber-500/30 bg-amber-500/10"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Simulate: Room Empty (Auto-OFF)</span>
            </button>
          ) : (
            <button
              disabled={pirLoading}
              onClick={() => handlePirDemoToggle(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition hover:opacity-90 cursor-pointer bg-emerald-600"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Simulate: Motion Detected (Auto-ON)</span>
            </button>
          )}
        </div>
      </div>

      <ZoneGrid zones={filteredGridZones} onToggleZone={handleToggleZone} canControl={canToggleZones} />

      {/* Device groups: each one is an LED on the ESP32 */}
      <div
        className="rounded-xl p-5 border shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Building2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Device Groups
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Each card switches one LED on the ESP32 board
            </p>
          </div>
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
          >
            {devices.filter((d) => d.is_on).length} / {devices.length} Active
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {devices.map((device) => {
            const isPending =
              device.requested_on !== null &&
              device.requested_on !== undefined &&
              device.requested_on !== device.is_on;
            return (
              <div
                key={device.id}
                className="rounded-lg p-3.5 border flex flex-col justify-between"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="p-1.5 rounded-md bg-black/5 dark:bg-white/5">
                      {getDeviceIcon(DEVICE_TYPES[device.id])}
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        isPending ? 'text-amber-500' : device.is_on ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {isPending
                        ? '◌ Pending...'
                        : device.is_on
                        ? '● ON'
                        : device.auto_shed
                        ? '○ AUTO-SHED'
                        : '○ OFF'}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold mt-2">{device.name}</h4>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    GPIO {device.relay_pin} • Rated: <strong>{device.rated_kw} kW</strong>
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)' }}>
                  <button
                    disabled={isPending || !canToggleZones}
                    onClick={() => handleToggleZone(device.id, !device.is_on)}
                    className="px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    style={
                      device.is_on
                        ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }
                        : { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
                    }
                  >
                    {isPending ? 'Wait...' : device.is_on ? 'Turn OFF' : 'Turn ON'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}