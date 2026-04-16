import React from 'react';
import { PropertyDetails, Unit } from '../types';
import { openPrintReceipt } from './ApplicationPrintReceipt';

interface SubmissionSuccessProps {
  property: PropertyDetails | null;
  selectedUnits?: Unit[];
  formData?: any;
  referenceId?: string;
  onReturnHome: () => void;
}

export const SubmissionSuccess: React.FC<SubmissionSuccessProps> = ({ property, selectedUnits = [], formData, referenceId, onReturnHome }) => {
  const [copied, setCopied] = React.useState(false);
  const applicationId = React.useMemo(() => {
    if (referenceId) return referenceId;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `APP-${result}`;
  }, [referenceId]);

  const submittedAt = React.useMemo(() => new Date().toLocaleString(), []);

  const handleCopyReference = async () => {
    try {
      await navigator.clipboard.writeText(applicationId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openPrintReceipt({
      formData,
      applicationId,
      submittedAt,
      propertyAddress: property?.address || 'N/A',
      propertyRent: property?.monthlyRent || 'N/A',
      unitNumbers: selectedUnits.map(u => u.unit_number),
    });
  };

  return (
    <div className="w-full max-w-3xl animate-in fade-in zoom-in-95 duration-700">
      <div className="bg-white rounded-[2.5rem] shadow-2xl border border-slate-100 overflow-hidden">
        <div className="bg-blue-50 py-12 flex flex-col items-center border-b border-blue-100">
          <div className="w-20 h-20 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-200 animate-in bounce-in duration-500">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900 mt-6 mb-2">Application Submitted</h2>
          <div className="bg-white/50 backdrop-blur px-3 py-1 rounded-full border border-emerald-200 text-[10px] font-bold text-emerald-700 uppercase tracking-widest">
            Reference: {applicationId}
          </div>
        </div>

        <div className="p-8 sm:p-10">
          <div className="text-center mb-8">
            <p className="text-slate-500 leading-relaxed">
              Your application for <span className="text-slate-900 font-semibold">{property?.address || 'the property'}</span>
              {selectedUnits.length > 0 && (
                <span className="text-blue-600 font-bold"> (Unit{selectedUnits.length > 1 ? 's' : ''}: {selectedUnits.map(u => u.unit_number).join(', ')})</span>
              )}
              {' '}has been successfully transmitted and encrypted.
            </p>
          </div>

          <div className="bg-slate-50 rounded-3xl p-6 mb-8 border border-slate-100">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 px-1">What Happens Next?</h3>
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-blue-600 shrink-0 shadow-sm">1</div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Background Verification</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">Our automated system will initiate a secure background and credit check over the next 24 hours.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-blue-600 shrink-0 shadow-sm">2</div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Landlord Review</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">The property manager will review your employment history and documents once verification is complete.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-blue-600 shrink-0 shadow-sm">3</div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Final Decision</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">You will receive an email notification with the final decision within 3-5 business days.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
              <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Tracking Reference ID</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-base sm:text-lg font-black text-slate-900 tracking-widest">{applicationId}</p>
                <button
                  type="button"
                  onClick={handleCopyReference}
                  className="h-9 px-3 rounded-xl bg-white border border-blue-200 text-[10px] font-black uppercase tracking-widest text-blue-700 hover:bg-blue-100 transition-all"
                >
                  {copied ? 'Copied' : 'Copy ID'}
                </button>
              </div>
              <p className="mt-2 text-[11px] font-medium text-blue-700">Use this ID in "Track Your Application" on the home page.</p>
            </div>
            <button onClick={onReturnHome} type="button" className="w-full h-16 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl transition-all shadow-lg shadow-slate-200 active:scale-[0.99]">
              Return to Homepage
            </button>
            <button type="button" onClick={handlePrint} className="w-full h-14 bg-white border border-slate-200 text-slate-600 font-bold rounded-2xl hover:bg-slate-50 transition-all flex items-center justify-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Download Submitted Application (PDF)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
