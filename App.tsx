import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Layout } from './components/Layout';
import { PropertyDisplay } from './components/PropertyDisplay';
import { ApplicationForm } from './components/ApplicationForm';
import { SubmissionSuccess } from './components/SubmissionSuccess';
import { AuthGate } from './components/AuthGate';
import { apiService } from './services/apiService';
import { PropertyDetails, AppState, UserRole, LandlordProperty, AuthUser, Unit } from './types';
import { LandlordLoginPage } from './frontend/pages/LandlordLoginPage';
import { LandlordRegisterPage } from './frontend/pages/LandlordRegisterPage';
import { LandlordDashboardPage } from './frontend/pages/LandlordDashboardPage';
import { getCurrentUser, getToken, validateSession } from './src/utils/auth';
import { ProtectedRoute } from './src/components/ProtectedRoute';
import { toPropertyImageUrl } from './utils/media';

type PendingAction = { type: 'CODE'; data?: string } | { type: 'SEARCH' } | { type: 'SCAN' } | { type: 'APPLY' } | null;

const ApplicationStatusTracker: React.FC = () => {
  const [refInput, setRefInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const handleCheck = async () => {
    const ref = refInput.trim().toUpperCase();
    if (!ref) { setError('Please enter a reference ID.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const data = await apiService.checkApplicationStatus(ref);
      if (data.success) { setResult(data); }
      else { setError(data.message || 'Application not found.'); }
    } catch { setError('Could not connect to server.'); }
    finally { setLoading(false); }
  };

  const statusColor = (s: string) =>
    s === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    s === 'Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
    'bg-amber-50 text-amber-700 border-amber-200';

  return (
    <div className="w-full max-w-2xl mt-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-sm p-8 sm:p-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-900 tracking-tight">Track Your Application</h3>
            <p className="text-xs text-slate-400 font-medium">Enter your reference ID to check status</p>
          </div>
        </div>
        <div className="flex gap-3">
          <input
            type="text"
            value={refInput}
            onChange={(e) => { setRefInput(e.target.value.toUpperCase()); setError(''); setResult(null); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCheck();
              }
            }}
            placeholder="APP-XXXXXXXX"
            className="flex-1 h-14 px-6 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 text-sm uppercase tracking-widest placeholder:text-slate-300 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
          />
          <button
            onClick={handleCheck}
            disabled={loading}
            className="h-14 px-8 premium-gradient text-white font-black text-[10px] uppercase tracking-widest rounded-2xl shadow-lg shadow-blue-100 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Check'}
          </button>
        </div>
        {error && <p className="mt-3 text-xs font-bold text-red-500">{error}</p>}
        {result && (
          <div className="mt-6 p-6 bg-slate-50 rounded-2xl border border-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center justify-between mb-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{result.referenceId}</p>
              <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border ${statusColor(result.status)}`}>
                {result.status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Applicant</p>
                <p className="text-sm font-bold text-slate-900">{result.fullName}</p>
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Property</p>
                <p className="text-sm font-bold text-slate-900">{result.propertyAddress}</p>
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Submitted</p>
                <p className="text-sm font-bold text-slate-900">{result.submittedAt ? new Date(result.submittedAt).toLocaleDateString() : 'N/A'}</p>
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Rent</p>
                <p className="text-sm font-bold text-slate-900">{result.monthlyRent}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const [role, setRole] = useState<UserRole>(UserRole.TENANT);
  const [propertyCode, setPropertyCode] = useState('');
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [propertyDetails, setPropertyDetails] = useState<PropertyDetails | null>(null);
  const [selectedUnits, setSelectedUnits] = useState<Unit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('Verifying access code...');
  const [isScanning, setIsScanning] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [wasSearched, setWasSearched] = useState(false);
  const [submittedFormData, setSubmittedFormData] = useState<any>(null);
  
  // Auth and Flow Control
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [allProperties, setAllProperties] = useState<LandlordProperty[]>([]);
  const [landlordUser, setLandlordUser] = useState<any | null>(getCurrentUser());
  const [landlordAuthView, setLandlordAuthView] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  const loadProperties = useCallback(async () => {
    try {
      localStorage.removeItem('rentpath_local_listings');
    } catch {
      /* ignore */
    }
    try {
      const props = await apiService.getProperties();
      console.log('[App] Tenant search — properties from API:', props.length, props);
      setAllProperties(props);
    } catch (err) {
      console.error('[App] Could not load properties for search:', err);
      setAllProperties([]);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    if (role !== UserRole.TENANT) return;
    const interval = window.setInterval(() => {
      loadProperties();
    }, 10000);
    const onFocus = () => loadProperties();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [role, loadProperties]);

  useEffect(() => {
    if (!isSearching) return;
    loadProperties();
  }, [isSearching, loadProperties]);

  useEffect(() => {
    if (role !== UserRole.LANDLORD || !getToken()) return;
    validateSession()
      .then((user) => {
        if (user) {
          setLandlordUser(user);
        } else {
          setLandlordUser(null);
        }
      })
      .catch(() => setLandlordUser(null));
  }, [role]);

  useEffect(() => {
    if (window.location.pathname === '/landlord-register') {
      setLandlordAuthView('REGISTER');
    } else if (window.location.pathname === '/landlord-login') {
      setLandlordAuthView('LOGIN');
    } else if (window.location.pathname === '/landlord-dashboard' && !landlordUser) {
      setLandlordAuthView('LOGIN');
    }
  }, [landlordUser]);

  const toggleRole = () => {
    setRole(role === UserRole.TENANT ? UserRole.LANDLORD : UserRole.TENANT);
    handleReset();
  };

  const processCode = async (code: string, fromSearch: boolean = false) => {
    setError(null);
    setAppState(AppState.LOADING);
    setIsSearching(false);
    setIsScanning(false);
    setWasSearched(fromSearch);
    
    const messages = [
      'Authenticating portal...',
      'Retrieving verified listing...',
      'Securing your connection...',
      'Almost there...'
    ];
    let msgIndex = 0;
    const interval = setInterval(() => {
      msgIndex = (msgIndex + 1) % messages.length;
      setLoadingMessage(messages[msgIndex]);
    }, 1200);

    try {
      const details = await apiService.getPropertyByCode(code);
      if (!details) throw new Error('Not found');
      setPropertyDetails(details);
      setTimeout(() => {
        clearInterval(interval);
        setAppState(AppState.PREVIEW);
      }, 1500);
    } catch (err) {
      clearInterval(interval);
      console.error(err);
      setError('Listing not found. Please verify code.');
      setAppState(AppState.IDLE);
    }
  };

  const handleTenantAction = (action: PendingAction) => {
    switch (action?.type) {
      case 'CODE':
        if (action.data) processCode(action.data, false);
        break;
      case 'SEARCH':
        setIsSearching(true);
        break;
      case 'SCAN':
        handleQuickScan();
        break;
    }
  };

  const handleAccessCodeSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = propertyCode.trim().toUpperCase();
    if (!code) {
      setError('Please enter an access code.');
      return;
    }

    if (!authUser) {
      setPendingAction({ type: 'CODE', data: code });
      setAppState(AppState.AUTHORIZING);
      return;
    }

    processCode(code, false);
  };

  const handleStartApplication = (units?: Unit[]) => {
    if (units && units.length > 0) setSelectedUnits(units);
    
    if (!authUser) {
      setPendingAction({ type: 'APPLY' });
      setAppState(AppState.AUTHORIZING);
      return;
    }
    setAppState(AppState.APPLYING);
  };

  const handleQuickScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      setError('Quick scan is disabled. Enter an access code from your listings (MySQL).');
    }, 900);
  };

  const handleAuthComplete = (user: AuthUser) => {
    setAuthUser(user);
    const action = pendingAction;
    setPendingAction(null);
    
    if (action?.type === 'APPLY') {
      setAppState(AppState.APPLYING);
      return;
    }

    if (action?.type === 'CODE') {
      processCode(action.data || propertyCode, false);
    } else if (action?.type === 'SEARCH') {
      setAppState(AppState.IDLE);
      setIsSearching(true);
    } else if (action?.type === 'SCAN') {
      setAppState(AppState.IDLE);
      handleQuickScan();
    } else {
      setAppState(AppState.IDLE);
    }
  };

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return { matches: [], isFallback: false };
    
    const term = searchQuery.toLowerCase().trim();
    const normalizedTerm = term.replace(/[,\s]+/g, ' ');
    const termTokens = normalizedTerm.split(' ').filter(t => t.length > 0);
    
    // 1. Direct matches (Address or Code)
    const directMatches = (allProperties || []).filter(p => {
      if (!p || typeof p !== 'object') return false;
      const address = String(p.address || '').toLowerCase();
      const normalizedAddress = address.replace(/[,\s]+/g, ' ');
      const code = String(p.code || '').toLowerCase();
      const name = String(p.propertyName || '').toLowerCase();
      const normalizedName = name.replace(/[,\s]+/g, ' ');

      // Check if all tokens of the search term are present in the address or name
      const addressMatch = termTokens.length > 0 && termTokens.every(token => normalizedAddress.includes(token));
      const nameMatch = termTokens.length > 0 && termTokens.every(token => normalizedName.includes(token));
      const codeMatch = code.includes(term);

      return addressMatch || nameMatch || codeMatch;
    });

    if (directMatches.length > 0) {
      return { matches: directMatches, isFallback: false };
    }

    // 2. Token-based partial matching
    const queryTokens = term.split(/[ ,]+/).filter(t => t && t.length > 2);
    if (queryTokens.length === 0) return { matches: [], isFallback: false };
    
    let bestFallback: LandlordProperty | null = null;
    let maxOverlap = 0;

    (allProperties || []).forEach(p => {
      if (!p || typeof p !== 'object') return;
      const amenitiesStr = Array.isArray(p.amenities) ? p.amenities.join(' ') : '';
      const searchableText = `${p.address || ''} ${p.propertyName || ''} ${amenitiesStr}`.toLowerCase();
      const overlap = queryTokens.reduce((count, token) => count + (searchableText.includes(token) ? 1 : 0), 0);
      
      // Only consider it a fallback if we have a significant match (at least 40% of tokens or 2 tokens)
      const threshold = Math.max(1, Math.floor(queryTokens.length * 0.4));
      if (overlap > maxOverlap && overlap >= threshold) {
        maxOverlap = overlap;
        bestFallback = p;
      }
    });

    return { 
      matches: bestFallback ? [bestFallback] : [], 
      isFallback: !!bestFallback 
    };
  }, [searchQuery, allProperties]);

  const handleApplyNow = (units?: Unit[]) => {
    if (units && units.length > 0) setSelectedUnits(units);
    if (!authUser) {
      setPendingAction({ type: 'APPLY' });
      setAppState(AppState.AUTHORIZING);
      return;
    }
    setAppState(AppState.APPLYING);
  };

  const [submittedReferenceId, setSubmittedReferenceId] = useState<string>('');

  const handleCompleteApplication = (formData?: any) => {
    if (formData?._referenceId) setSubmittedReferenceId(formData._referenceId);
    setSubmittedFormData(formData || null);
    setAppState(AppState.SUBMITTED);
  };

  const handleReset = () => {
    setAppState(AppState.IDLE);
    setPropertyCode('');
    setPropertyDetails(null);
    setSelectedUnits([]);
    setError(null);
    setIsScanning(false);
    setIsSearching(false);
    setSearchQuery('');
    setWasSearched(false);
    setSubmittedFormData(null);
  };

  const handleBackToSearch = () => {
    setAppState(AppState.IDLE);
    setIsSearching(true);
  };

  const flowSteps = [
    { label: 'Access', state: AppState.IDLE },
    { label: 'Property', state: AppState.PREVIEW },
    { label: 'Form', state: AppState.APPLYING },
    { label: 'Done', state: AppState.SUBMITTED },
  ];

  const currentStepIndex = useMemo(() => {
    if (appState === AppState.LOADING) return 0;
    const idx = flowSteps.findIndex(s => s.state === appState);
    return idx === -1 ? 0 : idx;
  }, [appState]);

  return (
    <Layout role={role} onToggleRole={toggleRole}>
      {appState === AppState.AUTHORIZING && (
        <AuthGate 
          onAuthorized={handleAuthComplete}
          onCancel={() => {
            if (pendingAction?.type === 'APPLY') {
              setAppState(AppState.PREVIEW);
            } else {
              setAppState(AppState.IDLE);
            }
            setPendingAction(null);
          }}
        />
      )}

      {role === UserRole.LANDLORD ? (
        <ProtectedRoute
          fallback={
            landlordAuthView === 'REGISTER' ? (
              <LandlordRegisterPage
                onSuccess={(user) => setLandlordUser(user)}
                onSwitchToLogin={() => {
                  setLandlordAuthView('LOGIN');
                  window.history.replaceState({}, '', '/landlord-login');
                }}
              />
            ) : (
              <LandlordLoginPage
                onSuccess={(user) => setLandlordUser(user)}
                onSwitchToRegister={() => {
                  setLandlordAuthView('REGISTER');
                  window.history.replaceState({}, '', '/landlord-register');
                }}
              />
            )
          }
        >
          <LandlordDashboardPage landlord={landlordUser || getCurrentUser()} onLogout={() => setLandlordUser(null)} />
        </ProtectedRoute>
      ) : (
        <div className="w-full flex flex-col items-center max-w-7xl mx-auto">
          {authUser && appState === AppState.IDLE && !isSearching && !isScanning && (
            <div className="mb-8 animate-in slide-in-from-top-4 duration-500">
              <div className="flex items-center gap-3 px-5 py-2.5 bg-blue-50 border border-blue-100 rounded-2xl shadow-sm">
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-[10px] font-black">
                   {authUser.fullName.charAt(0)}
                </div>
                <div>
                  <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest leading-tight">Identity Setup</p>
                  <p className="text-xs font-bold text-slate-900">{authUser.fullName}</p>
                </div>
                <button onClick={() => setAuthUser(null)} className="ml-4 text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-red-500 transition-colors">Reset</button>
              </div>
            </div>
          )}

          {isScanning && (
            <div className="fixed inset-0 z-[100] bg-slate-900 flex flex-col items-center justify-center p-6 animate-in fade-in duration-500">
              <div className="relative w-full max-w-sm aspect-square bg-slate-800 rounded-[3rem] border-4 border-slate-700 overflow-hidden shadow-2xl">
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80')] bg-cover bg-center opacity-40 grayscale" />
                <div className="absolute inset-10 border-2 border-dashed border-blue-400/50 rounded-3xl" />
                <div className="absolute top-1/2 left-0 right-0 h-1 bg-blue-50 shadow-[0_0_15px_rgba(59,130,246,0.8)] animate-[scan_2s_infinite]" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-20 h-20 border-4 border-blue-500 rounded-2xl animate-pulse" />
                </div>
              </div>
              <h3 className="mt-12 text-2xl font-black text-white tracking-tight">Detecting QR Code...</h3>
              <p className="mt-2 text-slate-400 font-medium">Position the code within the frame</p>
              <button onClick={() => setIsScanning(false)} className="mt-12 px-8 py-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-widest rounded-xl transition-all border border-white/10">Cancel</button>
            </div>
          )}

          {isSearching && (
            <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-xl flex flex-col items-center p-6 pt-32 animate-in fade-in duration-500">
              <div className="w-full max-w-3xl">
                <div className="flex items-center justify-between mb-8 w-full">
                  <button onClick={() => setIsSearching(false)} className="flex items-center gap-2 text-white/50 hover:text-white transition-colors group">
                    <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    <span className="text-xs font-black uppercase tracking-widest">Back to Home</span>
                  </button>
                  <span className="text-[10px] font-black text-blue-400 uppercase tracking-[0.3em]">Advanced Search</span>
                </div>

                <div className="relative group">
                  <div className="absolute -inset-1 bg-blue-500/20 rounded-[2rem] blur group-focus-within:bg-blue-500/40 transition-all duration-500" />
                  <div className="relative flex items-center bg-white rounded-[2rem] shadow-2xl overflow-hidden">
                    <svg className="ml-8 w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" /></svg>
                    <input 
                      autoFocus
                      type="text" 
                      placeholder="State, City, or Full Address..."
                      className="w-full h-24 px-6 text-2xl font-bold bg-transparent outline-none text-slate-900 placeholder:text-slate-300"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <button onClick={() => setSearchQuery('')} className="mr-6 w-12 h-12 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-400 hover:bg-slate-100 transition-all">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="3" strokeLinecap="round" /></svg>
                    </button>
                  </div>
                </div>

                <div className="mt-8 space-y-4 max-h-[50vh] overflow-y-auto pr-4 scrollbar-hide">
                  {searchResults.matches.length > 0 ? (
                    <>
                      {searchResults.isFallback && (
                         <div className="mb-4 flex items-center gap-3 p-4 bg-slate-900 border border-blue-500/30 rounded-2xl">
                            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center shrink-0">
                               <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeWidth="3" strokeLinecap="round" /></svg>
                            </div>
                            <p className="text-xs font-bold text-blue-200">
                               We don't have a property at that exact location. The <span className="text-white underline underline-offset-4">nearest property</span> we have is:
                            </p>
                         </div>
                      )}
                      
                      {searchResults.matches.map(prop => (
                        <button 
                          key={prop.id}
                          onClick={() => processCode(prop.code, true)}
                          className="w-full bg-white/5 hover:bg-white/10 border border-white/10 p-6 rounded-[2rem] flex items-center justify-between group transition-all"
                        >
                          <div className="flex items-center gap-6 text-left">
                            <div className="relative">
                               <div className="w-20 h-20 rounded-2xl bg-white/10 overflow-hidden border border-white/5 shadow-xl">
                                  <img 
                                    src={toPropertyImageUrl(prop.propertyImage)}
                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                                    alt="" 
                                  />
                               </div>
                               {!searchResults.isFallback && (
                                 <div className="absolute -top-2 -left-2 bg-emerald-500 text-white text-[8px] font-black px-2 py-1 rounded-md shadow-lg uppercase tracking-tighter animate-bounce">Exact Match</div>
                               )}
                            </div>
                            <div>
                              <p className="text-xl font-black text-white tracking-tight">
                                {prop.propertyName && prop.propertyName !== prop.address 
                                  ? prop.propertyName 
                                  : prop.address.split(',')[0]}
                              </p>
                              <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest truncate max-w-[300px]">{prop.address}</p>
                              <div className="flex items-center gap-4 mt-2">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{prop.monthlyRent}</span>
                                <div className="w-1 h-1 bg-slate-700 rounded-full" />
                                <span className="px-2 py-0.5 bg-white/10 text-white text-[9px] font-black rounded uppercase tracking-widest">{prop.code}</span>
                              </div>
                            </div>
                          </div>
                          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-500 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-inner">
                             <svg className="w-6 h-6 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 7l5 5m0 0l-5 5m5-5H6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" /></svg>
                          </div>
                        </button>
                      ))}
                    </>
                  ) : searchQuery ? (
                    <div className="text-center py-20 bg-white/5 rounded-[3rem] border border-white/5 border-dashed">
                      <p className="text-white text-lg font-bold">No results found.</p>
                      <p className="text-slate-500 text-sm mt-1">Try searching for NYC, Beverly Hills, or a zip code.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                       <div className="p-8 rounded-[2rem] bg-white/5 border border-white/5 flex flex-col gap-3">
                          <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Global Reach</span>
                          <p className="text-slate-400 text-sm">Find luxury properties across major US metropolitan hubs.</p>
                       </div>
                       <div className="p-8 rounded-[2rem] bg-white/5 border border-white/5 flex flex-col gap-3">
                          <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Verified</span>
                          <p className="text-slate-400 text-sm">All listings undergo strict background and ownership checks.</p>
                       </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {appState !== AppState.IDLE && appState !== AppState.LOADING && appState !== AppState.AUTHORIZING && (
            <div className="w-full max-w-2xl mb-12 animate-in fade-in slide-in-from-top-4 duration-700">
              <div className="flex items-center justify-between px-2">
                {flowSteps.map((step, idx) => (
                  <div key={step.label} className="flex flex-col items-center gap-2">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-black transition-all duration-500 border-2 
                      ${idx <= currentStepIndex 
                        ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-100' 
                        : 'bg-white border-slate-200 text-slate-300'}`}
                    >
                      {idx < currentStepIndex ? (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                      ) : idx + 1}
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${idx <= currentStepIndex ? 'text-blue-600' : 'text-slate-300'}`}>
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-8 h-1 bg-slate-100 rounded-full relative">
                <div 
                  className="absolute top-0 left-0 h-full premium-gradient transition-all duration-1000 ease-in-out rounded-full shadow-[0_0_12px_rgba(59,130,246,0.5)]"
                  style={{ width: `${(currentStepIndex / (flowSteps.length - 1)) * 100}%` }}
                />
              </div>
            </div>
          )}

          {appState === AppState.LOADING ? (
            <div className="flex flex-col items-center justify-center min-h-[400px] animate-in fade-in zoom-in-95 duration-500">
              <div className="relative mb-12">
                <div className="w-24 h-24 rounded-[2rem] premium-gradient animate-pulse flex items-center justify-center shadow-2xl shadow-blue-200">
                   <svg className="w-10 h-10 text-white animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" /></svg>
                </div>
                <div className="absolute -inset-6 border-2 border-blue-50 rounded-[3rem] animate-ping opacity-10" />
              </div>
              <h2 className="text-3xl font-black text-slate-900 mb-3 tracking-tight">{loadingMessage}</h2>
              <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-full">
                <svg className="w-3 h-3 text-blue-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 4.946-2.597 9.181-6.5 11.5a11.954 11.954 0 01-11.5-11.5c0-.68.056-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
                <p className="text-slate-500 font-black uppercase tracking-widest text-[9px]">AES-256 Bit Encryption</p>
              </div>
            </div>
          ) : appState === AppState.SUBMITTED ? (
            <SubmissionSuccess property={propertyDetails} selectedUnits={selectedUnits} formData={submittedFormData} referenceId={submittedReferenceId} onReturnHome={handleReset} />
          ) : appState === AppState.APPLYING && propertyDetails ? (
            <ApplicationForm 
              property={propertyDetails} 
              authUser={authUser}
              selectedUnits={selectedUnits}
              onCancel={() => setAppState(AppState.PREVIEW)} 
              onComplete={handleCompleteApplication} 
            />
          ) : appState === AppState.PREVIEW && propertyDetails ? (
            <PropertyDisplay 
              details={propertyDetails} 
              onReset={handleReset} 
              onApply={handleApplyNow}
              onBackToSearch={wasSearched ? handleBackToSearch : undefined}
            />
          ) : appState === AppState.AUTHORIZING ? (
            null
          ) : (
            <div className="flex flex-col items-center w-full">
              <div className="text-center mb-16 animate-in fade-in slide-in-from-top-6 duration-1000">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-100 text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] mb-8">
                   Verified Tenant Portal
                </div>
                <h1 className="text-6xl md:text-8xl font-black text-slate-900 mb-6 tracking-tighter leading-[0.95]">
                  Find your next <br /><span className="premium-text-gradient">home.</span>
                </h1>
                <p className="text-xl text-slate-500 max-w-xl mx-auto leading-relaxed font-medium">
                  Experience a cleaner, faster rental process. Choose an entry method to find your home.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full max-w-6xl relative">
                <form 
                  onSubmit={handleAccessCodeSubmit}
                  className="bg-white p-10 rounded-[2.5rem] border border-slate-200/60 shadow-[0_20px_50px_rgba(0,0,0,0.04)] hover:shadow-[0_40px_80px_rgba(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-500 group flex flex-col h-full min-h-[460px]"
                >
                  <div className="flex flex-col items-center text-center">
                    <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
                    </div>
                    <div className="min-h-[100px] mb-8">
                      <h2 className="text-xl font-black text-slate-900 mb-2 tracking-tight">Access Code</h2>
                      <p className="text-xs text-slate-400 font-medium">Enter the unique code from your flyer.</p>
                    </div>
                    <div className="w-full">
                      <input
                        type="text"
                        value={propertyCode}
                        onChange={(e) => {
                          setPropertyCode(e.target.value.toUpperCase());
                          if(error) setError(null);
                        }}
                        placeholder="NYC-824A"
                        className={`w-full h-16 px-6 text-xl font-bold rounded-2xl border-2 bg-slate-50/50 outline-none transition-all duration-300 text-center
                          ${error ? 'border-red-200 bg-red-50 focus:border-red-500' : 'border-slate-100 focus:border-blue-600 focus:bg-white focus:shadow-xl focus:shadow-blue-50/20'}
                          placeholder:text-slate-200 uppercase tracking-widest
                        `}
                      />
                      {error && (
                        <p className="mt-4 text-[10px] font-black text-red-500 uppercase tracking-widest text-center">{error}</p>
                      )}
                    </div>
                  </div>
                  <button type="submit" className="w-full h-14 mt-auto bg-white border-2 border-blue-600 text-blue-600 text-[10px] font-black rounded-2xl hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center gap-2 uppercase tracking-widest shadow-sm">
                    Enter Portal
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 7l5 5m0 0l-5 5m5-5H6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" /></svg>
                  </button>
                </form>

                <div 
                  onClick={() => handleTenantAction({ type: 'SEARCH' })}
                  className="bg-white p-10 rounded-[2.5rem] border border-slate-200/60 shadow-[0_20px_50px_rgba(0,0,0,0.04)] hover:shadow-[0_40px_80px_rgba(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-500 group flex flex-col h-full min-h-[460px] cursor-pointer"
                >
                  <div className="flex flex-col items-center text-center">
                    <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 group-hover:rotate-6 transition-all duration-500">
                      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" /></svg>
                    </div>
                    <div className="min-h-[100px] mb-8">
                      <h2 className="text-xl font-black text-slate-900 mb-2 tracking-tight">Search Property</h2>
                      <p className="text-xs text-slate-400 font-medium">Find verified listings by address.</p>
                    </div>
                    <div className="w-full h-16 bg-slate-50/50 rounded-2xl border-2 border-slate-100 flex items-center justify-center px-6 gap-3 group-hover:border-blue-300 group-hover:bg-white transition-all duration-500">
                      <span className="text-xl font-bold text-slate-200">Address search...</span>
                    </div>
                  </div>
                  <button className="w-full h-14 mt-auto bg-white border-2 border-blue-600 text-blue-600 text-[10px] font-black rounded-2xl hover:bg-blue-600 hover:text-white transition-all uppercase tracking-widest shadow-sm">
                    Open Search
                  </button>
                </div>

                <div 
                  onClick={() => handleTenantAction({ type: 'SCAN' })}
                  className="bg-white p-10 rounded-[2.5rem] border border-slate-200/60 shadow-[0_20px_50px_rgba(0,0,0,0.04)] hover:shadow-[0_40px_80px_rgba(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-500 group flex flex-col h-full min-h-[460px] cursor-pointer"
                >
                  <div className="flex flex-col items-center text-center">
                    <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 group-hover:-rotate-3 transition-all duration-500">
                      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
                    </div>
                    <div className="min-h-[100px] mb-8">
                      <h2 className="text-xl font-black text-slate-900 mb-2 tracking-tight">Scan QR</h2>
                      <p className="text-xs text-slate-400 font-medium">Instant lookup via device camera.</p>
                    </div>
                    <div className="w-full h-16 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-100 flex items-center justify-center gap-2 group-hover:border-blue-300 group-hover:bg-blue-50/20 transition-all duration-500 relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-full h-0.5 bg-blue-500/30 opacity-0 group-hover:opacity-100 animate-[scan_2s_infinite]" />
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Scanner Ready</span>
                    </div>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); handleTenantAction({ type: 'SCAN' }); }} className="w-full h-14 mt-auto bg-white border-2 border-blue-600 text-blue-600 text-[10px] font-black rounded-2xl hover:bg-blue-600 hover:text-white transition-all uppercase tracking-widest shadow-sm">
                    Quick Scan
                  </button>
                </div>
              </div>

              <ApplicationStatusTracker />

              <div className="mt-24 flex flex-col items-center gap-10 opacity-30 hover:opacity-100 transition-all duration-700">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.6em]">Encrypted Identity Verification</p>
                <div className="flex items-center justify-center gap-20">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-200 flex items-center justify-center font-black text-slate-400 text-[10px]">V</div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Veriff AI</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-200 flex items-center justify-center font-black text-slate-400 text-[10px]">P</div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Plaid Flow</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-200 flex items-center justify-center font-black text-slate-400 text-[10px]">E</div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Equifax Hub</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      <style>
        {`
          @keyframes scan {
            0% { top: 0%; opacity: 0; }
            5% { opacity: 1; }
            95% { opacity: 1; }
            100% { top: 100%; opacity: 0; }
          }
          .scrollbar-hide::-webkit-scrollbar {
            display: none;
          }
          .scrollbar-hide {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
        `}
      </style>
    </Layout>
  );
};

export default App;