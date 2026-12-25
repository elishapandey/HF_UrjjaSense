import { NavLink } from 'react-router-dom';
import {
  Sun,
  Moon,
  Wifi,
  WifiOff,
  Activity,
  Sliders,
  PlusCircle,
  Upload,
  UserCheck,
  LayoutDashboard,
  Cpu,
} from 'lucide-react';

export default function Navbar({
  theme,
  toggleTheme,
  isOnline,
  isStale,
  lastUpdated,
  dataSource,
  scaleSource,
  mode,
  onToggleMode,
  onOpenSettings,
  onOpenAddZone,
  onOpenCsvImport,
}) {
  const navClass = ({ isActive }) =>
    `px-3 py-1.5 rounded-md transition flex items-center gap-1.5 cursor-pointer text-xs font-semibold ${
      isActive
        ? 'text-white'
        : 'hover:opacity-80'
    }`;

  const navStyle = ({ isActive }) =>
    isActive
      ? { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
      : { color: 'var(--text-muted)' };

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur"
      style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-md"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            U
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">UrjaSense</h1>
              {!isOnline || isStale ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 text-red-500 border border-red-500/30">
                  <WifiOff className="w-3 h-3" />
                  {!isOnline ? 'OFFLINE' : 'STALE DATA'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  <Wifi className="w-3 h-3" />
                  {dataSource || 'LIVE'} (1.5s)
                </span>
              )}
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-semibold border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-soft-text)',
                  borderColor: 'var(--accent)',
                }}
              >
                {scaleSource || 'SIMULATED'} SCALE: 56.9 kW
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Smart Load Control &amp; ML Peak Forecast • Last sync:{' '}
              {lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : 'Connecting...'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Main Navigation Tabs */}
          <nav
            className="flex rounded-lg p-1 border text-xs font-semibold"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
          >
            <NavLink to="/dashboard" className={navClass} style={navStyle}>
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Overview</span>
            </NavLink>
            <NavLink to="/zones" className={navClass} style={navStyle}>
              <Cpu className="w-3.5 h-3.5" />
              <span>Zones</span>
            </NavLink>
            <NavLink to="/ml" className={navClass} style={navStyle}>
              <Activity className="w-3.5 h-3.5" />
              <span>ML Analytics</span>
            </NavLink>
          </nav>

          <button
            onClick={onToggleMode}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-soft-text)',
              borderColor: 'var(--accent)',
            }}
          >
            Mode: {mode}
          </button>

          <button
            onClick={onOpenAddZone}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <PlusCircle className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">Add Zone</span>
          </button>

          <button
            onClick={onOpenCsvImport}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="p-2 rounded-lg border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            title="Edit Demand Cap & NPR Tariff"
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-violet-600" />}
          </button>

          <span
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
            Admin
          </span>
        </div>
      </div>
    </header>
  );
}