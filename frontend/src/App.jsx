import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import DashboardLayout from './layouts/DashboardLayout';
import OverviewPage from './pages/OverviewPage';
import ZonesPage from './pages/ZonesPage';
import MlPage from './pages/MlPage';

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('urjasense_user') || 'null');
    } catch {
      return null;
    }
  });

  const handleLogout = () => {
    localStorage.removeItem('urjasense_user');
    setUser(null);
  };

  return (
    <BrowserRouter>
      <Routes>
        {/* Home / Sign In & Create Account Card */}
        <Route
          path="/"
          element={
            user ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <AuthPage initialMode="login" onAuthSuccess={setUser} />
            )
          }
        />
        <Route
          path="/login"
          element={<AuthPage initialMode="login" onAuthSuccess={setUser} />}
        />
        <Route
          path="/signup"
          element={<AuthPage initialMode="signup" onAuthSuccess={setUser} />}
        />

        {/* Protected Post-Login Dashboard */}
        <Route
          element={
            user ? (
              <DashboardLayout user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        >
          <Route path="/dashboard" element={<OverviewPage />} />
          <Route path="/zones" element={<ZonesPage />} />
          <Route path="/ml" element={<MlPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}