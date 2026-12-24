export default function MlAnalyticsTab({ mlInfo }) {
  if (!mlInfo) return null;

  return (
    <section className="space-y-6">
      <div
        className="rounded-xl p-5 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold">24-Hour ML Forecasting &amp; Model Comparison</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Chronological 80/20 split • Selected Model: <strong>{mlInfo.model_name || 'Pending'}</strong>
            </p>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-soft-text)',
              borderColor: 'var(--accent)',
            }}
          >
            Training Source: {mlInfo.source || 'SIMULATED'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Held-out MAE</span>
            <p className="text-lg font-bold mt-1">{mlInfo.mae != null ? `${mlInfo.mae} kW` : 'Pending'}</p>
          </div>
          <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Held-out RMSE</span>
            <p className="text-lg font-bold mt-1">{mlInfo.rmse != null ? `${mlInfo.rmse} kW` : 'Pending'}</p>
          </div>
          <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>MAPE (non-zero actuals)</span>
            <p className="text-lg font-bold mt-1">{mlInfo.mape != null ? `${mlInfo.mape}%` : 'N/A'}</p>
          </div>
        </div>

        {(mlInfo.comparison || []).length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
                <tr>
                  <th className="py-2.5 pr-4">Model</th>
                  <th className="py-2.5 pr-4">Held-out MAE (kW)</th>
                  <th className="py-2.5 pr-4">Held-out RMSE (kW)</th>
                  <th className="py-2.5">MAPE (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {mlInfo.comparison.map((row) => {
                  const isWinner = row.model === mlInfo.model_name;
                  return (
                    <tr key={row.model}>
                      <td className="py-3 pr-4 font-semibold">
                        {row.model}
                        {isWinner && (
                          <span className="ml-2 px-2 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-500">
                            DEPLOYED
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">{row.mae} kW</td>
                      <td className="py-3 pr-4">{row.rmse} kW</td>
                      <td className="py-3">{row.mape != null ? `${row.mape}%` : 'N/A'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}