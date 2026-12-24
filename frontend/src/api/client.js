import axios from 'axios';
import {
  getMockDashboard,
  mockAddZone,
  mockImportCsv,
  mockToggleZone,
  mockTriggerNightAnomaly,
  mockUpdateSettings,
  MOCK_FORECAST_24H,
  MOCK_ML_INFO,
} from './mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const http = axios.create({ baseURL: BASE_URL, timeout: 4000 });

export const api = {
  async getDashboard() {
    if (USE_MOCK) return getMockDashboard();
    const { data } = await http.get('/api/dashboard');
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
    if (USE_MOCK) return mockAddZone(payload);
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
    if (USE_MOCK) return { forecast_24h: MOCK_FORECAST_24H, ml_info: MOCK_ML_INFO };
    const { data } = await http.get('/api/forecast');
    return data;
  },
  async triggerNightAnomalyTest() {
    if (USE_MOCK) return mockTriggerNightAnomaly();
    const { data } = await http.post('/api/anomaly/test');
    return data;
  },
};''