import React from 'react';
import { UserRole } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  role: UserRole;
  onToggleRole: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, role, onToggleRole }) => {
  return (
    <div className="min-h-screen flex flex-col items-center bg-[#f8fafc]">
      {/* Premium Header */}
      <header className="fixed top-0 left-0 right-0 h-24 px-6 md:px-12 flex items-center justify-between z-50 glass-effect border-b border-slate-200/50">
        <div className="flex items-center gap-3 group cursor-pointer" onClick={() => window.location.href = '/'}>
          <div className="w-10 h-10 premium-gradient rounded-xl flex items-center justify-center shadow-lg shadow-blue-200 group-hover:scale-110 transition-transform duration-300">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011-1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-slate-900">RentPath</span>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <div className="flex bg-slate-100/50 p-1 rounded-xl sm:rounded-2xl border border-slate-200/60 shadow-inner">
            <button 
              onClick={() => role !== UserRole.TENANT && onToggleRole()}
              className={`px-3 sm:px-6 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest rounded-lg sm:rounded-xl transition-all duration-300 ${
                role === UserRole.TENANT ? 'bg-white text-blue-600 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tenant
            </button>
            <button 
              onClick={() => role !== UserRole.LANDLORD && onToggleRole()}
              className={`px-3 sm:px-6 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest rounded-lg sm:rounded-xl transition-all duration-300 ${
                role === UserRole.LANDLORD ? 'bg-white text-blue-600 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Landlord
            </button>
          </div>
          
          <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white border-2 border-slate-50 shadow-md overflow-hidden p-0.5 hover:ring-4 hover:ring-blue-50 transition-all duration-300">
              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${role}`} alt="User" className="w-full h-full rounded-lg sm:rounded-xl bg-slate-100" />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mt-28 mb-16 px-4 sm:px-6 flex flex-col items-center">
        {children}
      </main>

      {/* Luxury Trust Footer */}
      <footer className="mt-12 py-12 text-center w-full max-w-7xl px-6 border-t border-slate-200/60 mx-auto">
        <div className="flex justify-center gap-8 mb-6 opacity-70 grayscale hover:grayscale-0 transition-all duration-500">
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" /><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" /></svg>
            SOC2 Type II
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 4.946-2.597 9.181-6.5 11.5a11.954 11.954 0 01-11.5-11.5c0-.68.056-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
            PCI Level 1
          </div>
        </div>
        <p className="text-slate-400 text-xs font-medium">© 2024 RentPath Solutions Inc. The Standard for Modern Real Estate.</p>
      </footer>
    </div>
  );
};