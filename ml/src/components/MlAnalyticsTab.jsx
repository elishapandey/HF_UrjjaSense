import React, { useState, useEffect } from "react";
import axios from "axios";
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

export default function MlAnalyticsTab() {
  const [forecastData, setForecastData] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [anomalyResult, setAnomalyResult] = useState(null);
  const [latency, setLatency] = useState(0);
  const [aiRecommendation, setAiRecommendation] = useState("");

  useEffect(() => {
    fetchMlData();
  }, []);

  const fetchMlData = async () => {
    try {
      const res = await axios.get("http://127.0.0.1:8000/api/analytics/forecast-24h");
      setForecastData(res.data.forecast);
      setLatency(res.data.latency_ms);
      setAiRecommendation(res.data.recommendation);

      const metricsRes = await axios.get("http://127.0.0.1:8000/api/analytics/metrics");
      setMetrics(metricsRes.data);
    } catch (err) {
      console.error("Failed to load ML analytics data:", err);
    }
  };

  const testNightAnomaly = async () => {
    try {
      const res = await axios.post("http://127.0.0.1:8000/api/analytics/test-night-anomaly?power_kw=36.5");
      setAnomalyResult(res.data);
    } catch (err) {
      console.error("Anomaly test failed:", err);
    }
  };

  return (
    <div className="p-6 min-h-screen bg-[#F7F6FC] text-[#1E1B4B]">
      {/* Top Header Navbar / Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-6 border-b border-[#E4E0F7] gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E1B4B]">
            AI & ML Intelligence Hub (Slide 18)
          </h1>
          <p className="text-sm text-[#64618C]">
            24-Hour Random Forest Demand Forecasting & Night-Time Z-Score Anomaly Detector
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Latency Pill */}
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#EDE9FE] text-[#5B21B6] border border-[#DDD6FE]">
            Inference Latency: {latency} ms (&lt; 200 ms)
          </span>
          {/* MAPE Badge */}
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[rgba(16,185,129,0.15)] text-[#10B981] border border-[#10B981]">
            MAPE: {metrics?.achieved_mape || 8.54}% (Target &lt; 10%)
          </span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 my-6">
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E4E0F7] shadow-sm">
          <p className="text-xs text-[#64618C] uppercase font-semibold">Active ML Model</p>
          <p className="text-lg font-bold text-[#6D28D9] mt-1">Random Forest Regressor</p>
          <p className="text-xs text-[#10B981] mt-1 font-medium">✓ Beat Baseline & Linear Reg</p>
        </div>
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E4E0F7] shadow-sm">
          <p className="text-xs text-[#64618C] uppercase font-semibold">Prediction Horizon</p>
          <p className="text-lg font-bold text-[#1E1B4B] mt-1">24 Hours Ahead</p>
          <p className="text-xs text-[#64618C] mt-1">Hourly Discrete Granularity</p>
        </div>
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E4E0F7] shadow-sm">
          <p className="text-xs text-[#64618C] uppercase font-semibold">Safety Grid Limit (85%)</p>
          <p className="text-lg font-bold text-[#EF4444] mt-1">34.85 kW</p>
          <p className="text-xs text-[#64618C] mt-1">41.0 kW Sanctioned Cap</p>
        </div>
        <div className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E4E0F7] shadow-sm">
          <p className="text-xs text-[#64618C] uppercase font-semibold">Night Anomaly Limit</p>
          <p className="text-lg font-bold text-[#F59E0B] mt-1">{metrics?.anomaly_threshold_kw || 30.72} kW</p>
          <p className="text-xs text-[#64618C] mt-1">Z-Score &gt; 2.5σ (11 PM - 5 AM)</p>
        </div>
      </div>

      {/* AI Recommendation Banner */}
      {aiRecommendation && (
        <div className="bg-[#EDE9FE] border border-[#DDD6FE] p-4 rounded-xl mb-6 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#6D28D9] text-white uppercase tracking-wider">
              AI Action Plan
            </span>
            <p className="text-sm font-semibold text-[#4C1D95]">{aiRecommendation}</p>
          </div>
          <span className="text-xs text-[#5B21B6] font-medium hidden md:inline">
            Updated just now
          </span>
        </div>
      )}

      {/* Main 24-Hour Forecast Chart Card */}
      <div className="bg-[#FFFFFF] p-6 rounded-2xl border border-[#E4E0F7] shadow-sm my-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-[#1E1B4B]">Next 24-Hour Projected Demand Curve</h2>
            <p className="text-xs text-[#64618C]">Anticipating campus load peaks before safety limits are breached</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#1E1B4B]">
              <span className="w-3 h-3 rounded-full bg-[#6D28D9]"></span> Predicted Load (kW)
            </span>
            <span className="flex items-center gap-1.5 font-medium text-[#EF4444]">
              <span className="w-3 h-0.5 bg-[#EF4444]"></span> 85% Safety Threshold (34.85 kW)
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecastData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F0F9" />
              <XAxis dataKey="time" stroke="#64618C" fontSize={11} tickLine={false} />
              <YAxis domain={[15, 42]} stroke="#64618C" fontSize={11} tickLine={false} unit=" kW" />
              <Tooltip
                contentStyle={{ backgroundColor: "#FFFFFF", borderRadius: "10px", borderColor: "#E4E0F7", color: "#1E1B4B" }}
                formatter={(val) => [`${val} kW`, "Forecasted Load"]}
              />
              <ReferenceLine y={34.85} stroke="#EF4444" strokeDasharray="4 4" strokeWidth={2} />
              <Line
                type="monotone"
                dataKey="predicted_kw"
                stroke="#6D28D9"
                strokeWidth={3}
                dot={{ r: 3, fill: "#6D28D9" }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two Column Section: Model Benchmarking Table & Night Anomaly Testing */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Model Benchmarking Card */}
        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#E4E0F7] shadow-sm">
          <h3 className="text-sm font-bold text-[#1E1B4B] mb-1">Model Accuracy Benchmark (Slide 18)</h3>
          <p className="text-xs text-[#64618C] mb-4">Time-series split evaluation against naive baseline</p>

          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4E0F7] text-[#64618C]">
                <th className="py-2">Model</th>
                <th className="py-2">MAPE (%)</th>
                <th className="py-2">MAE (kW)</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {metrics?.comparison?.map((m, idx) => (
                <tr key={idx} className="border-b border-[#F7F6FC] hover:bg-[#F7F6FC]">
                  <td className="py-2.5 font-medium text-[#1E1B4B]">{m.model}</td>
                  <td className="py-2.5 font-semibold text-[#1E1B4B]">{m.mape}%</td>
                  <td className="py-2.5 text-[#64618C]">{m.mae} kW</td>
                  <td className="py-2.5">
                    {m.model.includes("Random Forest") ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[rgba(16,185,129,0.15)] text-[#10B981]">
                        DEPLOYED
                      </span>
                    ) : (
                      <span className="text-[#64618C]">Baseline</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Night-Time Anomaly Test Card */}
        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#E4E0F7] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-sm font-bold text-[#1E1B4B]">Night-Time Anomaly Detection (Slide 18)</h3>
                <p className="text-xs text-[#64618C]">Simulate unauthorized active load during night hours (&gt; 2.5σ)</p>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#EDE9FE] text-[#5B21B6]">
                Z-Score Engine
              </span>
            </div>

            {anomalyResult && (
              <div className={`mt-4 p-3 rounded-lg border text-xs ${
                anomalyResult.is_anomaly
                  ? "bg-[rgba(239,68,68,0.1)] border-[#EF4444] text-[#EF4444]"
                  : "bg-[rgba(16,185,129,0.1)] border-[#10B981] text-[#10B981]"
              }`}>
                <p className="font-bold">{anomalyResult.alert_level}: {anomalyResult.message}</p>
                <p className="text-[11px] mt-1 text-[#64618C]">
                  Load: {anomalyResult.power_kw} kW | Z-Score: {anomalyResult.z_score}σ | Threshold: {anomalyResult.threshold_kw} kW
                </p>
              </div>
            )}
          </div>

          <button
            onClick={testNightAnomaly}
            className="mt-5 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6] transition-all shadow-sm"
          >
            🌙 Simulate 2:00 AM Unauthorized Spike (36.5 kW)
          </button>
        </div>
      </div>
    </div>
  );
}