import React, { useState } from 'react';
import { login } from '../../src/utils/auth';
import { AUTH_API_BASE_URL, USE_MOCK_AUTH } from '../../src/config/auth';

interface LandlordLoginPageProps {
  onSuccess: (user: any) => void;
  onSwitchToRegister: () => void;
}

export const LandlordLoginPage: React.FC<LandlordLoginPageProps> = ({ onSuccess, onSwitchToRegister }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      if (!result.success) {
        setError(result.message || 'Login failed.');
        return;
      }
      window.history.replaceState({}, '', '/landlord-dashboard');
      onSuccess(result.user);
    } catch {
      setError('Server not available. Try again later');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage(null);

    if (!resetEmail.trim()) {
      setResetMessage('Please enter your email.');
      return;
    }

    if (USE_MOCK_AUTH) {
      setResetMessage('Password reset is not available in mock mode. Use landlord@test.com / 123456.');
      return;
    }

    setResetLoading(true);
    try {
      const response = await fetch(`${AUTH_API_BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail.trim().toLowerCase() })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setResetMessage(data.message || 'Unable to process request right now.');
        return;
      }

      setResetMessage('If your account exists, a reset link has been sent to your email.');
    } catch {
      setResetMessage('Server not available. Try again later');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-xl">
      <h2 className="text-2xl font-black text-slate-900">Landlord Login</h2>
      <p className="text-sm text-slate-500 mt-1">Login to access your landlord dashboard.</p>
      {USE_MOCK_AUTH && (
        <div className="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs font-bold text-blue-700">
          Mock Mode: use <span className="font-black">landlord@test.com</span> / <span className="font-black">123456</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-blue-500"
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-blue-500"
          required
        />
        {error && <p className="text-sm font-bold text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-60"
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowReset((prev) => !prev)}
          className="text-xs font-bold text-slate-500 hover:text-blue-600 hover:underline"
        >
          Forgot password?
        </button>
      </div>

      {showReset && (
        <form onSubmit={handleForgotPassword} className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Reset Password</p>
          <input
            type="email"
            placeholder="Enter your landlord email"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white outline-none focus:border-blue-500"
            required
          />
          <button
            type="submit"
            disabled={resetLoading}
            className="w-full h-10 rounded-lg bg-slate-900 text-white text-xs font-bold uppercase tracking-wider disabled:opacity-60"
          >
            {resetLoading ? 'Sending...' : 'Send Reset Link'}
          </button>
          {resetMessage && <p className="text-xs font-semibold text-slate-600">{resetMessage}</p>}
        </form>
      )}

      <button onClick={onSwitchToRegister} className="mt-4 text-sm font-bold text-blue-600 hover:underline">
        New landlord? Register here
      </button>
    </div>
  );
};
