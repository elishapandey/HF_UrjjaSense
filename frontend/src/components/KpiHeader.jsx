export default function KpiHeader({ data }) {
  const limitKw = data.limit_kw || 41.0;
  const totalKw = data.total_demand_kw ?? 0;
  const pct = Math.min(100, Math.round((totalKw / limitKw) * 100));

  const statusConfig = {
    NORMAL: { label: `NORMAL ${pct}%`, cls: 'bg-emerald-500/15 text-emerald-500', bar: '#10B981' },
    WARNING: { label: `WARNING ${pct}%`, cls: 'bg-amber-500/15 text-amber-500', bar: '#F59E0B' },
    SHED: { label: `SHED ${pct}%`, cls: 'bg-red-500/15 text-red-500', bar: '#EF4444' },
    OVERLOAD: { label: `OVERLOAD ${pct}%`, cls: 'bg-red-600 text-white', bar: '#EF4444' },
  }[data.status_level] || { label: `${pct}%`, cls: 'bg-slate-500/15 text-slate-400', bar: '#8B5CF6' };

  const peakPoint = (data.forecast || []).reduce(
    (max, pt) => (pt.predicted_kw > (max?.predicted_kw || 0) ? pt : max),
    null
  );
  const kwh = ((data.cumulative_wh || 0) / 1000).toFixed(3);

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        className="rounded-xl p-4 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Total Campus Demand
          </span>
          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusConfig.cls}`}>
            {statusConfig.label}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold">{totalKw.toFixed(1)} kW</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            / {limitKw} kW cap
          </span>
        </div>
        <div className="mt-2 w-full h-2 rounded-full bg-violet-500/15 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: statusConfig.bar }}
          />
        </div>
        <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
          Shed &gt; {data.shed_threshold_kw} kW (85%) • Restore &lt; {data.restore_threshold_kw} kW (70%)
        </p>
      </div>

      <div
        className="rounded-xl p-4 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Raw 5V/12V DC Bus
          </span>
          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/15 text-emerald-500">
            {data.source}
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold">
          {data.raw_dc?.voltage?.toFixed(1) ?? '--'}V · {data.raw_dc?.current?.toFixed(2) ?? '--'}A
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          Measured DC: <strong style={{ color: 'var(--text-primary)' }}>{data.raw_dc?.power?.toFixed(2) ?? '--'} W</strong> (Demo Rail)
        </p>
      </div>

      <div
        className="rounded-xl p-4 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Est. Cost (NPR {data.tariff_npr_per_kwh}/kWh)
          </span>
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/15 text-sky-500">
            ENERGY
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold">
          Rs {Number(data.estimated_cost_npr ?? 0).toFixed(2)}
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          {Number(data.cumulative_wh ?? 0).toFixed(1)} Wh (<strong style={{ color: 'var(--text-primary)' }}>{kwh} kWh</strong>)
        </p>
      </div>

      <div
        className="rounded-xl p-4 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            24h ML Peak Forecast
          </span>
          <span
            className="px-2 py-0.5 rounded text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
          >
            {data.model_metrics?.model_name || 'Pending'}
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold">
          {peakPoint ? `${peakPoint.predicted_kw} kW` : 'Pending'}{' '}
          <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
            {peakPoint ? `@ ${new Date(peakPoint.forecast_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
          </span>
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          MAE: {data.model_metrics?.mae ?? '--'} kW • RMSE: {data.model_metrics?.rmse ?? '--'} kW
        </p>
      </div>
    </section>
  );
}