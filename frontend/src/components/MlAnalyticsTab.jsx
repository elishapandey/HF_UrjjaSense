import React, { useEffect, useState, useCallback } from "react";
import api from "../api/axiosConfig";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from "recharts";

const SHED_KW = 34.85;
const RESTORE_KW = 28.7;
const CAP_KW = 41.0;
const NIGHT_BASELINE_KW = 11.5;

function formatHourLabel(isoTime) {
  if (!isoTime) return "";
  const dt = new Date(isoTime);
  if (Number.isNaN(dt.getTime())) return String(isoTime);
  return dt.toLocaleTimeString([], { hour: "numeric", hour12: true });
}

function buildFallbackForecast() {
  const curve = [
    11.5, 11.2, 11.0, 11.1, 11.4, 12.2, 21.0, 22.8,
    24.0, 30.8, 32.1, 33.0, 30.5, 25.8, 25.2, 26.0,
    34.2, 35.1, 34.0, 39.8, 39.2, 37.6, 17.5, 15.2,
  ];
  const now = new Date();
  now.setMinutes(0, 0, 0);
  return curve.map((kw, idx) => {
    const dt = new Date(now.getTime() + (idx + 1) * 3600000);
    return {
      forecast_time: dt.toISOString(),
      time: formatHourLabel(dt.toISOString()),
      predicted_kw: kw,
    };
  });
}

export default function MlAnalyticsTab() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("urjjasense-theme") === "dark";
  });

  const [forecastData, setForecastData] = useState([]);
  const [modelName, setModelName] = useState("RandomForestRegressor");
  const [sourceTag, setSourceTag] = useState("SIMULATED");
  const [metrics, setMetrics] = useState({ mae: null, rmse: null, mape: null });
  const [comparison, setComparison] = useState([]);
  const [latencyMs, setLatencyMs] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [testPowerKw, setTestPowerKw] = useState(22.5);
  const [anomalyResult, setAnomalyResult] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem("urjjasense-theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("urjjasense-theme", "light");
    }
  }, [isDark]);

  const fetchMlData = useCallback(async () => {
    setLoading(true);
    try {
      let fRes;
      try {
        fRes = await api.get("/api/forecast");
      } catch {
        fRes = await api.get("/api/analytics/forecast-24h");
      }

      const payload = fRes.data || {};
      const points = (payload.forecast || []).map((p) => ({
        forecast_time: p.forecast_time,
        time: p.time || formatHourLabel(p.forecast_time),
        predicted_kw: Number(p.predicted_kw),
      }));

      setForecastData(points);
      setModelName(payload.model_name || "RandomForestRegressor");
      setSourceTag(payload.source || "SIMULATED");
      setLatencyMs(payload.latency_ms ?? null);
      setIsOffline(false);
      setLastUpdated(new Date().toLocaleTimeString());

      if (payload.metrics) {
        setMetrics({
          mae: payload.metrics.mae ?? null,
          rmse: payload.metrics.rmse ?? null,
          mape: payload.metrics.mape ?? null,
        });
      }

      try {
        const mRes = await api.get("/api/analytics/metrics");
        const mData = mRes.data || {};
        setMetrics({
          mae: mData.mae ?? payload.metrics?.mae ?? null,
          rmse: mData.rmse ?? payload.metrics?.rmse ?? null,
          mape: mData.mape ?? mData.achieved_mape ?? payload.metrics?.mape ?? null,
        });
        if (Array.isArray(mData.comparison)) {
          setComparison(mData.comparison);
        }
      } catch {
        // Optional when Sneha embeds metrics directly in /api/forecast
      }
    } catch {
      setIsOffline(true);
      setSourceTag("SIMULATED");
      setModelName("RandomForestRegressor (Offline Preview)");
      setForecastData(buildFallbackForecast());
      setMetrics({ mae: null, rmse: null, mape: null });
      setComparison([]);
      setLatencyMs(null);
      setLastUpdated("Offline");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMlData();
  }, [fetchMlData]);

  const peakPoint = forecastData.reduce(
    (best, curr) => (!best || curr.predicted_kw > best.predicted_kw ? curr : best),
    null
  );
  const peakOverLimit = peakPoint && peakPoint.predicted_kw > SHED_KW;
  const peakCritical = peakPoint && peakPoint.predicted_kw > CAP_KW;

  const runNightAnomalyTest = async () => {
    const kw = Number(testPowerKw) || 0;
    try {
      const res = await api.post(`/api/analytics/test-night-anomaly?power_kw=${kw}`);
      setAnomalyResult(res.data);
    } catch {
      const threshold = Number((NIGHT_BASELINE_KW * 1.4).toFixed(2));
      const isAnom = kw > threshold || kw > 20.0;
      setAnomalyResult({
        is_anomaly: isAnom,
        alert_type: isAnom ? "NIGHT_ANOMALY" : null,
        severity: isAnom ? "WARNING" : "NORMAL",
        message: isAnom
          ? `02:00 demand (${kw.toFixed(1)} kW) exceeded 1.4x night baseline (${NIGHT_BASELINE_KW.toFixed(1)} kW)`
          : `02:00 demand (${kw.toFixed(1)} kW) is within normal night baseline.`,
      });
    }
  };

  // Theme-synced values for Recharts SVG props
  const chartAccent = isDark ? "#8B5CF6" : "#6D28D9";
  const chartGrid = isDark ? "#26264F" : "#E4E0F7";
  const chartAxis = isDark ? "#A5B4FC" : "#64618C";
  const chartTooltipBg = isDark ? "#121229" : "#FFFFFF";
  const chartTooltipText = isDark ? "#F5F3FF" : "#1E1B4B";

  const cardStyle = {
    backgroundColor: "var(--bg-card)",
    borderColor: "var(--border-subtle)",
  };

  const softPillStyle = {
    backgroundColor: "var(--accent-soft)",
    color: "var(--accent-soft-text)",
    borderColor: "var(--border-subtle)",
  };

  return (
    <div
      className="min-h-screen p-6 transition-colors duration-200"
      style={{ backgroundColor: "var(--bg-app)", color: "var(--text-primary)" }}
    >
      {/* Top Navbar / Header */}
      <div
        className="border rounded-2xl p-6 mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-sm"
        style={{ backgroundColor: "var(--bg-header)", borderColor: "var(--border-subtle)" }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
              ML Demand Forecasting &amp; Anomaly Hub
            </h1>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
              style={softPillStyle}
            >
              {sourceTag}
            </span>
            {isOffline ? (
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[#EF4444] border border-[#EF4444]"
                style={{ backgroundColor: "rgba(239, 68, 68, 0.15)" }}
              >
                OFFLINE / PREVIEW
              </span>
            ) : (
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[#10B981] border border-[#10B981]"
                style={{ backgroundColor: "rgba(16, 185, 129, 0.15)" }}
              >
                LIVE API
              </span>
            )}
          </div>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            24-hour iterative forecast · Campus Cap {CAP_KW.toFixed(1)} kW · Last updated:{" "}
            {lastUpdated || "Loading..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {latencyMs !== null && (
            <span
              className="px-3 py-1.5 rounded-full text-xs font-semibold border"
              style={softPillStyle}
            >
              Inference: {latencyMs} ms
            </span>
          )}
          <button
            onClick={fetchMlData}
            className="px-4 py-1.5 rounded-xl text-xs font-bold border transition hover:opacity-90"
            style={softPillStyle}
          >
            Refresh Forecast
          </button>
          <button
            onClick={() => setIsDark((prev) => !prev)}
            className="px-4 py-1.5 rounded-xl text-xs font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: "var(--accent)" }}
            aria-label="Toggle light and dark theme"
          >
            {isDark ? "☀ Light Mode" : "🌙 Dark Mode"}
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p
            className="text-[11px] uppercase tracking-wider font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Model Deployed
          </p>
          <p
            className="text-base font-bold mt-1 break-words"
            style={{ color: "var(--accent)" }}
          >
            {modelName}
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            Chronological 80/20 split
          </p>
        </div>

        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p
            className="text-[11px] uppercase tracking-wider font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Held-Out MAE / RMSE
          </p>
          <p className="text-xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>
            {metrics.mae !== null ? `${metrics.mae} kW` : "—"}
            <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
              {" / "}
              {metrics.rmse !== null ? `${metrics.rmse} kW` : "—"}
            </span>
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            MAPE: {metrics.mape !== null ? `${metrics.mape}%` : "N/A"}
          </p>
        </div>

        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p
            className="text-[11px] uppercase tracking-wider font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Predicted 24h Peak
          </p>
          <p
            className={`text-xl font-bold mt-1 ${
              peakCritical
                ? "text-[#DC2626]"
                : peakOverLimit
                ? "text-[#EF4444]"
                : "text-[#10B981]"
            }`}
          >
            {peakPoint ? `${peakPoint.predicted_kw} kW` : "—"}
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {peakPoint ? `Expected around ${peakPoint.time}` : "Awaiting data"}
          </p>
        </div>

        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p
            className="text-[11px] uppercase tracking-wider font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Night Anomaly Window
          </p>
          <p className="text-xl font-bold text-[#0EA5E9] mt-1">00:00 – 05:00</p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            Review if &gt; {(NIGHT_BASELINE_KW * 1.4).toFixed(1)} kW (1.4× baseline)
          </p>
        </div>
      </div>

      {/* Peak Warning / Overload / Normal Banner */}
      <div
        className={`rounded-2xl border p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
          peakCritical
            ? "border-[#DC2626]"
            : peakOverLimit
            ? "border-[#EF4444]"
            : "border-[#10B981]"
        }`}
        style={{
          backgroundColor: peakCritical
            ? "rgba(220, 38, 38, 0.14)"
            : peakOverLimit
            ? "rgba(239, 68, 68, 0.12)"
            : "rgba(16, 185, 129, 0.12)",
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase text-white shrink-0 ${
              peakCritical
                ? "bg-[#DC2626]"
                : peakOverLimit
                ? "bg-[#EF4444]"
                : "bg-[#10B981]"
            }`}
          >
            {peakCritical
              ? "OVERLOAD (>100%)"
              : peakOverLimit
              ? "SHED RISK (>85%)"
              : "NORMAL"}
          </span>
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {peakOverLimit
              ? `Projected peak of ${peakPoint.predicted_kw} kW at ${peakPoint.time} exceeds the 85% shed threshold (${SHED_KW} kW). Flexible loads (Workshop 11.5 kW, Pumps 9.0 kW) are recommended for shedding.`
              : `All next 24 forecasted hours stay below the 85% shed threshold (${SHED_KW} kW).`}
          </p>
        </div>
      </div>

      {/* Main 24-Hour Forecast Chart */}
      <div className="border rounded-2xl p-6 mb-6 shadow-sm" style={cardStyle}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              Next 24-Hour Projected Campus Demand
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Iterative hourly forecast vs. 85% shed ({SHED_KW} kW) &amp; 70% restore ({RESTORE_KW} kW) lines
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5" style={{ color: "var(--text-primary)" }}>
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: "var(--accent)" }}
              ></span>{" "}
              Forecast (kW)
            </span>
            <span className="flex items-center gap-1.5 text-[#EF4444]">
              <span className="w-4 h-0.5 bg-[#EF4444]"></span> Shed ({SHED_KW} kW)
            </span>
            <span className="flex items-center gap-1.5 text-[#10B981]">
              <span className="w-4 h-0.5 bg-[#10B981]"></span> Restore ({RESTORE_KW} kW)
            </span>
          </div>
        </div>

        {loading ? (
          <div
            className="h-72 flex items-center justify-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Loading 24-hour forecast...
          </div>
        ) : forecastData.length === 0 ? (
          <div
            className="h-72 flex items-center justify-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            No forecast points available yet.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                <XAxis dataKey="time" stroke={chartAxis} fontSize={11} />
                <YAxis domain={[0, 45]} stroke={chartAxis} fontSize={11} unit=" kW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartTooltipBg,
                    borderRadius: "10px",
                    borderColor: chartGrid,
                    color: chartTooltipText,
                  }}
                  labelStyle={{ color: chartAxis }}
                  formatter={(value) => [`${value} kW`, "Predicted"]}
                />
                <ReferenceLine y={SHED_KW} stroke="#EF4444" strokeDasharray="5 5" strokeWidth={2} />
                <ReferenceLine y={RESTORE_KW} stroke="#10B981" strokeDasharray="4 4" strokeWidth={1.5} />
                <Line
                  type="monotone"
                  dataKey="predicted_kw"
                  stroke={chartAccent}
                  strokeWidth={3}
                  dot={{ r: 3, fill: chartAccent }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Bottom Row: Model Comparison & Night Anomaly Test */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border rounded-2xl p-5 shadow-sm" style={cardStyle}>
          <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            Model Comparison (Held-Out Test Set)
          </h3>
          <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
            Metrics loaded honestly from <span className="font-mono">ml/model_metrics.json</span>
          </p>

          {comparison.length === 0 ? (
            <div
              className="text-xs py-6 text-center rounded-xl border"
              style={{
                backgroundColor: "var(--bg-app)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              Start the backend API to load live held-out comparison metrics.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
                >
                  <th className="py-2">Model</th>
                  <th className="py-2">MAE (kW)</th>
                  <th className="py-2">MAPE (%)</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row, idx) => {
                  const chosen = String(row.model).toLowerCase().includes("random forest");
                  return (
                    <tr
                      key={idx}
                      className="border-b transition"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <td className="py-2.5 font-semibold" style={{ color: "var(--text-primary)" }}>
                        {row.model}
                      </td>
                      <td className="py-2.5" style={{ color: "var(--text-muted)" }}>
                        {row.mae} kW
                      </td>
                      <td className="py-2.5 font-bold" style={{ color: "var(--text-primary)" }}>
                        {row.mape !== null && row.mape !== undefined ? `${row.mape}%` : "N/A"}
                      </td>
                      <td className="py-2.5">
                        {chosen ? (
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold text-[#10B981]"
                            style={{ backgroundColor: "rgba(16, 185, 129, 0.15)" }}
                          >
                            SELECTED
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>Evaluated</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div
          className="border rounded-2xl p-5 shadow-sm flex flex-col justify-between"
          style={cardStyle}
        >
          <div>
            <div className="flex justify-between items-start gap-2 mb-3">
              <div>
                <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                  Night Anomaly Review Trigger
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Tests 02:00 AM demand against 1.4× night baseline ({NIGHT_BASELINE_KW} kW)
                </p>
              </div>
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#0EA5E9]"
                style={{ backgroundColor: "rgba(14, 165, 233, 0.15)" }}
              >
                FLAG FOR REVIEW
              </span>
            </div>

            <div className="flex items-center gap-3 mb-4">
              <label
                className="text-xs font-semibold"
                style={{ color: "var(--text-muted)" }}
                htmlFor="night-kw"
              >
                Simulated 02:00 Load (kW):
              </label>
              <input
                id="night-kw"
                type="number"
                step="0.5"
                min="0"
                max="56.9"
                value={testPowerKw}
                onChange={(e) => setTestPowerKw(e.target.value)}
                className="w-24 px-3 py-1.5 rounded-lg border text-sm font-semibold focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-app)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {anomalyResult && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  anomalyResult.is_anomaly
                    ? "border-[#EF4444] text-[#EF4444]"
                    : "border-[#10B981] text-[#10B981]"
                }`}
                style={{
                  backgroundColor: anomalyResult.is_anomaly
                    ? "rgba(239, 68, 68, 0.12)"
                    : "rgba(16, 185, 129, 0.12)",
                }}
              >
                <p className="font-bold">
                  {anomalyResult.alert_type || "NORMAL"} · {anomalyResult.severity}
                </p>
                <p className="mt-1" style={{ color: "var(--text-primary)" }}>
                  {anomalyResult.message}
                </p>
              </div>
            )}
          </div>

          <button
            onClick={runNightAnomalyTest}
            className="mt-5 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white transition shadow-sm hover:opacity-90"
            style={{ backgroundColor: "var(--accent)" }}
          >
            Run 02:00 AM Anomaly Test
          </button>
        </div>
      </div>
    </div>
  );
}