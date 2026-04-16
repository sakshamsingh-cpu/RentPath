import React from 'react';
import { LandlordDashboard } from '../../components/LandlordDashboard';
import { logout } from '../../src/utils/auth';

interface LandlordDashboardPageProps {
  landlord: any;
  onLogout: () => void;
}

export const LandlordDashboardPage: React.FC<LandlordDashboardPageProps> = ({ landlord, onLogout }) => {
  const handleLogout = () => {
    logout();
    window.history.replaceState({}, '', '/landlord-login');
    onLogout();
  };

  return (
    <div className="w-full space-y-6">
      <div className="w-full bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Logged in as</p>
          <p className="text-lg font-black text-slate-900">{landlord.name}</p>
          <p className="text-sm text-slate-500">{landlord.email}</p>
        </div>
        <button onClick={handleLogout} className="h-10 px-4 rounded-xl bg-slate-900 text-white font-bold text-xs uppercase tracking-widest">
          Logout
        </button>
      </div>
      <LandlordDashboard />
    </div>
  );
};
