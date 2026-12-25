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
const TARIFF_NPR_PER_KWH = 11.0;

const FEATURE_LABELS = {
  same_hour_avg_7d: "7-Day Same-Hour Average",
  same_hour_avg_14d: "14-Day Same-Hour Average",
  smooth_lag_24h: "Smoothed Yesterday Load",
  prev_24h_mean: "Previous 24h Mean Load",
  prev_24h_max: "Previous 24h Peak Load",
  prev_24h_min: "Previous 24h Base Load",
  hour_sin_1: "Diurnal Cycle (24h Sin)",
  hour_cos_1: "Diurnal Cycle (24h Cos)",
  hour_sin_2: "Harmonic Cycle (12h Sin)",
  hour_cos_2: "Harmonic Cycle (12h Cos)",
  hour_sin_3: "Harmonic Cycle (8h Sin)",
  hour_cos_3: "Harmonic Cycle (8h Cos)",
  dow_sin: "Weekly Cycle (Sin)",
  dow_cos: "Weekly Cycle (Cos)",
  is_weekend: "Weekend Pattern",
};

function formatHourLabel(isoTime) {
  if (!isoTime) return "";
  const dt = new Date(isoTime);
  if (Number.isNaN(dt.getTime())) return String(isoTime);
  return dt.toLocaleTimeString([], { hour: "numeric", hour12: true });
}

function formatFullTime(isoTime) {
  if (!isoTime) return "";
  const dt = new Date(isoTime);
  if (Number.isNaN(dt.getTime())) return String(isoTime);
  return dt.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function getHourStatus(kw) {
  if (kw > CAP_KW) {
    return {
      label: "OVERLOAD",
      color: "#DC2626",
      bg: "rgba(220, 38, 38, 0.14)",
      action: "Pre-emptive Shed: Workshop (11.5 kW) + Pumps (9.0 kW) + Lab (8.5 kW)",
    };
  }
  if (kw > SHED_KW) {
    return {
      label: "SHED (>85%)",
      color: "#EF4444",
      bg: "rgba(239, 68, 68, 0.14)",
      action: "Pre-emptive Shed: Mechanical Workshop (11.5 kW) / Pumps (9.0 kW)",
    };
  }
  if (kw >= RESTORE_KW) {
    return {
      label: "WARNING (70-85%)",
      color: "#F59E0B",
      bg: "rgba(245, 158, 11, 0.15)",
      action: "Monitor High-Draw Loads (Hold Auto-Restore)",
    };
  }
  return {
    label: "NORMAL (<70%)",
    color: "#10B981",
    bg: "rgba(16, 185, 129, 0.15)",
    action: "Optimal Operating Band (All Circuits Permitted)",
  };
}

export default function MlAnalyticsTab() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      document.documentElement.classList.contains("dark") ||
      localStorage.getItem("urjjasense-theme") === "dark"
    );
  });

  const [forecastData, setForecastData] = useState([]);
  const [modelName, setModelName] = useState("Random Forest Regressor");
  const [sourceTag, setSourceTag] = useState("SIMULATED");
  const [metrics, setMetrics] = useState({ mae: null, rmse: null, mape: null });
  const [modelDetails, setModelDetails] = useState(null);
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
      const points = (payload.forecast || []).map((p, idx) => {
        const kw = Number(p.predicted_kw);
        const st = getHourStatus(kw);
        return {
          step: idx + 1,
          forecast_time: p.forecast_time,
          time: p.time || formatHourLabel(p.forecast_time),
          full_time: formatFullTime(p.forecast_time),
          predicted_kw: kw,
          pct_cap: ((kw / CAP_KW) * 100).toFixed(1),
          status: st,
        };
      });

      setForecastData(points);
      setModelName(
        payload.model_name === "RandomForestRegressor"
          ? "Random Forest Regressor"
          : payload.model_name || "Random Forest Regressor"
      );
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
          mape: mData.mape ?? payload.metrics?.mape ?? null,
        });
        setModelDetails(mData);
      } catch {
        setModelDetails(null);
      }
    } catch {
      setIsOffline(true);
      setForecastData([]);
      setModelDetails(null);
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
  const shedHours = forecastData.filter((p) => p.predicted_kw > SHED_KW);
  const projected24hKwh = forecastData.reduce((acc, p) => acc + p.predicted_kw, 0);
  const projected24hCost = projected24hKwh * TARIFF_NPR_PER_KWH;
  const peakOverLimit = Boolean(peakPoint && peakPoint.predicted_kw > SHED_KW);
  const peakCritical = Boolean(peakPoint && peakPoint.predicted_kw > CAP_KW);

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

  const comparison = modelDetails?.comparison || [];
  const featureImportances = modelDetails?.feature_importances || [];
  const datasetStats = modelDetails?.dataset_stats || null;
  const modelParams = modelDetails?.model_params || null;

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
              UrjaSense · Predictive Load Intelligence
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border" style={softPillStyle}>
              {sourceTag}
            </span>
            {isOffline ? (
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[#EF4444] border border-[#EF4444]"
                style={{ backgroundColor: "rgba(239, 68, 68, 0.15)" }}
              >
                OFFLINE
              </span>
            ) : (
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[#10B981] border border-[#10B981]"
                style={{ backgroundColor: "rgba(16, 185, 129, 0.15)" }}
              >
                MODEL LIVE
              </span>
            )}
          </div>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            24-Hour Campus Demand Forecasting &amp; Night Anomaly Detection · Sanctioned Cap {CAP_KW.toFixed(1)} kW · Synced: {lastUpdated || "..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {latencyMs !== null && (
            <span className="px-3 py-1.5 rounded-full text-xs font-semibold border" style={softPillStyle}>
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
          >
            {isDark ? "Light Mode" : "Dark Mode"}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "var(--text-muted)" }}>
            Forecasting Engine
          </p>
          <p className="text-base font-bold mt-1" style={{ color: "var(--accent)" }}>
            {modelName}
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {modelParams
              ? `${modelParams.n_estimators} Estimators · Max Depth ${modelParams.max_depth}`
              : "6 Temporal & Lag Features"}
          </p>
        </div>

        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "var(--text-muted)" }}>
            Held-Out Validation Error
          </p>
          <p className="text-xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>
            {metrics.mae !== null ? `MAE ${metrics.mae} kW` : "--"}
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            RMSE: {metrics.rmse !== null ? `${metrics.rmse} kW` : "--"} · MAPE: {metrics.mape !== null ? `${metrics.mape}%` : "--"}
          </p>
        </div>

        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "var(--text-muted)" }}>
            Predicted 24h Peak
          </p>
          <p
            className={`text-xl font-bold mt-1 ${
              peakCritical ? "text-[#DC2626]" : peakOverLimit ? "text-[#EF4444]" : "text-[#10B981]"
            }`}
          >
            {peakPoint ? `${peakPoint.predicted_kw} kW @ ${peakPoint.time}` : "--"}
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {shedHours.length} of 24 hours exceed 85% limit ({SHED_KW} kW)
          </p>
        </div>

        <div className="border rounded-2xl p-4 shadow-sm" style={cardStyle}>
          <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "var(--text-muted)" }}>
            Projected 24h Energy &amp; Cost
          </p>
          <p className="text-xl font-bold text-[#0EA5E9] mt-1">
            {forecastData.length ? `${projected24hKwh.toFixed(1)} kWh` : "--"}
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            Est. NPR {forecastData.length ? projected24hCost.toFixed(0) : "--"} (@ Rs {TARIFF_NPR_PER_KWH}/kWh)
          </p>
        </div>
      </div>

      {/* Pre-Emptive Decision Banner */}
      {peakPoint && (
        <div
          className={`rounded-2xl border p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            peakCritical ? "border-[#DC2626]" : peakOverLimit ? "border-[#EF4444]" : "border-[#10B981]"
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
                peakCritical ? "bg-[#DC2626]" : peakOverLimit ? "bg-[#EF4444]" : "bg-[#10B981]"
              }`}
            >
              {peakCritical ? "OVERLOAD RISK" : peakOverLimit ? "PRE-EMPTIVE SHED ADVISORY" : "GRID OPTIMAL"}
            </span>
            <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {peakOverLimit
                ? `AI forecasts a ${peakPoint.predicted_kw} kW peak at ${peakPoint.time} (+${(peakPoint.predicted_kw - SHED_KW).toFixed(2)} kW over 85% threshold). Shedding flexible loads ahead of ${peakPoint.time} prevents transformer overload while keeping Critical Server & Hostel Essentials 100% protected.`
                : `All next 24 hours are forecasted safely under the ${SHED_KW} kW (85%) threshold. No automated load shedding required.`}
            </p>
          </div>
        </div>
      )}

      {/* 24-Hour Curve Chart */}
      <div className="border rounded-2xl p-6 mb-6 shadow-sm" style={cardStyle}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              24-Hour Projected Demand Curve
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Iterative hourly predictions plotted against 85% Shed ({SHED_KW} kW) &amp; 70% Restore ({RESTORE_KW} kW) limits
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5" style={{ color: "var(--text-primary)" }}>
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: "var(--accent)" }}></span> Predicted kW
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
          <div className="h-72 flex items-center justify-center text-sm" style={{ color: "var(--text-muted)" }}>
            Generating 24-hour demand forecast...
          </div>
        ) : forecastData.length === 0 ? (
          <div className="h-72 flex items-center justify-center text-sm text-[#EF4444]">
            Forecast service unavailable — verify the FastAPI backend is running on port 8000.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                <XAxis dataKey="time" stroke={chartAxis} fontSize={11} />
                <YAxis domain={[0, 48]} stroke={chartAxis} fontSize={11} unit=" kW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartTooltipBg,
                    borderRadius: "10px",
                    borderColor: chartGrid,
                    color: chartTooltipText,
                  }}
                  labelStyle={{ color: chartAxis }}
                  formatter={(value) => [`${value} kW`, "Predicted Demand"]}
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

      {/* Hour-by-Hour 24-Hour Prediction Schedule */}
      <div className="border rounded-2xl p-6 mb-6 shadow-sm" style={cardStyle}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              Hour-by-Hour 24-Hour Forecast Schedule
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Next 24 discrete hourly demand projections with automated load-control advisories
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold border" style={softPillStyle}>
            {forecastData.length} Hourly Slots
          </span>
        </div>

        <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border" style={{ borderColor: "var(--border-subtle)" }}>
          <table className="w-full text-left text-xs border-collapse">
            <thead
              className="sticky top-0 border-b"
              style={{ backgroundColor: "var(--bg-header)", borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
            >
              <tr>
                <th className="py-3 px-4">Horizon</th>
                <th className="py-3 px-4">Forecast Time</th>
                <th className="py-3 px-4">Predicted Load</th>
                <th className="py-3 px-4">% of 41 kW Cap</th>
                <th className="py-3 px-4">Grid Status</th>
                <th className="py-3 px-4">Recommended AI Action</th>
              </tr>
            </thead>
            <tbody>
              {forecastData.map((row) => (
                <tr key={row.step} className="border-b" style={{ borderColor: "var(--border-subtle)" }}>
                  <td className="py-2.5 px-4 font-semibold" style={{ color: "var(--text-muted)" }}>
                    +{row.step}h
                  </td>
                  <td className="py-2.5 px-4 font-semibold" style={{ color: "var(--text-primary)" }}>
                    {row.full_time}
                  </td>
                  <td className="py-2.5 px-4 font-bold" style={{ color: "var(--accent)" }}>
                    {row.predicted_kw.toFixed(2)} kW
                  </td>
                  <td className="py-2.5 px-4" style={{ color: "var(--text-muted)" }}>
                    {row.pct_cap}%
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ color: row.status.color, backgroundColor: row.status.bg }}
                    >
                      {row.status.label}
                    </span>
                  </td>
                  <td className="py-2.5 px-4" style={{ color: "var(--text-primary)" }}>
                    {row.status.action}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Analytics & Night Anomaly */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Feature Importances */}
        <div className="border rounded-2xl p-5 shadow-sm" style={cardStyle}>
          <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            Model Feature Drivers
          </h3>
          <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
            Relative weight of temporal &amp; lag inputs in forecast decisions
          </p>
          <div className="space-y-3">
            {featureImportances.map((f) => (
              <div key={f.feature}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                    {FEATURE_LABELS[f.feature] || f.feature}
                  </span>
                  <span className="font-bold" style={{ color: "var(--accent)" }}>
                    {f.importance_pct}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--bg-app)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, f.importance_pct)}%`, backgroundColor: "var(--accent)" }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Benchmark Comparison */}
        <div className="border rounded-2xl p-5 shadow-sm" style={cardStyle}>
          <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            Validation Benchmark (80/20 Split)
          </h3>
          <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
            Evaluated chronologically on held-out 20% validation window
          </p>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                <th className="py-2">Model</th>
                <th className="py-2">MAE</th>
                <th className="py-2">RMSE</th>
                <th className="py-2">MAPE</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row, idx) => {
                const isRf = String(row.model).toLowerCase().includes("histgradientboosting");
                return (
                  <tr key={idx} className="border-b" style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="py-2.5 font-semibold" style={{ color: isRf ? "var(--accent)" : "var(--text-primary)" }}>
                      {row.model}
                      {isRf && (
                        <span
                          className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold text-[#10B981]"
                          style={{ backgroundColor: "rgba(16, 185, 129, 0.15)" }}
                        >
                          ACTIVE
                        </span>
                      )}
                    </td>
                    <td className="py-2.5" style={{ color: "var(--text-muted)" }}>{row.mae} kW</td>
                    <td className="py-2.5" style={{ color: "var(--text-muted)" }}>{row.rmse ?? "--"} kW</td>
                    <td className="py-2.5 font-bold" style={{ color: "var(--text-primary)" }}>{row.mape}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {datasetStats && (
            <div className="mt-4 pt-3 border-t text-xs space-y-1" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
              <p>
                Training Corpus: <strong style={{ color: "var(--text-primary)" }}>{datasetStats.total_rows} hrs</strong> ({datasetStats.train_rows} train / {datasetStats.test_rows} test)
              </p>
              <p>
                Observed Demand Band: <strong style={{ color: "var(--text-primary)" }}>{datasetStats.min_kw} – {datasetStats.max_kw} kW</strong> (Avg {datasetStats.mean_kw} kW)
              </p>
            </div>
          )}
        </div>

        {/* Night Anomaly Review Trigger */}
        <div className="border rounded-2xl p-5 shadow-sm flex flex-col justify-between" style={cardStyle}>
          <div>
            <div className="flex justify-between items-start gap-2 mb-3">
              <div>
                <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                  Night Anomaly Detection (00:00–05:00)
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Flags overnight demand exceeding 1.4× baseline ({NIGHT_BASELINE_KW} kW)
                </p>
              </div>
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#0EA5E9]"
                style={{ backgroundColor: "rgba(14, 165, 233, 0.15)" }}
              >
                REVIEW
              </span>
            </div>

            <div className="flex items-center gap-3 mb-4">
              <label className="text-xs font-semibold" style={{ color: "var(--text-muted)" }} htmlFor="night-kw">
                Test 02:00 AM Load (kW):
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
                  anomalyResult.is_anomaly ? "border-[#EF4444] text-[#EF4444]" : "border-[#10B981] text-[#10B981]"
                }`}
                style={{
                  backgroundColor: anomalyResult.is_anomaly ? "rgba(239, 68, 68, 0.12)" : "rgba(16, 185, 129, 0.12)",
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
            Run 02:00 AM Anomaly Check
          </button>
        </div>
      </div>
    </div>
  );
}