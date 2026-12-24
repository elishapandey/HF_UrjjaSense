export default function KpiHeader({ data }) {
  const pct = Math.min(100, Math.round((data.scaled_power_kw / data.demand_limit_kw) * 100));

  const statusConfig = {
    NORMAL: { label: `NORMAL ${pct}%`, cls: 'bg-emerald-500/15 text-emerald-500', bar: '#10B981' },
    WARNING: { label: `WARNING ${pct}%`, cls: 'bg-amber-500/15 text-amber-500', bar: '#F59E0B' },
    SHED_WARNING: { label: `SHEDDING ${pct}%`, cls: 'bg-red-500/15 text-red-500', bar: '#EF4444' },
    OVERLOAD: { label: `OVERLOAD ${pct}%`, cls: 'bg-red-600 text-white', bar: '#EF4444' },
  }[data.status_level] || { label: `${pct}%`, cls: 'bg-slate-500/15 text-slate-400', bar: '#8B5CF6' };

  const peakPoint = (data.forecast_24h || []).reduce(
    (max, pt) => (pt.forecast_kw > (max?.forecast_kw || 0) ? pt : max),
    null
  );

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        className="rounded-xl p-4 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Campus Scaled Demand
          </span>
          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusConfig.cls}`}>
            {statusConfig.label}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold">{data.scaled_power_kw.toFixed(1)} kW</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            / {data.demand_limit_kw} kW cap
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
            Raw DC Hardware Bus
          </span>
          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/15 text-emerald-500">
            {data.data_source} SENSOR
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold">
          {data.raw_dc?.voltage_v?.toFixed(1) ?? '0.0'}V · {data.raw_dc?.current_a?.toFixed(2) ?? '0.00'}A
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          Measured DC: <strong style={{ color: 'var(--text-primary)' }}>{data.raw_dc?.power_w?.toFixed(2) ?? '0.00'} W</strong> (5V/12V Safe Demo)
        </p>
      </div>

      <div
        className="rounded-xl p-4 border shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Est. Cost (Rs {data.tariff_npr_per_kwh}/kWh)
          </span>
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/15 text-sky-500">
            NPR TARIFF
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold">
          Rs {Number(data.estimated_cost_npr).toLocaleString()}
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          Cumulative Energy: <strong style={{ color: 'var(--text-primary)' }}>{data.energy_kwh} kWh</strong>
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
            {data.ml_info?.model_name || 'ML Model'}
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold">
          {peakPoint ? `${peakPoint.forecast_kw} kW` : '--'}{' '}
          <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
            {peakPoint ? `@ ${peakPoint.hour}` : ''}
          </span>
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          Test MAE: {data.ml_info?.metrics?.mae_kw ?? '--'} kW • RMSE: {data.ml_info?.metrics?.rmse_kw ?? '--'} kW
        </p>
      </div>
    </section>
  );
}