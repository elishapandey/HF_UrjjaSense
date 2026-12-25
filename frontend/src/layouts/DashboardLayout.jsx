import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { api } from '../api/client';
import { useTheme } from '../hooks/useTheme';
import Navbar from '../components/Navbar';
import AddZoneModal from '../components/AddZoneModal';
import CsvImportModal from '../components/CsvImportModal';

export default function DashboardLayout({ user, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [isStale, setIsStale] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [showSettings, setShowSettings] = useState(false);
  const [showAddZone, setShowAddZone] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [capInput, setCapInput] = useState('41.0');
  const [tariffInput, setTariffInput] = useState('11.0');

  const lastSyncRef = useRef(Date.now());
  const canControl = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const fetchDashboard = async () => {
    try {
      const snapshot = await api.getDashboard();
      setData(snapshot);
      setIsOnline(snapshot.device_online !== false);
      lastSyncRef.current = Date.now();
      setIsStale(false);
      setErrorMsg('');
    } catch (err) {
      setIsOnline(false);
      setErrorMsg(err?.message || 'Unable to reach UrjaSense backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    const pollTimer = setInterval(fetchDashboard, 1500);
    const staleTimer = setInterval(() => {
      if (Date.now() - lastSyncRef.current > 4500) setIsStale(true);
    }, 1000);
    return () => {
      clearInterval(pollTimer);
      clearInterval(staleTimer);
    };
  }, []);

  const handleToggleZone = async (zoneId, targetOn) => {
    if (!canControl) {
      setErrorMsg('View-only account: sign in as Admin or Super Admin to toggle zones.');
      return;
    }
    try {
      await api.toggleZone(zoneId, targetOn);
      await fetchDashboard();
    } catch (err) {
      setErrorMsg(err?.message || 'Toggle failed');
    }
  };

  const handleToggleMode = async () => {
    if (!canControl || !data) return;
    try {
      await api.updateSettings({ mode: data.mode === 'AUTO' ? 'MANUAL' : 'AUTO' });
      await fetchDashboard();
    } catch (err) {
      setErrorMsg(err?.message || 'Mode change failed');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!canControl) return;
    try {
      await api.updateSettings({
        limit_kw: parseFloat(capInput),
        tariff_npr_per_kwh: parseFloat(tariffInput),
      });
      setShowSettings(false);
      await fetchDashboard();
    } catch (err) {
      setErrorMsg(err?.message || 'Saving settings failed');
    }
  };

  return (
    <div
      className="min-h-screen pb-12"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <Navbar
        user={user}
        canControl={canControl}
        onLogout={onLogout}
        theme={theme}
        toggleTheme={toggleTheme}
        isOnline={isOnline}
        isStale={isStale}
        lastUpdated={data?.last_updated}
        dataSource={data?.source}
        scaleSource={data?.source}
        mode={data?.mode || 'AUTO'}
        onToggleMode={handleToggleMode}
        onOpenAddZone={() => canControl && setShowAddZone(true)}
        onOpenCsvImport={() => canControl && setShowCsvImport(true)}
        onOpenSettings={() => {
          if (!canControl) return;
          if (data) {
            setCapInput(String(data.limit_kw));
            setTariffInput(String(data.tariff_npr_per_kwh));
          }
          setShowSettings(true);
        }}
      />

      {showSettings && canControl && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSettings}
            className="w-full max-w-sm rounded-xl p-5 border shadow-2xl space-y-4 bg-white dark:bg-[#121229]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <h3 className="text-sm font-bold">Grid Cap &amp; NPR Tariff Settings</h3>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                Demand Cap (kW) — Sheds at 85%, Restores at 70%
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={capInput}
                onChange={(e) => setCapInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-sm bg-transparent"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                Electricity Tariff (NPR / kWh)
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={tariffInput}
                onChange={(e) => setTariffInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-sm bg-transparent"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      <AddZoneModal
        isOpen={showAddZone && canControl}
        onClose={() => setShowAddZone(false)}
        onAddZone={async (payload) => {
          await api.addZone({ ...payload, relay_pin: payload.gpio });
          await fetchDashboard();
        }}
      />

      <CsvImportModal
        isOpen={showCsvImport && canControl}
        onClose={() => setShowCsvImport(false)}
        onImportCsv={async (file) => {
          const res = await api.importCsv(file);
          await fetchDashboard();
          return res;
        }}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {!canControl && (
          <div className="p-3 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-500 text-xs font-medium">
            Signed in as <strong>Normal User (View Only)</strong>. Sign in as <strong>Admin</strong> or <strong>Super Admin</strong> to toggle zones, add loads, import CSVs, or change grid limits.
          </div>
        )}

        {errorMsg && !/timeout|network error|unable to reach/i.test(errorMsg) && (
          <div className="p-3 rounded-xl border border-red-500/40 bg-red-500/10 text-red-500 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {loading || !data ? (
          <div className="py-20 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Connecting to UrjaSense telemetry...
          </div>
        ) : (
          <Outlet
            context={{
              data,
              theme,
              user,
              canControl,
              isAdmin: canControl,
              canToggleZones: canControl,
              handleToggleZone,
              handleTriggerAnomaly: async () => {
                await api.triggerNightAnomalyTest();
                fetchDashboard();
              },
              onOpenAddZone: () => canControl && setShowAddZone(true),
            }}
          />
        )}
      </main>
    </div>
  );
}