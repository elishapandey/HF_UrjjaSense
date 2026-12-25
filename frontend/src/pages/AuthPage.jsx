import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Phone, Lock, Eye, EyeOff, Sun, Moon, ShieldCheck, User } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import UrjaSenseLogo from '../components/UrjaSenseLogo';

// 2 Static UrjaSense Accounts (login with EITHER email OR phone number)
export const STATIC_USERS = [
  {
    id: 1,
    role: 'USER',
    roleLabel: 'User',
    name: 'Monitored Site User',
    email: 'user@urjasense.com',
    phone: '9800000001',
    password: 'user123',
  },
  {
    id: 2,
    role: 'ADMIN',
    roleLabel: 'Admin',
    name: 'UrjaSense Admin',
    email: 'admin@urjasense.com',
    phone: '9800000002',
    password: 'admin123',
  },
];

const EMAIL_REGEX = /^[A-Za-z][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z]{2,})+$/;
const PHONE_10_REGEX = /^\d{10}$/;

function isValidEmail(email) {
  if (!EMAIL_REGEX.test(email)) return false;
  const [localPart] = email.split('@');
  if (localPart.includes('..') || localPart.endsWith('.')) return false;
  return true;
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('977')) {
    return digits.slice(3);
  }
  return digits;
}

export default function AuthPage({ onAuthSuccess }) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const pageBg =
    theme === 'dark'
      ? 'radial-gradient(circle at top, #171438 0%, #090915 65%)'
      : 'linear-gradient(135deg, #f3f0ff 0%, #f9f8ff 50%, #eef2ff 100%)';

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');

    const rawId = identifier.trim();
    if (!rawId || !password) {
      setError('Please enter your email or phone number and password.');
      return;
    }

    const isEmail = rawId.includes('@');
    const cleanEmail = rawId.toLowerCase();
    const cleanPhone = normalizePhone(rawId);

    if (isEmail && !isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address (e.g., admin@urjasense.com).');
      return;
    }
    if (!isEmail && !PHONE_10_REGEX.test(cleanPhone)) {
      setError('Please enter a valid email address or 10-digit phone number.');
      return;
    }

    const matchedUser = STATIC_USERS.find((u) =>
      isEmail ? u.email === cleanEmail : u.phone === cleanPhone
    );

    if (!matchedUser) {
      setError('Invalid email or phone number.');
      return;
    }

    if (matchedUser.password !== password) {
      setError('Incorrect password. Please try again.');
      return;
    }

    const session = {
      id: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email,
      phone: matchedUser.phone,
      role: matchedUser.role,
      roleLabel: matchedUser.roleLabel,
    };

    localStorage.setItem('urjasense_user', JSON.stringify(session));
    if (onAuthSuccess) onAuthSuccess(session);
    navigate('/dashboard', { replace: true });
  };

  const quickFill = (u) => {
    setError('');
    setIdentifier(u.email);
    setPassword(u.password);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative"
      style={{ background: pageBg, color: 'var(--text-primary)' }}
    >
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border shadow-sm cursor-pointer hover:opacity-85"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
        aria-label="Toggle Light or Dark theme"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>Light</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-violet-600" />
            <span>Dark</span>
          </>
        )}
      </button>

      <div
        className="w-full max-w-[400px] rounded-2xl border p-8 sm:p-9 shadow-lg shadow-violet-950/5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-3">
            <UrjaSenseLogo size={50} showText={false} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            <span style={{ color: 'var(--text-primary)' }}>Urja</span>
            <span className="text-amber-500 dark:text-amber-400">Sense</span>
          </h1>
          <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
            Sign in with your email or phone number
          </p>
        </div>

        <form onSubmit={handleLogin} noValidate className="mt-7 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Email Address or Phone Number
            </label>
            <div className="relative">
              {identifier.includes('@') || !identifier ? (
                <Mail
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
              ) : (
                <Phone
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
              )}
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@urjasense.com or 9800000002"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-violet-500/40"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Password</label>
            <div className="relative">
              <Lock
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-violet-500/40"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg text-sm font-semibold text-white cursor-pointer hover:opacity-90 mt-2 shadow-sm transition"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Sign In
          </button>
        </form>

        {/* Quick Fill: User vs Admin */}
        <div className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-[11px] font-medium text-center mb-2.5" style={{ color: 'var(--text-muted)' }}>
            Quick Fill Accounts
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {STATIC_USERS.map((u) => {
              const Icon = u.role === 'ADMIN' ? ShieldCheck : User;
              return (
                <button
                  key={u.role}
                  type="button"
                  onClick={() => quickFill(u)}
                  className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-lg border text-xs font-medium cursor-pointer hover:opacity-85 transition"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Icon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span>{u.roleLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}