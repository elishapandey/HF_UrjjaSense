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
  Loader2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Fan,
  Tv,
  AirVent,
} from 'lucide-react';
import ZoneGrid from '../components/ZoneGrid';
import { api } from '../api/client';

const DEFAULT_ADMIN_SUB_ZONES = [
  { id: 'admin_bulb', name: 'Bulb / Lights', type: 'bulb', rated_kw: 0.2, is_on: true },
  { id: 'admin_fan', name: 'Ceiling Fan', type: 'fan', rated_kw: 0.3, is_on: true },
  { id: 'admin_tv', name: 'Smart TV', type: 'tv', rated_kw: 0.5, is_on: false },
  { id: 'admin_ac', name: 'Air Conditioner (AC)', type: 'ac', rated_kw: 4.0, is_on: false },
];

function isPrimaryFourZone(zone) {
  const n = (zone?.name || '').toLowerCase();
  if (n.includes('admin')) return false;
  // Keep strictly: Server & Security, Computer Lab, Hostel (not Water Pumps), Classroom, + newly hot-added zones (id > 8)
  if (n.includes('server')) return true;
  if (n.includes('computer')) return true;
  if (n.includes('hostel') && !n.includes('pump')) return true;
  if (n.includes('classroom')) return true;
  if (zone?.id > 8) return true;
  return false;
}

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
  const [showAdminSubZones, setShowAdminSubZones] = useState(false);
  const [subLoadingId, setSubLoadingId] = useState(null);
  const [localSubZones, setLocalSubZones] = useState(DEFAULT_ADMIN_SUB_ZONES);

  const zones = data.zones || [];

  const adminZone = zones.find((z) => z.name?.toLowerCase().includes('admin'));
  const gridZones = zones.filter(isPrimaryFourZone);

  const hasBackendSubZones = Array.isArray(adminZone?.sub_zones) && adminZone.sub_zones.length > 0;
  const adminSubZones = hasBackendSubZones ? adminZone.sub_zones : localSubZones;

  const z3 = zones.find((z) => z.id === 3 || z.name?.toLowerCase().includes('classroom'));
  const isMotionActive = z3?.pir_active !== false;

  const handlePirDemoToggle = async (targetMotion) => {
    setPirLoading(true);
    try {
      await api.togglePirMotion(targetMotion);
    } finally {
      setPirLoading(false);
    }
  };

  const handleAdminMasterToggle = async () => {
    if (!adminZone || !canToggleZones) return;
    const targetOn = !adminZone.is_on;
    setLocalSubZones((prev) => prev.map((s) => ({ ...s, is_on: targetOn })));
    await handleToggleZone(adminZone.id, targetOn);
  };

  const handleSubZoneToggle = async (subZoneId, targetState) => {
    if (!adminZone || !canToggleZones) return;
    setSubLoadingId(subZoneId);
    try {
      if (hasBackendSubZones && api.isMock) {
        await api.toggleSubZone(adminZone.id, subZoneId, targetState);
      } else {
        setLocalSubZones((prev) =>
          prev.map((s) => (s.id === subZoneId ? { ...s, is_on: targetState } : s))
        );
      }
    } finally {
      setSubLoadingId(null);
    }
  };

  const filteredGridZones = gridZones.filter((z) => {
    if (filter === 'CRITICAL') return z.priority === 'CRITICAL';
    if (filter === 'FLEXIBLE') return z.priority === 'FLEXIBLE';
    if (filter === 'SHED') return z.auto_shed;
    return true;
  });

  const isAdminPending =
    adminZone &&
    adminZone.requested_on !== null &&
    adminZone.requested_on !== undefined &&
    adminZone.requested_on !== adminZone.is_on;

  const getSubIcon = (type) => {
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
              {gridZones.length} Primary Grid Zones • Dedicated Admin &amp; Office Control • Demand Cap: {data.limit_kw || 41.0} kW
            </p>
          </div>
        </div>
      </div>

      {/* Control Toolbar: Admin & Offices on LEFT, Filters + Add Zone on RIGHT */}
      <div
        className="rounded-xl p-4 border shadow-sm flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {adminZone ? (
          <div className="flex items-center gap-2 flex-wrap">
            <div
              onClick={() => setShowAdminSubZones((prev) => !prev)}
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl border cursor-pointer transition hover:opacity-90"
              style={{
                borderColor: showAdminSubZones ? 'var(--accent)' : 'var(--border-subtle)',
                backgroundColor: showAdminSubZones ? 'var(--accent-soft)' : 'var(--bg-app)',
              }}
              title="Click to view/hide Bulb, Fan, TV, and AC sub-zones"
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-bold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
              >
                <Building2 className="w-4 h-4" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">{adminZone.name}</span>
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                  >
                    4 Sub-Zones • {adminZone.rated_kw} kW
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    GPIO {adminZone.relay_pin ?? adminZone.gpio ?? 18}
                  </span>
                  <span>•</span>
                  {isAdminPending ? (
                    <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                      <Loader2 className="w-3 h-3 animate-spin" /> Switching...
                    </span>
                  ) : adminZone.is_on ? (
                    <span className="text-emerald-500 font-semibold">● ON (Confirmed)</span>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>○ OFF</span>
                  )}
                  <span>•</span>
                  <span className="text-[10px] font-medium underline" style={{ color: 'var(--accent)' }}>
                    {showAdminSubZones ? 'Hide Sub-Zones' : 'Click to view Fan, Bulb, TV, AC'}
                  </span>
                </div>
              </div>

              <div className="ml-1 text-slate-400">
                {showAdminSubZones ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </div>

            <button
              disabled={isAdminPending || !canToggleZones}
              onClick={handleAdminMasterToggle}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={
                isAdminPending
                  ? { backgroundColor: 'rgba(245, 158, 11, 0.18)', color: '#F59E0B' }
                  : adminZone.is_on
                  ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }
                  : { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
              }
            >
              {isAdminPending ? 'Pending...' : adminZone.is_on ? 'Turn All OFF' : 'Turn All ON'}
            </button>
          </div>
        ) : (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Admin &amp; Offices Zone not loaded
          </div>
        )}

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

      {/* Expandable 4 Sub-Zones Panel */}
      {showAdminSubZones && (
        <div
          className="rounded-xl p-5 border shadow-sm space-y-3 transition-all"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--accent)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Building2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Admin &amp; Offices — 4 Sub-Zone Appliances
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Individual controls for Bulb, Fan, TV, and AC (Total: 5.0 kW)
                {!hasBackendSubZones && ' • Local sub-load control'}
              </p>
            </div>
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
            >
              {adminSubZones.filter((s) => s.is_on).length} / {adminSubZones.length} Active
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            {adminSubZones.map((sub) => {
              const isPending = subLoadingId === sub.id;
              return (
                <div
                  key={sub.id}
                  className="rounded-lg p-3.5 border flex flex-col justify-between"
                  style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="p-1.5 rounded-md bg-black/5 dark:bg-white/5">
                        {getSubIcon(sub.type)}
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          sub.is_on ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {isPending ? '◌ Switching...' : sub.is_on ? '● ON' : '○ OFF'}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold mt-2">{sub.name}</h4>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Rated: <strong>{sub.rated_kw} kW</strong> ({Math.round(sub.rated_kw * 1000)}W)
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      disabled={isPending || !canToggleZones}
                      onClick={() => handleSubZoneToggle(sub.id, !sub.is_on)}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      style={
                        sub.is_on
                          ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }
                          : { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
                      }
                    >
                      {isPending ? 'Wait...' : sub.is_on ? 'Turn OFF' : 'Turn ON'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Auto-Shed Priority Flowchart Bar */}
      <div
        className="rounded-xl p-3.5 border flex items-center gap-3 text-xs"
        style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500" />
        <p style={{ color: 'var(--accent-soft-text)' }}>
          <strong>Greedy Shed Priority Order (&gt;85% / 34.85 kW):</strong> Computer Lab (8.5 kW) → Classroom (5.4 kW) → Admin &amp; Offices (5.0 kW [AC sheds first]). Server &amp; Security and Hostel are Critical and never shed.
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
                Classroom PIR Occupancy Automation Demo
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
              HC-SR501 Sensor on GPIO 27 • Automatically shuts OFF after 15s idle and restores on motion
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

      {/* Strictly the 4 Primary Grid Zones */}
      <ZoneGrid zones={filteredGridZones} onToggleZone={handleToggleZone} canControl={canToggleZones} />
    </div>
  );
}