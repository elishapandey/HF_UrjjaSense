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
              Chronological 80/20 split • Selected Model: <strong>{mlInfo.model_name}</strong>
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
            Training Source: {mlInfo.data_source}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
              <tr>
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 pr-4">Held-out MAE (kW)</th>
                <th className="py-2.5 pr-4">Held-out RMSE (kW)</th>
                <th className="py-2.5">MAPE (%) — non-zero actuals</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {(mlInfo.comparison || []).map((row) => {
                const isWinner = row.model.toLowerCase().includes('random forest');
                return (
                  <tr key={row.model}>
                    <td className="py-3 pr-4 font-semibold">
                      {row.model}{' '}
                      {isWinner && (
                        <span className="ml-2 px-2 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-500">
                          DEPLOYED
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">{row.mae_kw} kW</td>
                    <td className="py-3 pr-4">{row.rmse_kw} kW</td>
                    <td className="py-3">{row.mape_pct != null ? `${row.mape_pct}%` : 'N/A'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-[11px] mt-4" style={{ color: 'var(--text-muted)' }}>
          Honest Evaluation Note: Metrics are reported strictly on the held-out 20% chronological test window. Night-time anomalies (00:00–05:00) flag loads &gt;1.4× baseline for operator review.
        </p>
      </div>
    </section>
  );
}