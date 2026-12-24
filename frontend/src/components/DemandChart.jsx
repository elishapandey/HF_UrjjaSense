import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';

export default function DemandChart({ forecast, shedThresholdKw, restoreThresholdKw, theme }) {
  const accentColor = theme === 'dark' ? '#8B5CF6' : '#6D28D9';
  const gridColor = theme === 'dark' ? '#26264F' : '#E4E0F7';
  const tickColor = theme === 'dark' ? '#A5B4FC' : '#64618C';

  const chartData = (forecast || []).map((pt) => ({
    ...pt,
    hour: new Date(pt.forecast_time).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
  }));

  return (
    <div
      className="rounded-xl p-5 border shadow-sm lg:col-span-2"
      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-sm font-bold">Live Demand &amp; 24-Hour ML Forecast (kW)</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Thresholds: 85% Shed ({shedThresholdKw} kW) • 70% Restore ({restoreThresholdKw} kW)
          </p>
        </div>
        <div className="flex gap-2 text-[11px] font-semibold">
          <span className="px-2 py-1 rounded border border-emerald-500/30 text-emerald-500">
            ● Actual kW
          </span>
          <span
            className="px-2 py-1 rounded border"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
          >
            --- ML Forecast
          </span>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Waiting for 24-hour ML forecast data...
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="hour" tick={{ fill: tickColor, fontSize: 11 }} stroke={gridColor} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} stroke={gridColor} domain={[0, 48]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: '0.5rem',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine
                y={shedThresholdKw}
                stroke="#EF4444"
                strokeDasharray="5 5"
                label={{ value: `85% Shed (${shedThresholdKw} kW)`, fill: '#EF4444', fontSize: 10, position: 'insideTopLeft' }}
              />
              <ReferenceLine
                y={restoreThresholdKw}
                stroke="#10B981"
                strokeDasharray="3 4"
                label={{ value: `70% Restore (${restoreThresholdKw} kW)`, fill: '#10B981', fontSize: 10, position: 'insideBottomLeft' }}
              />
              <Line
                type="monotone"
                dataKey="actual_kw"
                name="Actual (kW)"
                stroke="#10B981"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="predicted_kw"
                name="ML Predicted (kW)"
                stroke={accentColor}
                strokeWidth={2.5}
                strokeDasharray="6 4"
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}