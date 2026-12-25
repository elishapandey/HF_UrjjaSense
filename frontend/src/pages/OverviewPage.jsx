import { useOutletContext, Link } from 'react-router-dom';
import { ArrowRight, Cpu, CheckCircle2, AlertOctagon } from 'lucide-react';
import KpiHeader from '../components/KpiHeader';
import DemandChart from '../components/DemandChart';
import AlertsPanel from '../components/AlertsPanel';
import AuditLogTable from '../components/AuditLogTable';
import { isDeviceGroup } from '../api/deviceGroups';

export default function OverviewPage() {
  const { data, theme, handleTriggerAnomaly } = useOutletContext();

  const zones = (data.zones || []).filter((z) => !isDeviceGroup(z));
  const activeCount = zones.filter((z) => z.is_on).length;
  const shedCount = zones.filter((z) => z.auto_shed).length;
  const criticalCount = zones.filter((z) => z.priority === 'CRITICAL' && z.is_on).length;

  return (
    <div className="space-y-6">
      <KpiHeader data={data} />

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DemandChart
          forecast={data.forecast}
          shedThresholdKw={data.shed_threshold_kw}
          restoreThresholdKw={data.restore_threshold_kw}
          theme={theme}
        />
        <AlertsPanel alerts={data.alerts} onTriggerAnomaly={handleTriggerAnomaly} />
      </section>

      {/* Zone Status Summary Card */}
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
            <h3 className="text-sm font-bold">Campus Zone Control Center</h3>
            <div className="flex flex-wrap items-center gap-3 text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              <span className="flex items-center gap-1 text-emerald-500 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> {activeCount} / {zones.length} Active
              </span>
              <span>•</span>
              <span className="text-indigo-400 font-medium">{criticalCount} Critical Protected</span>
              {shedCount > 0 && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-red-500 font-medium">
                    <AlertOctagon className="w-3.5 h-3.5" /> {shedCount} Auto-Shed
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <Link
          to="/zones"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition hover:opacity-90 shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <span>Open Zone Management</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <AuditLogTable logs={data.audit_logs} />
    </div>
  );
}