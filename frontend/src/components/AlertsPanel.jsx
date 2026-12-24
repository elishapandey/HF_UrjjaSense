import { AlertTriangle } from 'lucide-react';

export default function AlertsPanel({ alerts, onTriggerAnomaly }) {
  return (
    <div
      className="rounded-xl p-5 border shadow-sm flex flex-col justify-between"
      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
    >
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            Alerts &amp; Anomalies
          </h2>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/15 text-red-500">
            {alerts.length} Logged
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="text-xs py-8 text-center" style={{ color: 'var(--text-muted)' }}>
            No active threshold or night-time anomalies.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {alerts.map((alert) => {
              const typeLabel = alert.alert_type || alert.type || 'ALERT';
              const isHigh = alert.severity === 'HIGH' || typeLabel === 'NIGHT_ANOMALY';
              return (
                <div
                  key={alert.id}
                  className={`p-3 rounded-lg border ${
                    isHigh ? 'border-red-500/30 bg-red-500/10' : 'border-amber-500/30 bg-amber-500/10'
                  }`}
                >
                  <div className={`flex justify-between items-center text-[11px] font-bold ${isHigh ? 'text-red-500' : 'text-amber-500'}`}>
                    <span>{typeLabel}</span>
                    <span>{new Date(alert.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    {alert.message}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button
        onClick={onTriggerAnomaly}
        className="mt-4 w-full py-2 rounded-lg text-xs font-semibold border transition cursor-pointer hover:opacity-85"
        style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
      >
        Trigger Demo Night Anomaly Test (00:00–05:00)
      </button>
    </div>
  );
}