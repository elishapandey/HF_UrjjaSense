import { Download } from 'lucide-react';
import { api } from '../api/client';

// The backend sends true/false, the mock data sends 'ON'/'OFF'
const stateLabel = (s) => (s === true ? 'ON' : s === false ? 'OFF' : s || null);

export default function AuditLogTable({ logs }) {
  const handleExportCsv = () => {
    if (!api.isMock) {
      window.open(api.getAuditExportUrl(), '_blank');
      return;
    }
    const header = 'Time,Zone,Action,Actor,Previous,New,Reason\n';
    const rows = logs
      .map((l) => `"${l.timestamp}","${l.zone_name}","${l.action}","${l.actor}","${l.previous_state || ''}","${l.new_state || ''}","${l.reason}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urjasense-audit-logs-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      className="rounded-xl p-5 border shadow-sm"
      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold">Switching &amp; Load-Shedding Audit Logs</h2>
        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline"
          style={{ color: 'var(--accent)' }}
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {logs.length === 0 ? (
        <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
          No switching events recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
              <tr>
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Zone</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">State</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 pr-4 font-medium">{log.zone_name}</td>
                  <td
                    className={`py-2.5 pr-4 font-semibold ${
                      stateLabel(log.new_state) === 'ON' || log.action?.includes('ON') || log.action?.includes('RESTORE')
                        ? 'text-emerald-500'
                        : 'text-red-500'
                    }`}
                  >
                    {log.action}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[11px]">
                    {stateLabel(log.previous_state) && stateLabel(log.new_state)
                      ? `${stateLabel(log.previous_state)} → ${stateLabel(log.new_state)}`
                      : '--'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[11px]">{log.actor}</td>
                  <td className="py-2.5" style={{ color: 'var(--text-muted)' }}>
                    {log.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}