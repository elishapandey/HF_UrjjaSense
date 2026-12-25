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
  LogOut,
  LayoutDashboard,
  Cpu,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import UrjaSenseLogo from './UrjaSenseLogo';

export default function Navbar({
  user,
  canControl = false,
  onLogout,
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
      isActive ? 'text-white' : 'hover:opacity-80'
    }`;

  const navStyle = ({ isActive }) =>
    isActive
      ? { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
      : { color: 'var(--text-muted)' };

  const isAdmin = user?.role === 'ADMIN';
  const RoleIcon = isAdmin ? ShieldCheck : UserIcon;

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur"
      style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <UrjaSenseLogo size={32} textClass="text-lg" />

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
              {scaleSource || 'SIMULATED'} SCALE
            </span>
          </div>

          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Smart Load Control &amp; ML Peak Forecast • Last sync:{' '}
            {lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : 'Connecting...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            disabled={!canControl}
            onClick={onToggleMode}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-soft-text)',
              borderColor: 'var(--accent)',
            }}
            title={canControl ? 'Switch AUTO / MANUAL mode' : 'Admin access required'}
          >
            Mode: {mode}
          </button>

          <button
            disabled={!canControl}
            onClick={onOpenAddZone}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            title={canControl ? 'Add a new zone' : 'Admin access required'}
          >
            <PlusCircle className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">Add Zone</span>
          </button>

          <button
            disabled={!canControl}
            onClick={onOpenCsvImport}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            title={canControl ? 'Import CSV data' : 'Admin access required'}
          >
            <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            disabled={!canControl}
            onClick={onOpenSettings}
            className="p-2 rounded-lg border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            title={canControl ? 'Edit Demand Cap & NPR Tariff' : 'Admin access required'}
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            title="Toggle Light / Dark theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-violet-600" />
            )}
          </button>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
              isAdmin
                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                : 'bg-sky-500/15 text-sky-500 border-sky-500/30'
            }`}
            title={user?.email || user?.phone || ''}
          >
            <RoleIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAdmin ? 'Admin' : 'User'}</span>
          </span>

          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
            title="Log out"
          >
            <LogOut className="w-3.5 h-3.5 text-red-500" />
            <span className="hidden md:inline">Log out</span>
          </button>
        </div>
      </div>
    </header>
  );
}