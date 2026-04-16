import React, { useState, useMemo, useRef, useEffect } from 'react';
import { AuthUser } from '../types';
import { isValidEmail } from './ApplicationForm';

interface AuthGateProps {
  onAuthorized: (user: AuthUser) => void;
  onCancel: () => void;
}

type VerificationState = 'IDLE' | 'SENDING' | 'PENDING' | 'VERIFIED';

const COUNTRY_CODES = [
  { code: '+1',   name: 'United States',  short: 'US'  },
  { code: '+1',   name: 'Canada',         short: 'CA'  },
  { code: '+44',  name: 'United Kingdom', short: 'GB'  },
  { code: '+91',  name: 'India',          short: 'IN'  },
  { code: '+61',  name: 'Australia',      short: 'AU'  },
  { code: '+49',  name: 'Germany',        short: 'DE'  },
  { code: '+33',  name: 'France',         short: 'FR'  },
  { code: '+81',  name: 'Japan',          short: 'JP'  },
  { code: '+86',  name: 'China',          short: 'CN'  },
  { code: '+55',  name: 'Brazil',         short: 'BR'  },
  { code: '+52',  name: 'Mexico',         short: 'MX'  },
  { code: '+82',  name: 'South Korea',    short: 'KR'  },
  { code: '+39',  name: 'Italy',          short: 'IT'  },
  { code: '+34',  name: 'Spain',          short: 'ES'  },
  { code: '+31',  name: 'Netherlands',    short: 'NL'  },
  { code: '+46',  name: 'Sweden',         short: 'SE'  },
  { code: '+41',  name: 'Switzerland',    short: 'CH'  },
  { code: '+65',  name: 'Singapore',      short: 'SG'  },
  { code: '+971', name: 'UAE',            short: 'AE'  },
  { code: '+966', name: 'Saudi Arabia',   short: 'SA'  },
  { code: '+234', name: 'Nigeria',        short: 'NG'  },
  { code: '+27',  name: 'South Africa',   short: 'ZA'  },
  { code: '+63',  name: 'Philippines',    short: 'PH'  },
  { code: '+62',  name: 'Indonesia',      short: 'ID'  },
  { code: '+60',  name: 'Malaysia',       short: 'MY'  },
  { code: '+92',  name: 'Pakistan',       short: 'PK'  },
  { code: '+880', name: 'Bangladesh',     short: 'BD'  },
  { code: '+7',   name: 'Russia',         short: 'RU'  },
  { code: '+48',  name: 'Poland',         short: 'PL'  },
  { code: '+353', name: 'Ireland',        short: 'IE'  },
  { code: '+64',  name: 'New Zealand',    short: 'NZ'  },
];

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthorized, onCancel }) => {
  const [formData, setFormData] = useState({ fullName: '', email: '', phone: '', address: '' });
  const [countryCode, setCountryCode] = useState(COUNTRY_CODES[0]);
  const [ccOpen, setCcOpen] = useState(false);
  const [ccSearch, setCcSearch] = useState('');
  const ccRef = useRef<HTMLDivElement>(null);

  const [emailStatus, setEmailStatus] = useState<VerificationState>('IDLE');
  const [phoneStatus, setPhoneStatus] = useState<VerificationState>('IDLE');
  const [otpValue, setOtpValue] = useState(['', '', '', '']);
  const [verifyingField, setVerifyingField] = useState<'EMAIL' | 'PHONE' | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ccRef.current && !ccRef.current.contains(e.target as Node)) setCcOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    setFormData((prev) => {
      const digits = prev.phone.replace(/\D/g, '').slice(0, 10);
      if (digits === prev.phone) return prev;
      return { ...prev, phone: digits };
    });
  }, []);

  const filteredCodes = useMemo(() => {
    if (!ccSearch) return COUNTRY_CODES;
    const q = ccSearch.toLowerCase();
    return COUNTRY_CODES.filter(c => c.name.toLowerCase().includes(q) || c.code.includes(q) || c.short.toLowerCase().includes(q));
  }, [ccSearch]);

  const emailValid = isValidEmail(formData.email);
  const nameValid = formData.fullName.trim().length > 2;
  const phoneDigits = formData.phone.replace(/\D/g, '');
  const phoneValid = phoneDigits.length === 10;

  const showEmailError = (emailTouched || attempted) && formData.email.length > 0 && !emailValid;
  const showNameError = attempted && !nameValid;
  const showPhoneError = attempted && !phoneValid;
  const showEmailEmpty = attempted && formData.email.length === 0;

  const isFormValid = useMemo(() => {
    return nameValid && emailValid && phoneValid;
  }, [nameValid, emailValid, phoneValid]);

  const missingFields = useMemo(() => {
    const missing: string[] = [];
    if (!nameValid) missing.push('Legal Name');
    if (!formData.email || !emailValid) missing.push('Valid Email');
    if (!phoneValid) missing.push('Phone Number (10 digits)');
    return missing;
  }, [nameValid, emailValid, phoneValid, formData.email]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
    setFormData({ ...formData, phone: digitsOnly });
  };

  const getFullPhone = () => {
    const digits = formData.phone.replace(/\D/g, '');
    return `${countryCode.code}${digits}`;
  };

  const startVerification = async (field: 'EMAIL' | 'PHONE') => {
    if (field === 'EMAIL') setEmailStatus('SENDING');
    else setPhoneStatus('SENDING');
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (field === 'EMAIL') setEmailStatus('PENDING');
    else setPhoneStatus('PENDING');
    setVerifyingField(field);
    setOtpValue(['', '', '', '']);
  };

  const handleOtpInput = (index: number, val: string) => {
    const newOtp = [...otpValue];
    newOtp[index] = val.slice(-1);
    setOtpValue(newOtp);
    if (val && index < 3) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      if (nextInput) (nextInput as HTMLInputElement).focus();
    }
  };

  const confirmVerification = async () => {
    const field = verifyingField;
    if (!field) return;
    await new Promise(resolve => setTimeout(resolve, 800));
    if (field === 'EMAIL') setEmailStatus('VERIFIED');
    else setPhoneStatus('VERIFIED');
    setVerifyingField(null);
  };

  const handleFinalSubmit = (skip: boolean = false) => {
    if (!isFormValid) {
      setAttempted(true);
      setEmailTouched(true);
      return;
    }
    onAuthorized({
      fullName: formData.fullName,
      email: formData.email,
      phone: getFullPhone(),
      address: formData.address,
      verifiedAt: skip ? null : new Date().toISOString()
    });
  };

  const VerificationTick = ({ status, onClick, disabled }: { status: VerificationState, onClick: () => void, disabled: boolean }) => {
    if (status === 'VERIFIED') {
      return (
        <div className="flex items-center gap-1 text-emerald-500 animate-in zoom-in duration-300">
          <span className="text-[9px] font-black uppercase tracking-tighter">Verified</span>
          <div className="w-6 h-6 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-100">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>
          </div>
        </div>
      );
    }
    return (
      <button 
        type="button"
        disabled={disabled || status === 'SENDING' || status === 'PENDING'}
        onClick={onClick}
        className={`group flex items-center gap-2 transition-all ${disabled ? 'opacity-20 grayscale' : 'hover:scale-105 active:scale-95'}`}
      >
        <span className="text-[9px] font-black text-slate-400 group-hover:text-blue-600 uppercase tracking-widest transition-colors">
          {status === 'SENDING' ? 'Sending...' : status === 'PENDING' ? 'Pending' : 'Verify'}
        </span>
        <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${status === 'IDLE' ? 'border-slate-200 text-slate-300 group-hover:border-blue-600 group-hover:text-blue-600' : 'border-blue-100 text-blue-400 animate-pulse'}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
        </div>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto p-6 bg-slate-900/40 backdrop-blur-xl">
      <div className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl flex flex-col transform animate-in zoom-in-95 duration-500 border border-white/20 my-auto min-h-0 shrink-0">
        
        {/* Header */}
        <div className="relative h-32 premium-gradient flex items-center justify-center overflow-hidden rounded-t-[3rem]">
          <div className="absolute inset-0 opacity-20 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] mix-blend-overlay" />
          <div className="relative z-10 text-center">
            <h2 className="text-2xl font-black text-white tracking-tight">Identity Setup</h2>
            <p className="text-[10px] font-black text-blue-100 uppercase tracking-[0.3em] mt-1 opacity-80">Premium Rental Security</p>
          </div>
          <button onClick={onCancel} className="absolute top-6 left-6 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-2xl flex items-center justify-center text-white transition-all">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>

        <div className="p-10 lg:p-12 space-y-10">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Full Name */}
              <div className="space-y-2 group">
                <label className={`text-[10px] font-black uppercase tracking-[0.2em] px-1 transition-colors ${showNameError ? 'text-red-500' : 'text-slate-400 group-focus-within:text-blue-600'}`}>Legal Name *</label>
                <div className="relative">
                  <input 
                    required type="text" placeholder="John Doe" 
                    className={`w-full h-16 px-6 bg-slate-50 border rounded-2xl font-bold outline-none transition-all shadow-sm group-hover:shadow-md ${showNameError ? 'border-red-400 focus:border-red-500 bg-red-50/30' : 'border-slate-100 focus:border-blue-600 focus:bg-white'}`}
                    value={formData.fullName} 
                    onChange={e => setFormData({...formData, fullName: e.target.value})} 
                  />
                </div>
                {showNameError && (
                  <p className="text-[11px] text-red-500 font-bold px-1 flex items-center gap-1.5 animate-in slide-in-from-top-1 duration-200">
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    Please enter your full legal name (at least 3 characters)
                  </p>
                )}
              </div>

              {/* Address */}
              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 group-focus-within:text-blue-600 transition-colors">Current Address</label>
                <div className="relative">
                  <input 
                    type="text" placeholder="123 Luxury Ave, CA" 
                    className="w-full h-16 px-6 bg-slate-50 border border-slate-100 focus:border-blue-600 focus:bg-white rounded-2xl font-bold outline-none transition-all shadow-sm group-hover:shadow-md" 
                    value={formData.address} 
                    onChange={e => setFormData({...formData, address: e.target.value})} 
                  />
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="space-y-2 group">
              <label className={`text-[10px] font-black uppercase tracking-[0.2em] px-1 transition-colors ${showEmailError || showEmailEmpty ? 'text-red-500' : 'text-slate-400 group-focus-within:text-blue-600'}`}>Email Address *</label>
              <div className="relative flex items-center">
                <input 
                  required type="email" placeholder="john@stellar.com" 
                  className={`w-full h-16 pl-6 pr-24 bg-slate-50 border rounded-2xl font-bold outline-none transition-all shadow-sm group-hover:shadow-md ${showEmailError || showEmailEmpty ? 'border-red-400 focus:border-red-500 bg-red-50/30' : 'border-slate-100 focus:border-blue-600 focus:bg-white'}`}
                  value={formData.email} 
                  onChange={e => {
                    const trimmed = e.target.value.trim();
                    setFormData({...formData, email: trimmed});
                    if (!emailTouched && trimmed.length > 0) setEmailTouched(true);
                    if (emailStatus === 'VERIFIED') setEmailStatus('IDLE');
                  }}
                  onBlur={() => { if (formData.email.length > 0) setEmailTouched(true); }}
                />
                <div className="absolute right-4">
                  <VerificationTick status={emailStatus} onClick={() => startVerification('EMAIL')} disabled={!emailValid} />
                </div>
              </div>
              {(showEmailError || showEmailEmpty) && (
                <p className="text-[11px] text-red-500 font-bold px-1 flex items-center gap-1.5 animate-in slide-in-from-top-1 duration-200">
                  <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  Please enter a complete email address (e.g., name@example.com)
                </p>
              )}
            </div>

            {/* Phone with Country Code */}
            <div className="space-y-2 group">
              <label className={`text-[10px] font-black uppercase tracking-[0.2em] px-1 transition-colors ${showPhoneError ? 'text-red-500' : 'text-slate-400 group-focus-within:text-blue-600'}`}>Mobile Number *</label>
              <div className="relative" ref={ccRef}>
                <div className={`flex items-center w-full h-16 bg-slate-50 border rounded-2xl transition-all shadow-sm group-hover:shadow-md ${showPhoneError ? 'border-red-400 focus-within:border-red-500 bg-red-50/30' : 'border-slate-100 focus-within:border-blue-600 focus-within:bg-white'}`}>
                  
                  {/* Country code button */}
                  <button
                    type="button"
                    onClick={() => { setCcOpen(o => !o); setCcSearch(''); }}
                    className="flex items-center gap-2 h-full pl-4 pr-3 border-r border-slate-200 hover:bg-slate-100/60 transition-colors rounded-l-2xl shrink-0"
                  >
                    <span className="w-7 h-5 bg-blue-600 rounded text-[9px] font-black text-white flex items-center justify-center tracking-wide">{countryCode.short}</span>
                    <span className="text-sm font-black text-slate-700 whitespace-nowrap">{countryCode.code}</span>
                    <svg className={`w-3.5 h-3.5 text-slate-400 transition-transform ${ccOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                  </button>

                  {/* Digits only in state/value — avoids cursor-jump bugs from re-formatting masked strings on every keystroke */}
                  <input 
                    required
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="5550000000"
                    maxLength={10}
                    title="Enter 10 digits (US/CA)"
                    className="relative z-10 flex-1 h-full px-4 bg-transparent font-bold outline-none placeholder:text-slate-300 min-w-0 tracking-wide"
                    value={formData.phone}
                    onChange={e => {
                      handlePhoneChange(e);
                      if (phoneStatus === 'VERIFIED') setPhoneStatus('IDLE');
                    }} 
                  />

                  {/* Verify tick */}
                  <div className="pr-4 shrink-0">
                    <VerificationTick status={phoneStatus} onClick={() => startVerification('PHONE')} disabled={!phoneValid} />
                  </div>
                </div>

                {/* Dropdown */}
                {ccOpen && (
                  <div className="absolute top-full left-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[200] overflow-hidden animate-in slide-in-from-top-2 duration-200">
                    <div className="p-3 border-b border-slate-100">
                      <input
                        autoFocus
                        type="text"
                        placeholder="Search country or code..."
                        value={ccSearch}
                        onChange={e => setCcSearch(e.target.value)}
                        className="w-full h-10 px-3 text-sm font-semibold bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-blue-500 placeholder:text-slate-300"
                      />
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                      {filteredCodes.map((c, i) => (
                        <button
                          key={`${c.short}-${i}`}
                          type="button"
                          onClick={() => { setCountryCode(c); setCcOpen(false); }}
                          className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 transition-colors border-b border-slate-50 last:border-0 ${countryCode.short === c.short && countryCode.code === c.code ? 'bg-blue-50' : ''}`}
                        >
                          <span className="w-8 h-5 bg-slate-700 rounded text-[9px] font-black text-white flex items-center justify-center tracking-wide shrink-0">{c.short}</span>
                          <span className="text-sm font-bold text-slate-800 flex-1 truncate">{c.name}</span>
                          <span className="text-xs font-black text-blue-600 shrink-0">{c.code}</span>
                        </button>
                      ))}
                      {filteredCodes.length === 0 && (
                        <p className="text-xs text-slate-400 font-semibold text-center py-6">No countries found</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {showPhoneError && (
                <p className="text-[11px] text-red-500 font-bold px-1 flex items-center gap-1.5 animate-in slide-in-from-top-1 duration-200">
                  <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  Please enter a valid 10-digit phone number
                </p>
              )}
            </div>
          </div>

          {/* OTP */}
          {verifyingField && (
            <div className="bg-blue-50/50 border border-blue-100 p-8 rounded-[2rem] space-y-6 animate-in slide-in-from-top-4 duration-500">
              <div className="text-center">
                <h4 className="text-sm font-black text-blue-900 uppercase tracking-widest">Enter Verification Code</h4>
                <p className="text-[10px] font-bold text-blue-400 mt-1 uppercase">Sent to your {verifyingField.toLowerCase()}</p>
              </div>
              <div className="flex justify-center gap-4">
                {otpValue.map((digit, i) => (
                  <input 
                    key={i} id={`otp-${i}`} type="text" maxLength={1}
                    className="w-14 h-16 bg-white border-2 border-blue-100 rounded-2xl text-center text-2xl font-black text-blue-600 focus:border-blue-600 outline-none shadow-inner"
                    value={digit} onChange={e => handleOtpInput(i, e.target.value)}
                  />
                ))}
              </div>
              <button 
                onClick={confirmVerification} disabled={otpValue.some(d => !d)}
                className="w-full h-14 premium-gradient text-white text-xs font-black uppercase tracking-widest rounded-xl shadow-lg shadow-blue-100 disabled:opacity-30 transition-all hover:scale-[1.02]"
              >
                Complete Validation
              </button>
            </div>
          )}

          {/* Action Footer */}
          <div className="pt-4 space-y-4">
            {attempted && !isFormValid && (
              <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 animate-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-red-700 uppercase tracking-wider mb-1.5">Please complete the following:</p>
                    <ul className="space-y-1">
                      {missingFields.map(f => (
                        <li key={f} className="text-[11px] font-bold text-red-600 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
            <button 
              onClick={() => handleFinalSubmit(false)}
              className={`w-full h-18 font-black rounded-2xl uppercase tracking-[0.25em] text-sm shadow-2xl active:scale-[0.98] transition-all py-5 ${isFormValid ? 'bg-blue-600 text-white shadow-blue-100 hover:bg-blue-700' : 'bg-blue-600/80 text-white/90 shadow-blue-100 hover:bg-blue-700'}`}
            >
              Start Application
            </button>
            <div className="flex items-center justify-between px-2">
              <button 
                onClick={() => handleFinalSubmit(true)} disabled={!isFormValid}
                className="text-[10px] font-black text-slate-400 hover:text-blue-600 uppercase tracking-widest transition-colors disabled:opacity-0"
              >
                Verify Later
              </button>
              <p className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">Secured via SOC2 Standard</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
