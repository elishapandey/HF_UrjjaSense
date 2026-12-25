import axios from 'axios';
import {
  getMockDashboard,
  mockAddZone,
  mockImportCsv,
  mockToggleZone,
  mockTriggerNightAnomaly,
  mockUpdateSettings,
  MOCK_FORECAST,
  MOCK_MODEL_METRICS,
} from './mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

const http = axios.create({ baseURL: BASE_URL, timeout: 15000 });

export const api = {
  isMock: USE_MOCK,
  async getDashboard() {
    if (USE_MOCK) return getMockDashboard();
    const { data } = await http.get('/api/dashboard');
    return data;
  },

async toggleSubZone(zoneId, subZoneId, targetState) {
    if (USE_MOCK) return mockToggleSubZone(zoneId, subZoneId, targetState);
    const { data } = await http.post(`/api/zones/${zoneId}/subzones/${subZoneId}/toggle`, {
      target_state: targetState,
    });
    return data;
  },
async togglePirMotion(hasMotion) {
    if (USE_MOCK) return mockTogglePirMotion(hasMotion);
    const { data } = await http.post('/api/demo/pir-motion', { motion_detected: hasMotion });
    return data;
  },

  async toggleZone(id, targetOn) {
    if (USE_MOCK) return mockToggleZone(id, targetOn);
    const { data } = await http.post(`/api/zones/${id}/toggle`, { target_state: targetOn });
    return data;
  },
  async updateSettings(payload) {
    if (USE_MOCK) return mockUpdateSettings(payload);
    const { data } = await http.put('/api/settings/limit', payload);
    return data;
  },
  async addZone(payload) {
    if (USE_MOCK) return mockAddZone({ ...payload, relay_pin: payload.relay_pin ?? payload.gpio });
    const { data } = await http.post('/api/zones', payload);
    return data;
  },
  async importCsv(file) {
    if (USE_MOCK) {
      const text = await file.text();
      const rows = Math.max(1, text.trim().split('\n').length - 1);
      return mockImportCsv(file.name, rows);
    }
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await http.post('/api/import-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async getForecast() {
    if (USE_MOCK) return { forecast: MOCK_FORECAST, ...MOCK_MODEL_METRICS };
    const { data } = await http.get('/api/forecast');
    return data;
  },
  async triggerNightAnomalyTest() {
    if (USE_MOCK) return mockTriggerNightAnomaly();
    const { data } = await http.post('/api/anomaly/test');
    return data;
  },
  getAuditExportUrl() {
    return `${BASE_URL}/api/audit-logs/export`;
  },
};