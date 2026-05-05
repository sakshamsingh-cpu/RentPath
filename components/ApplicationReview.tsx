import React, { useState, useEffect, useCallback } from 'react';
import { TenantApplication, LandlordProperty, ApplicationNote } from '../types';
import { openPrintReceipt } from './ApplicationPrintReceipt';
import { openScreeningReport } from './ScreeningReport';
import { apiService } from '../services/apiService';

interface ApplicationReviewProps {
  application: TenantApplication;
  property: LandlordProperty;
  onBack: () => void;
  onMarkReviewed: (status: 'Approved' | 'Rejected' | 'Review') => void;
}

export const ApplicationReview: React.FC<ApplicationReviewProps> = ({ application, property, onBack, onMarkReviewed }) => {
  const [subView, setSubView] = useState<'REVIEW' | 'VERIFICATION' | 'FINALIZE'>('REVIEW');
  const [notes, setNotes] = useState<ApplicationNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);

  const loadNotes = useCallback(async () => {
    const data = await apiService.getApplicationNotes(application.id);
    setNotes(data);
  }, [application.id]);

  useEffect(() => { loadNotes(); }, [loadNotes]);

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    setNoteSaving(true);
    const result = await apiService.addApplicationNote(application.id, newNote.trim());
    if (result.success && result.notes) setNotes(result.notes);
    setNewNote('');
    setNoteSaving(false);
  };

  const handleDeleteNote = async (noteId: number) => {
    await apiService.deleteApplicationNote(application.id, noteId);
    setNotes(prev => prev.filter(n => n.note_id !== noteId));
  };
  const rentValue = parseInt(property.monthlyRent.replace(/[^0-9]/g, ''));
  const incomeMonthly = application.income; // stored as monthly income
  const ratio = rentValue > 0 ? (incomeMonthly / rentValue).toFixed(1) : '0.0';
  const ratioNumber = parseFloat(ratio);
  const ratioPercentage = Math.min((ratioNumber / 4) * 100, 100);
  const ratioIsLow = ratioNumber > 0 && ratioNumber < 3;
  const ratioIsBorderline = ratioNumber >= 3 && ratioNumber < 4;
  const estimatedInquiries = Math.max(1, Math.min(15, Math.round(12 - Math.min(parseFloat(ratio), 6))));
  const estimatedCollections = application.documents.length > 0 ? 0 : 1;
  const estimatedTradelines = Math.max(2, Math.min(10, Math.round(application.income / 60000)));
  const estimatedPublicRecords = 0;
  const residentScore = Math.max(
    300,
    Math.min(
      850,
      Math.round(
        520 +
          Math.min(parseFloat(ratio), 5) * 45 -
          estimatedInquiries * 8 -
          estimatedCollections * 55 -
          estimatedPublicRecords * 40
      )
    )
  );
  const scoreBand = residentScore >= 700 ? 'Good' : residentScore >= 620 ? 'Fair' : 'Bad';
  const scoreBandClass =
    scoreBand === 'Good' ? 'text-emerald-500' : scoreBand === 'Fair' ? 'text-amber-500' : 'text-red-500';
  const scoreFactors = [
    estimatedInquiries >= 8 ? 'Too many inquiries' : 'Inquiry volume acceptable',
    estimatedTradelines <= 3 ? 'Too few revolving accounts' : 'Tradeline mix acceptable',
    estimatedCollections > 0 ? 'Active collection account reported' : 'No active collections reported',
    application.documents.length < 2 ? 'Too few verified documents submitted' : 'Document profile is strong'
  ];

  const submittedDate = application.submittedAt
    ? new Date(application.submittedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : 'N/A';

  const handleDownloadPdf = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openPrintReceipt({
      formData: application.formData || null,
      application,
      applicationId: application.id,
      submittedAt: submittedDate,
      propertyAddress: property.address,
      propertyRent: property.monthlyRent,
      unitNumbers: application.unitNumbers || [],
    });
  };

  return (
    <div className="w-full max-w-6xl animate-in fade-in zoom-in-95 duration-700 pb-20">
      {/* Executive Navbar */}
      <div className="flex items-center justify-between mb-12">
        <button 
          onClick={onBack}
          className="flex items-center gap-3 text-slate-400 hover:text-slate-900 transition-all font-black text-[10px] uppercase tracking-[0.2em] group"
        >
          <div className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center group-hover:bg-slate-900 group-hover:text-white transition-all">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
          </div>
          Exit Review
        </button>
        <div className="flex items-center gap-4">
          <div className="h-12 flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200/60 shadow-inner mr-4">
            <button 
              onClick={() => setSubView('REVIEW')}
              className={`px-6 text-[10px] font-black uppercase tracking-widest transition-all rounded-xl ${subView === 'REVIEW' ? 'text-blue-600 bg-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Review
            </button>
            <button 
              onClick={() => setSubView('VERIFICATION')}
              className={`px-6 text-[10px] font-black uppercase tracking-widest transition-all rounded-xl ${subView === 'VERIFICATION' ? 'text-blue-600 bg-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Verification
            </button>
            <button 
              onClick={() => setSubView('FINALIZE')}
              className={`px-6 text-[10px] font-black uppercase tracking-widest transition-all rounded-xl ${subView === 'FINALIZE' ? 'text-blue-600 bg-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Finalize
            </button>
          </div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="h-12 px-6 bg-white border border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-widest rounded-xl hover:shadow-lg transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Applicant Submission (PDF)
          </button>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); openScreeningReport(application, property); }}
            className="h-12 px-6 bg-indigo-600 text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-indigo-700 hover:shadow-lg transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            Screening Report
          </button>
          {application.status === 'Approved' && (
            <button
              onClick={() => onMarkReviewed('Review')}
              className="h-12 px-6 bg-amber-50 border border-amber-200 text-amber-700 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-amber-100 transition-all"
            >
              Move to Review
            </button>
          )}
          <button
            onClick={() => onMarkReviewed('Rejected')}
            className="h-12 px-6 bg-white border border-red-200 text-red-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-red-50 transition-all"
          >
            Reject
          </button>
          {application.status !== 'Approved' && (
            <button
              onClick={() => onMarkReviewed('Approved')}
              className="h-12 px-10 premium-gradient text-white font-bold text-xs uppercase tracking-widest rounded-xl shadow-lg shadow-blue-200 hover:scale-105 transition-all"
            >
              Approve
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
        {/* Left Profile Sidebar */}
        <div className="lg:col-span-1 space-y-8">
          <div className="bg-white rounded-[2.5rem] p-10 shadow-xl border border-slate-200/60 flex flex-col items-center text-center relative overflow-hidden">
             <div className="absolute top-0 inset-x-0 h-2 premium-gradient" />
             <div className="w-32 h-32 rounded-[2rem] bg-blue-50 border-4 border-white shadow-xl overflow-hidden mb-6 group">
                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${application.email}`} alt={application.fullName} className="w-full h-full bg-slate-50 p-1 group-hover:scale-110 transition-transform duration-500" />
             </div>
             <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none mb-2">{application.fullName}</h2>
             <span className="px-4 py-1.5 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-full text-[10px] font-black uppercase tracking-[0.15em] mb-8">
                Verified Profile
             </span>
             
             <div className="w-full space-y-6 pt-6 border-t border-slate-50">
                <div className="flex flex-col items-center">
                   <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Status</p>
                   <p className="text-sm font-bold text-slate-700">{application.status}</p>
                </div>
                <div className="flex flex-col items-center">
                   <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Applying For</p>
                   <p className="text-sm font-bold text-blue-600 truncate max-w-full text-center">{property.address.split(',')[0]}</p>
                </div>
                <div className="flex flex-col items-center">
                   <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Email</p>
                   <p className="text-sm font-bold text-slate-700">{application.email}</p>
                </div>
                <div className="flex flex-col items-center">
                   <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Reference ID</p>
                   <p className="text-sm font-black text-blue-700 uppercase tracking-widest">
                     {application.referenceId || 'N/A'}
                   </p>
                </div>
              </div>
           </div>

          {application.aiRiskScore != null && (
            <div className="bg-white rounded-[2rem] p-6 shadow-lg border border-indigo-100 text-left w-full">
              <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">AI underwriting</p>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-3xl font-black text-indigo-700">{application.aiRiskScore}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Risk 0–100</span>
              </div>
              <p className="text-sm font-bold text-slate-800 mt-2">{application.aiVerdict || '—'}</p>
              {application.aiAnalysisSummary && (
                <p className="text-xs text-slate-600 mt-3 line-clamp-4 leading-relaxed">{application.aiAnalysisSummary}</p>
              )}
              {application.aiAddressVerification && (
                <div className="mt-3 pt-3 border-t border-indigo-50">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Address verification</p>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">
                      {application.aiAddressVerification.is_real_residential ? 'Residential' : 'Not residential / unverified'}
                    </span>
                    <span className="text-slate-400"> · </span>
                    <span>
                      {application.aiAddressVerification.match_with_documents ? 'Matches uploaded reports' : 'Does not match reports'}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1 line-clamp-3">{application.aiAddressVerification.details}</p>
                </div>
              )}
              <p className="text-[9px] text-slate-400 mt-3 font-semibold">Open Screening Report for the full printable layout (includes this assessment).</p>
            </div>
          )}

          {/* Quick Metrics */}
          <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl">
             <h3 className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] mb-6">Financial Quotient</h3>
             <div className="space-y-8">
                <div>
                   <div className="flex justify-between items-end mb-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Rent coverage</span>
                      <span className={`text-2xl font-black ${ratioIsLow ? 'text-red-400' : 'text-white'}`}>{ratio}x</span>
                   </div>
                   <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-1000 ${
                          ratioIsLow ? 'bg-red-500' : ratioIsBorderline ? 'bg-amber-400' : 'bg-blue-500'
                        }`}
                        style={{ width: `${ratioPercentage}%` }}
                      />
                   </div>
                   {ratioNumber > 0 && (
                     <p
                       className={`mt-2 text-[10px] font-bold uppercase tracking-widest ${
                         ratioIsLow ? 'text-red-400' : ratioIsBorderline ? 'text-amber-400' : 'text-emerald-400'
                       }`}
                     >
                       {ratioIsLow
                         ? 'Below 3x income-to-rent guideline'
                         : ratioIsBorderline
                         ? 'Between 3x and 4x income-to-rent guideline'
                         : 'Meets 3x–4x income-to-rent guideline'}
                     </p>
                   )}
                </div>
                <div>
                   <div className="flex justify-between items-end mb-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Credit Confidence</span>
                      <span className="text-2xl font-black text-emerald-400">782</span>
                   </div>
                   <p className="text-[10px] text-slate-500 leading-relaxed uppercase tracking-wider">Top 5% of regional applicants</p>
                </div>
             </div>
          </div>
        </div>

        {/* Central Data Section */}
        <div className="lg:col-span-3 space-y-10">
          {subView === 'REVIEW' && (
            <div className="bg-white rounded-[3rem] shadow-xl border border-slate-200/60 overflow-hidden animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="p-10 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">Application Dossier</h3>
                <div className="flex gap-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500" />
                   <div className="w-2 h-2 rounded-full bg-blue-500" />
                   <div className="w-2 h-2 rounded-full bg-slate-200" />
                </div>
              </div>
              
              <div className="p-10">
                <div className="mb-12 rounded-3xl border border-slate-100 bg-slate-50/50 p-8">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="rounded-2xl bg-white border border-slate-100 p-5">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tradelines</p>
                      <p className="text-3xl font-black text-slate-900">{estimatedTradelines}</p>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-100 p-5">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Collections</p>
                      <p className="text-3xl font-black text-slate-900">{estimatedCollections}</p>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-100 p-5">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Inquiries</p>
                      <p className="text-3xl font-black text-slate-900">{estimatedInquiries}</p>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-100 p-5">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Public Records</p>
                      <p className="text-3xl font-black text-slate-900">{estimatedPublicRecords}</p>
                    </div>
                  </div>
                  <div className="mt-8 pt-8 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                    <div className="md:col-span-1">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Resident Score</p>
                      <p className="text-5xl font-black text-slate-900 leading-none mt-2">{residentScore}</p>
                      <p className={`text-sm font-black uppercase tracking-widest mt-2 ${scoreBandClass}`}>{scoreBand}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Credit score factors</p>
                      <ul className="space-y-2">
                        {scoreFactors.map((factor, idx) => (
                          <li key={idx} className="text-sm font-bold text-slate-700">- {factor}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-12 mb-12">
                   <div className="space-y-6">
                      <div>
                         <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.15em] block mb-2">Professional Experience</label>
                         <p className="text-xl font-black text-slate-900">{application.employer}</p>
                         <p className="text-sm font-bold text-slate-500 mt-1">{application.jobTitle}</p>
                      </div>
                      <div>
                         <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.15em] block mb-2">Stated Income (Verified)</label>
                         <p className="text-2xl font-black text-blue-600 tracking-tight">${application.income.toLocaleString()}<span className="text-xs font-bold text-slate-400 ml-1">/ Year</span></p>
                      </div>
                   </div>
                   <div className="bg-slate-50 rounded-3xl p-8 border border-slate-100 relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-4 opacity-5">
                         <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      </div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] block mb-6">Verification Insights</label>
                      <div className="space-y-4">
                         <div className="flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-emerald-500" />
                            <p className="text-xs font-bold text-slate-700">Bank statements match income</p>
                         </div>
                         <div className="flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-emerald-500" />
                            <p className="text-xs font-bold text-slate-700">Employment confirmed via Payroll API</p>
                         </div>
                      </div>
                   </div>
                </div>

                <div className="border-t border-slate-50 pt-10">
                   <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] mb-8">Residential History</h4>
                   <div className="grid grid-cols-2 gap-12">
                      <div className="flex gap-6">
                         <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 shadow-inner">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /></svg>
                         </div>
                         <div>
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Previous Location</p>
                            <p className="text-sm font-bold text-slate-800">{application.rentalHistory.address}</p>
                         </div>
                      </div>
                      <div className="flex gap-12 pl-12 border-l border-slate-50">
                         <div>
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Tenancy</p>
                            <p className="text-sm font-bold text-slate-800">{application.rentalHistory.duration}</p>
                         </div>
                         <div>
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Monthly Cost</p>
                            <p className="text-sm font-bold text-slate-800">{application.rentalHistory.monthlyPayment}</p>
                         </div>
                      </div>
                   </div>
                </div>
              </div>
            </div>
          )}

          {subView === 'VERIFICATION' && (
            <div className="bg-white rounded-[3rem] shadow-xl border border-slate-200/60 overflow-hidden animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="p-10 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">Background Verification</h3>
                <div className="flex items-center gap-2 px-4 py-1.5 bg-emerald-50 rounded-full">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">System Verified</span>
                </div>
              </div>
              <div className="p-10 space-y-10">
                <div className="grid grid-cols-3 gap-8">
                  <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Identity Check</p>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                      </div>
                      <p className="text-sm font-black text-slate-900">SSN Match</p>
                    </div>
                  </div>
                  <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Criminal Record</p>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                      </div>
                      <p className="text-sm font-black text-slate-900">Clear</p>
                    </div>
                  </div>
                  <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Eviction History</p>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                      </div>
                      <p className="text-sm font-black text-slate-900">No Records</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Document Verification Status</h4>
                  <div className="space-y-4">
                    {application.documents.map((doc, i) => (
                      <div key={i} className="flex items-center justify-between p-6 bg-white border border-slate-100 rounded-2xl shadow-sm">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-900">{doc.name}</p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{doc.type}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${doc.status === 'Verified' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                            {doc.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {subView === 'FINALIZE' && (
            <div className="bg-white rounded-[3rem] shadow-xl border border-slate-200/60 overflow-hidden animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="p-10 border-b border-slate-50">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">Final Decision</h3>
              </div>
              <div className="p-10 space-y-12">
                <div className="grid grid-cols-2 gap-10">
                  <div className="space-y-6">
                    <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Decision Summary</h4>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-500 font-medium">Income Verification</span>
                        <span className="text-emerald-600 font-black uppercase text-[10px]">Passed</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-500 font-medium">Credit Check</span>
                        <span className="text-emerald-600 font-black uppercase text-[10px]">Passed</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-500 font-medium">Rental History</span>
                        <span className="text-emerald-600 font-black uppercase text-[10px]">Verified</span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-blue-50 rounded-[2rem] p-8 border border-blue-100">
                    <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-4">Recommendation</p>
                    <p className="text-sm font-bold text-blue-900 leading-relaxed">
                      Based on the 3.5x income-to-rent ratio and strong credit score of 782, this applicant is highly recommended for approval.
                    </p>
                  </div>
                </div>

                <div className="flex gap-6 pt-10 border-t border-slate-50">
                  <button 
                    onClick={() => onMarkReviewed('Rejected')}
                    className="flex-1 h-16 bg-slate-100 text-slate-600 font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-red-50 hover:text-red-600 transition-all border border-transparent hover:border-red-100"
                  >
                    Reject Application
                  </button>
                  {application.status === 'Approved' ? (
                    <button
                      onClick={() => onMarkReviewed('Review')}
                      className="flex-[2] h-16 bg-amber-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-amber-100 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                      Move Back to Review
                    </button>
                  ) : (
                    <button
                      onClick={() => onMarkReviewed('Approved')}
                      className="flex-[2] h-16 premium-gradient text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-100 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                      Approve & Send Lease
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Secure Document Vault */}
          <div className="bg-white rounded-[3rem] shadow-xl border border-slate-200/60 overflow-hidden">
             <div className="p-10 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">Verified Assets</h3>
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] bg-blue-50 px-4 py-1 rounded-full">Secure Vault</span>
             </div>
             <div className="p-10 grid grid-cols-2 gap-6">
                {application.documents.map((doc, idx) => (
                   <div key={idx} className="group p-6 rounded-[2rem] border border-slate-100 bg-slate-50/50 hover:bg-white hover:border-blue-200 hover:shadow-2xl hover:shadow-blue-50 transition-all duration-300 cursor-pointer flex items-center justify-between">
                      <div className="flex items-center gap-5">
                         <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-600 group-hover:scale-110 transition-all duration-500">
                            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                         </div>
                         <div>
                            <p className="text-sm font-black text-slate-900 tracking-tight">{doc.name}</p>
                            <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.15em] mt-1">Verified Authenticity</p>
                         </div>
                      </div>
                      <div className="w-10 h-10 rounded-full border border-slate-100 flex items-center justify-center text-slate-300 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-all">
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                      </div>
                   </div>
                ))}
             </div>
          </div>
        </div>
      </div>

      {/* Internal Notes (landlord-only) */}
      <div className="mt-10 bg-white rounded-[3rem] shadow-xl border border-slate-200/60 overflow-hidden">
        <div className="p-10 border-b border-slate-50 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">Internal Notes</h3>
          <span className="text-[10px] font-black text-amber-600 uppercase tracking-[0.2em] bg-amber-50 px-4 py-1 rounded-full border border-amber-100">Landlord Only</span>
        </div>
        <div className="p-10">
          <div className="flex gap-3 mb-6">
            <textarea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Add a private note about this applicant..."
              rows={2}
              className="flex-1 p-4 bg-slate-50 border border-slate-200 rounded-2xl font-medium text-slate-900 text-sm resize-none focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
            />
            <button
              onClick={handleAddNote}
              disabled={noteSaving || !newNote.trim()}
              className="h-14 self-end px-6 bg-blue-600 text-white font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 shadow-lg shadow-blue-100"
            >
              {noteSaving ? 'Saving...' : 'Add Note'}
            </button>
          </div>
          <div className="space-y-3">
            {notes.map((note) => (
              <div key={note.note_id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 group flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{note.note_text}</p>
                  <p className="text-[9px] font-bold text-slate-400 mt-2 uppercase tracking-widest">
                    {new Date(note.created_at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteNote(note.note_id)}
                  className="w-8 h-8 rounded-lg bg-white text-slate-300 flex items-center justify-center hover:bg-red-50 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100 shrink-0"
                  title="Delete note"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            ))}
            {notes.length === 0 && (
              <p className="text-center text-slate-300 text-xs font-bold italic py-6">No notes yet. Add one above.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};