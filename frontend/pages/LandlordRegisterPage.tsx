import React, { useState } from 'react';
import { register } from '../../src/utils/auth';
import { USE_MOCK_AUTH } from '../../src/config/auth';

interface LandlordRegisterPageProps {
  onSuccess: (user: any) => void;
  onSwitchToLogin: () => void;
}

export const LandlordRegisterPage: React.FC<LandlordRegisterPageProps> = ({ onSuccess, onSwitchToLogin }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await register(name.trim(), email.trim(), password);
      if (!result.success) {
        setError(result.message || 'Registration failed.');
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

  return (
    <div className="w-full max-w-md mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-xl">
      <h2 className="text-2xl font-black text-slate-900">Landlord Register</h2>
      <p className="text-sm text-slate-500 mt-1">Create your landlord account.</p>
      {USE_MOCK_AUTH && (
        <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-100 text-xs font-bold text-amber-700">
          Register is disabled in mock mode. Use the mock login credentials on the login page.
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <input
          type="text"
          placeholder="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-blue-500"
          required
        />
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
          minLength={6}
        />
        {error && <p className="text-sm font-bold text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-60"
        >
          {loading ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <button onClick={onSwitchToLogin} className="mt-4 text-sm font-bold text-blue-600 hover:underline">
        Already have an account? Login
      </button>
    </div>
  );
};
