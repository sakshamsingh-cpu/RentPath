import React, { useState, useEffect, useRef } from 'react';
import { ApplicationStep, PropertyDetails, AuthUser, Unit } from '../types';
import { awsService } from '../services/awsService';
import { apiService } from '../services/apiService';
import { storageService } from '../services/storageService';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const isValidEmail = (email: string): boolean => {
  const trimmed = (email || '').trim();
  if (!trimmed || trimmed.includes(' ')) return false;
  const atIdx = trimmed.indexOf('@');
  if (atIdx < 1) return false;
  const afterAt = trimmed.slice(atIdx + 1);
  if (afterAt.length < 3) return false;
  return EMAIL_REGEX.test(trimmed);
};

interface ApplicationFormProps {
  property: PropertyDetails;
  authUser?: AuthUser | null;
  selectedUnits?: Unit[];
  onCancel: () => void;
  onComplete: (submittedData?: any) => void;
}

const US_STATES_AND_CA_PROVINCES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia', 
  'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 
  'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
  'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador', 'Nova Scotia', 'Ontario', 'Prince Edward Island', 'Quebec', 'Saskatchewan'
];

const InfoIcon = () => (
  <svg className="w-4 h-4 text-slate-400 cursor-help hover:text-blue-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const CalendarIcon = () => (
  <svg className="w-5 h-5 text-slate-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

const CustomDropdown = ({ label, value, onChange, options, placeholder, required }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const filteredOptions = options.filter((opt: string) =>
    opt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isActive = value !== '' && value !== null && value !== undefined;

  return (
    <div className="flex flex-col gap-1 w-full relative" ref={containerRef}>
      <div className="relative pt-2.5">
        <label className={`absolute top-0 left-3 px-1.5 bg-white text-[11px] font-bold transition-all z-[35] pointer-events-none 
          ${isActive || isOpen ? 'text-blue-600' : 'text-slate-400'}`}>
          {label}{required && '*'}
        </label>
        
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center justify-between w-full h-[56px] bg-white border rounded-lg transition-all px-4 relative text-left
            ${isOpen ? 'border-blue-600 ring-[0.5px] ring-blue-600' : isActive ? 'border-blue-600' : 'border-slate-300 shadow-sm'}
          `}
        >
          <span className={`font-semibold ${isActive ? 'text-slate-800' : 'text-slate-300'}`}>
            {value || placeholder || 'Choose option...'}
          </span>
          <div className={`text-blue-600 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M19 9l-7 7-7-7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </button>

        {isOpen && (
          <div className="absolute top-[64px] left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] py-2 z-[100] animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/50">
              <div className="relative">
                <input
                  ref={searchInputRef}
                  type="text"
                  className="w-full h-10 pl-9 pr-4 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 placeholder:text-slate-300 focus:border-blue-500 outline-none transition-all"
                  placeholder="Search options..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                />
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
            
            <div className="max-h-60 overflow-y-auto">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt: string) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      onChange(opt);
                      setIsOpen(false);
                      setSearchQuery('');
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm font-semibold transition-colors
                      ${value === opt ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-blue-600'}
                    `}
                  >
                    <span>{opt}</span>
                    {value === opt && (
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </button>
                ))
              ) : (
                <div className="px-4 py-6 text-center text-xs font-bold text-slate-300 uppercase tracking-widest">
                  No results found
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const InputField = ({ label, value, onChange, placeholder, type = "text", info = false, subtext = "", isPhone = false, required = false, isSelect = false, options = [], onValidation }: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const isActive = value !== '' && value !== null && value !== undefined;

  const isEmailType = type === 'email';
  const trimmedValue = isEmailType ? (value || '').trim() : value;
  const emailInvalid = isEmailType && touched && !!trimmedValue && !isValidEmail(trimmedValue);
  const phoneDigits = isPhone ? String(value || '').replace(/\D/g, '') : '';
  const phoneInvalid = isPhone && touched && required && phoneDigits.length !== 10;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    let val = e.target.value;
    if (isPhone) {
      val = val.replace(/\D/g, '').slice(0, 10);
      if (val.length >= 6) {
        val = `(${val.slice(0, 3)}) ${val.slice(3, 6)}-${val.slice(6)}`;
      } else if (val.length >= 3) {
        val = `(${val.slice(0, 3)}) ${val.slice(3)}`;
      }
    }
    if (isEmailType) val = val.trim();
    onChange(val);
    if (isEmailType && onValidation) {
      const valid = val ? isValidEmail(val) : !required;
      onValidation(valid);
    }
    if (isPhone && onValidation) {
      const digitsLength = val.replace(/\D/g, '').length;
      onValidation(required ? digitsLength === 10 : digitsLength === 0 || digitsLength === 10);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (isPhone) {
      setTouched(true);
      if (onValidation) {
        const digitsLength = String(value || '').replace(/\D/g, '').length;
        onValidation(required ? digitsLength === 10 : digitsLength === 0 || digitsLength === 10);
      }
    }
    if (isEmailType) {
      setTouched(true);
      const v = (value || '').trim();
      if (v !== value) onChange(v);
      if (onValidation) onValidation(v ? isValidEmail(v) : !required);
    }
  };

  if (isSelect) {
    return <CustomDropdown label={label} value={value} onChange={onChange} options={options} placeholder={placeholder} required={required} />;
  }

  const borderClass = emailInvalid
    ? 'border-red-500 ring-[0.5px] ring-red-500'
    : phoneInvalid
      ? 'border-red-500 ring-[0.5px] ring-red-500'
    : isActive || isFocused
      ? 'border-blue-600 ring-[0.5px] ring-blue-600'
      : 'border-slate-300 group-focus-within:border-blue-600 group-focus-within:ring-[0.5px] group-focus-within:ring-blue-600 shadow-sm';

  const labelClass = emailInvalid
    ? 'text-red-500'
    : phoneInvalid
      ? 'text-red-500'
    : isActive || isFocused
      ? 'text-blue-600'
      : 'text-slate-400 group-focus-within:text-blue-600';

  return (
    <div className="flex flex-col gap-1 w-full group">
      <div className="relative pt-2.5">
        <label className={`absolute top-0 left-3 px-1.5 bg-white text-[11px] font-bold transition-all z-30 pointer-events-none ${labelClass}`}>
          {label}{required && '*'}
        </label>
        
        <div className={`flex items-center w-full min-h-[56px] bg-white border rounded-lg transition-all px-4 relative ${borderClass}`}>
          <div className="flex-1 flex items-center h-full relative overflow-hidden">
            {type === 'date' && !value && !isFocused && (
              <span className="absolute inset-y-0 left-0 flex items-center text-slate-200 font-semibold pointer-events-none z-0">
                {placeholder || 'dd - mm -YYYY'}
              </span>
            )}
            {type === 'textarea' ? (
              <textarea
                value={value || ''}
                onFocus={() => setIsFocused(true)}
                onBlur={handleBlur}
                onChange={handleInputChange}
                placeholder={placeholder}
                className="w-full bg-transparent outline-none text-slate-800 font-semibold py-4 min-h-[100px] resize-none z-10"
              />
            ) : (
              <input 
                type={isEmailType ? 'email' : type}
                value={value || ''} 
                onFocus={() => setIsFocused(true)}
                onBlur={handleBlur}
                onChange={handleInputChange} 
                placeholder={type === 'date' ? '' : placeholder} 
                className={`flex-1 bg-transparent outline-none text-slate-800 font-semibold placeholder:text-slate-200 min-w-0 h-full w-full z-10
                  ${type === 'date' ? 'cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer' : ''}
                  ${type === 'date' && !value && !isFocused ? 'opacity-0' : 'opacity-100'}`} 
              />
            )}
            {type === 'date' && <CalendarIcon />}
          </div>
          {info && <div className="ml-2 shrink-0 z-20"><InfoIcon /></div>}
        </div>
      </div>
      {emailInvalid && (
        <span className="text-[11px] text-red-500 ml-1 font-bold tracking-tight flex items-center gap-1">
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          Please enter a complete email address (e.g., name@example.com)
        </span>
      )}
      {!emailInvalid && phoneInvalid && (
        <span className="text-[11px] text-red-500 ml-1 font-bold tracking-tight flex items-center gap-1">
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          Please enter a valid 10-digit phone number
        </span>
      )}
      {!emailInvalid && !phoneInvalid && subtext && <span className="text-[10px] text-slate-400 ml-1 font-medium tracking-tight">{subtext}</span>}
    </div>
  );
};

const Card = ({ children, title, icon, onRemove, collapsible = false }: any) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm mb-6 animate-in slide-in-from-bottom-2 duration-300 overflow-visible">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-3">
          {icon && <div className="text-slate-400">{icon}</div>}
          <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">{title}</h4>
        </div>
        <div className="flex items-center gap-4">
          {onRemove && (
            <button type="button" onClick={onRemove} className="text-[10px] font-bold text-slate-400 hover:text-red-500 transition-colors uppercase tracking-widest">
              Remove
            </button>
          )}
          {collapsible && (
            <button type="button" onClick={() => setIsCollapsed(!isCollapsed)} className="text-slate-400 hover:text-blue-600 transition-all">
              <svg className={`w-5 h-5 transition-transform ${isCollapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M19 9l-7 7-7-7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          )}
        </div>
      </div>
      {!isCollapsed && <div className="p-6">{children}</div>}
    </div>
  );
};

const Section = ({ title, subTitle, children }: any) => (
  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
    <div className="mb-8">
      <h3 className="text-3xl font-black text-slate-900 tracking-tight leading-tight">{title}</h3>
      {subTitle && <p className="text-sm text-slate-500 mt-2 font-medium leading-relaxed">{subTitle}</p>}
    </div>
    {children}
  </div>
);

const RadioGroup = ({ label, options, selected, onChange, horizontal = true }: any) => (
  <div className="space-y-3">
    {label && <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{label}</p>}
    <div className={`flex ${horizontal ? 'flex-row flex-wrap gap-x-8' : 'flex-col'} gap-y-4`}>
      {options.map((opt: any) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className="flex items-center gap-3 cursor-pointer group outline-none"
        >
          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${selected === opt.value ? 'border-blue-500' : 'border-slate-300 group-hover:border-slate-400'}`}>
            {selected === opt.value && <div className="w-3 h-3 rounded-full bg-blue-500" />}
          </div>
          <span className={`text-sm font-bold ${selected === opt.value ? 'text-blue-600' : 'text-slate-600'}`}>{opt.label}</span>
        </button>
      ))}
    </div>
  </div>
);

const FileUploadDropzone = ({ label, description, files = [], onRemoveFile, onBrowse, onTakePhoto }: any) => {
  return (
    <div className="space-y-4 w-full">
      {label && <p className="text-xs font-black text-slate-800 uppercase tracking-widest">{label}</p>}
      
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f: any, i: number) => (
            <div key={i} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" strokeWidth="2"/></svg>
                <span className="text-xs font-semibold text-slate-700">{f.name}</span>
              </div>
              <button onClick={() => onRemoveFile(i)} className="text-slate-400 hover:text-red-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="3" strokeLinecap="round"/></svg></button>
            </div>
          ))}
        </div>
      )}

      <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center bg-slate-50/50 hover:bg-slate-50 hover:border-blue-300 transition-all w-full">
        <p className="text-sm text-slate-600 font-medium text-center">
          Drop files here or <button type="button" onClick={onBrowse} className="text-blue-600 font-bold hover:underline">browse files</button>
        </p>
        <p className="text-[10px] text-slate-400 mt-2 font-bold uppercase tracking-wider">{description}</p>
        
        {onTakePhoto && (
          <button 
            type="button"
            onClick={onTakePhoto}
            className="mt-6 px-6 py-3 bg-white border-2 border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center gap-3 shadow-sm hover:border-blue-600"
          >
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" strokeWidth="2"/>
              <circle cx="12" cy="13" r="3" strokeWidth="2"/>
            </svg>
            Take Photo
          </button>
        )}
      </div>
    </div>
  );
};

export const ApplicationForm: React.FC<ApplicationFormProps> = ({ property, authUser, selectedUnits = [], onCancel, onComplete }) => {
  const [step, setStep] = useState<number>(1); 
  const [isSubmittingToAWS, setIsSubmittingToAWS] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [primaryEmailValid, setPrimaryEmailValid] = useState(true);
  const [primaryPhoneValid, setPrimaryPhoneValid] = useState(true);
  const totalSteps = 8;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<any>({
    consent: false,
    firstName: '', middleName: '', lastName: '', dob: '', ssn: '', dl: '', email: '', phone: '',
    addresses: [{ id: 1, full: '', street: '', unit: '', city: '', state: '', country: 'United States', zip: '', status: '', rent: '', moveIn: '', moveOut: '', reason: '', llFirst: '', llLast: '', llPhone: '', llEmail: '', verified: 'Ryan Reynolds' }],
    occupants: [{ id: 1, type: 'Adult', first: '', middle: '', last: '', email: '', phone: '', relation: '', invite: true }],
    employments: [{ id: 1, status: '', company: '', position: '', length: '', website: '', linkedin: '', notes: '', refFirst: '', refLast: '', refPhone: '', refEmail: '', verified: 'Sundar Pichai' }],
    personalIncome: '', householdIncome: '', 
    sources: [{ id: 1, source: '', amount: '' }],
    incomeAck: false,
    hasCosigner: 'No', cosigner: { first: '', last: '', relation: '', email: '', phone: '', invite: true },
    petCount: 'No pets', pets: [],
    vehicleCount: 'No vehicles', vehicles: [],
    smoke: 'No', notice: 'No', evicted: 'No', refusedPay: 'No', criminal: 'No', 
    evictedReason: '', refusedPayReason: '', criminalReason: '',
    briefDesc: '', message: '',
    files: [],
    unitNumbers: selectedUnits.map(u => u.unit_number)
  });

  // Pre-fill from authUser data
  useEffect(() => {
    if (authUser) {
      const names = authUser.fullName.trim().split(' ');
      const fName = names[0] || '';
      const lName = names.slice(1).join(' ') || '';
      
      setFormData(prev => ({
        ...prev,
        firstName: prev.firstName || fName,
        lastName: prev.lastName || lName,
        email: prev.email || authUser.email,
        phone: prev.phone || authUser.phone,
        addresses: prev.addresses.map((a, idx) => idx === 0 ? { ...a, full: a.full || authUser.address || '' } : a)
      }));
    }
  }, [authUser]);

  useEffect(() => {
    if (selectedUnits.length > 0) {
      setFormData(prev => ({
        ...prev,
        unitNumbers: selectedUnits.map(u => u.unit_number)
      }));
    }
  }, [selectedUnits]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);

  const handleTakePhoto = () => photoInputRef.current?.click();
  const handleBrowseFiles = () => fileInputRef.current?.click();
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const source = e.target === photoInputRef.current ? 'camera' : 'device';

    const uploaded = await Promise.all(
      Array.from(e.target.files as FileList).map(async (file: File) => ({
        name: file.name,
        size: file.size,
        type: file.type,
        source,
        file
      }))
    );

    setFormData((prev: any) => ({ ...prev, files: [...prev.files, ...uploaded] }));
    e.target.value = '';
  };

  const nextStep = async () => {
    if (step === totalSteps) {
      setIsSubmittingToAWS(true);
      setSubmitError(null);
      try {
        await awsService.submitToDynamoDB(formData);

        const fullName = `${formData.firstName} ${formData.lastName}`.trim() || authUser?.fullName || 'Applicant';
        const primaryEmployment = (formData.employments || [])[0] || {};
        const primaryAddress = (formData.addresses || [])[0] || {};
        const normalizedPropertyId = String(
          (property as any).id ?? (property as any).property_id ?? ''
        ).trim();
        const normalizedLandlordId = String(
          (property as any).landlordId ?? (property as any).landlord_id ?? ''
        ).trim();
        if (!normalizedPropertyId) {
          throw new Error('Could not determine property id for this application.');
        }
        const monthlyIncome = Number((formData.personalIncome || '').replace(/[^0-9]/g, '')) || 0;
        const yearlyIncome = monthlyIncome > 0 ? monthlyIncome : 0;
        const uploadOwner = (authUser?.email || formData.email || 'anonymous')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '_');

        const uploadedDocuments = await Promise.all(
          (formData.files || []).map((f: any) => storageService.uploadFile(f.file as File, 'applications', uploadOwner))
        );

        const stripNonSerializable = (obj: any): any => {
          if (obj === null || obj === undefined) return obj;
          if (obj instanceof File) return { name: obj.name, type: obj.type, size: obj.size };
          if (obj instanceof Blob) return { name: 'blob', type: obj.type, size: obj.size };
          if (Array.isArray(obj)) return obj.map(stripNonSerializable);
          if (typeof obj === 'object' && obj.constructor === Object) {
            const clean: any = {};
            for (const key of Object.keys(obj)) {
              if (typeof obj[key] !== 'function') clean[key] = stripNonSerializable(obj[key]);
            }
            return clean;
          }
          return obj;
        };
        const serializableFormData = stripNonSerializable(formData);

        const submitResult = await apiService.submitApplication({
          propertyId: normalizedPropertyId,
          landlordId: normalizedLandlordId || undefined,
          fullName,
          email: formData.email || authUser?.email || '',
          phone: formData.phone || authUser?.phone || '',
          income: yearlyIncome,
          employer: primaryEmployment.company || 'Not provided',
          jobTitle: primaryEmployment.position || 'Not provided',
          ssnStatus: 'Pending',
          rentalHistory: {
            address: primaryAddress.full || primaryAddress.street || 'Not provided',
            duration: primaryAddress.status || 'Not provided',
            monthlyPayment: primaryAddress.rent || 'Not provided'
          },
          documents: uploadedDocuments.map((f: any) => ({
            name: f.name,
            type: f.type || 'Document',
            status: 'Pending',
            url: f.url,
            key: f.key
          })),
          unitNumbers: formData.unitNumbers || selectedUnits.map(u => u.unit_number),
          formData: serializableFormData,
        } as any);

        if (!submitResult.success) {
          throw new Error(submitResult.message || 'Failed to save application');
        }

        onComplete({ ...formData, _referenceId: (submitResult as any).referenceId || '' });
      } catch (error: any) {
        setSubmitError(error?.message || 'Submission failed. Please verify backend is running and try again.');
      } finally {
        setIsSubmittingToAWS(false);
      }
    } else {
      setStep((s) => Math.min(s + 1, totalSteps));
    }
  };
  const prevStep = () => setStep((s) => Math.max(s - 1, 1));

  const addAddress = () => setFormData({...formData, addresses: [...formData.addresses, { id: Date.now(), street: '', unit: '', city: '', state: '', country: 'United States', zip: '', status: '', rent: '', moveIn: '', moveOut: '', reason: '', llFirst: '', llLast: '', llPhone: '', llEmail: '' }]});
  const addEmployment = () => setFormData({...formData, employments: [...formData.employments, { id: Date.now(), status: '', company: '', position: '', length: '', website: '', linkedin: '', notes: '', refFirst: '', refLast: '', refPhone: '', refEmail: '' }]});
  const addOccupant = () => setFormData({...formData, occupants: [...formData.occupants, { id: Date.now(), type: 'Adult', first: '', middle: '', last: '', email: '', phone: '', relation: '', invite: true }]});
  const addIncomeSource = () => setFormData({...formData, sources: [...formData.sources, { id: Date.now(), source: '', amount: '' }]});

  const handlePetCountChange = (v: string) => {
    let count = 0;
    if (v === '1 pet') count = 1;
    if (v === '2 pets') count = 2;
    if (v === '3+ pets') count = 3;

    const newPets = Array.from({ length: count }, (_, i) => 
      formData.pets[i] || { id: Date.now() + i, type: '', breed: '', weight: '', age: '', sex: '', fixed: '' }
    );

    setFormData({ ...formData, petCount: v, pets: newPets });
  };

  const handleVehicleCountChange = (v: string) => {
    let count = 0;
    if (v === '1 Vehicle') count = 1;
    if (v === '2 Vehicles') count = 2;
    if (v === '3+ Vehicles') count = 3;

    const newVehicles = Array.from({ length: count }, (_, i) => 
      formData.vehicles[i] || { id: Date.now() + i, make: '', model: '', year: '', plate: '' }
    );

    setFormData({ ...formData, vehicleCount: v, vehicles: newVehicles });
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-8">
      {/* Hidden inputs for camera/files */}
      <input type="file" ref={fileInputRef} className="hidden" multiple accept="image/*,application/pdf" onChange={handleFileChange} />
      <input type="file" ref={photoInputRef} className="hidden" accept="image/*" capture="environment" onChange={handleFileChange} />

      <div className="bg-white rounded-[3rem] shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Step Progress Header */}
        <div className="bg-slate-50/50 border-b border-slate-100 px-10 py-6 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Digital Rental Portal</span>
            <span className="text-xs font-bold text-blue-600 mt-1 uppercase">Step {step} of {totalSteps}</span>
          </div>
          <div className="flex gap-1.5">
            {Array.from({length: totalSteps}).map((_, i) => (
              <div key={i} className={`h-1.5 w-8 rounded-full transition-all duration-700 ${step > i ? 'bg-blue-600' : 'bg-slate-200'}`} />
            ))}
          </div>
        </div>

        {/* Property/Unit Context Header */}
        <div className="px-10 py-4 bg-white border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Applying for</p>
              <h4 className="text-sm font-black text-slate-900 tracking-tight">
                {property.propertyName || property.address.split(',')[0]}
                {selectedUnits.length > 0 && (
                  <span className="text-blue-600 ml-2">
                    • Unit{selectedUnits.length > 1 ? 's' : ''} {selectedUnits.map(u => u.unit_number).join(', ')}
                  </span>
                )}
              </h4>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Monthly Rent</p>
            <p className="text-sm font-black text-slate-900">
              {selectedUnits.length > 0 
                ? `$${Math.min(...selectedUnits.map(u => u.monthly_rent)).toLocaleString()}${selectedUnits.length > 1 ? ' - $' + Math.max(...selectedUnits.map(u => u.monthly_rent)).toLocaleString() : ''}` 
                : property.monthlyRent}
            </p>
          </div>
        </div>

        <div className="p-10 lg:p-14 min-h-[700px] flex flex-col">
          {submitError && (
            <div className="mb-8 p-5 rounded-2xl border border-red-200 bg-red-50 text-sm font-bold text-red-700">
              {submitError}
            </div>
          )}
          
          {step === 1 && (
            <Section title="Personal Details" subTitle="To assist with quickly processing your application, ensure your information is accurate and complete.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-10 mb-10">
                <InputField label="First name" value={formData.firstName} onChange={(v:any)=>setFormData({...formData, firstName:v})} placeholder="John" required info subtext="As it appears on government ID" />
                <InputField label="Middle name" value={formData.middleName} onChange={(v:any)=>setFormData({...formData, middleName:v})} placeholder="Michael" subtext="As it appears on government ID" />
                <InputField label="Last name" value={formData.lastName} onChange={(v:any)=>setFormData({...formData, lastName:v})} placeholder="Doe" required info subtext="As it appears on government ID" />
                <InputField label="Date of birth" value={formData.dob} onChange={(v:any)=>setFormData({...formData, dob:v})} type="date" placeholder="dd - mm -YYYY" required />
                <InputField label="SSN/SIN" value={formData.ssn} onChange={(v:any)=>setFormData({...formData, ssn:v})} placeholder="123212312" info />
                <InputField label="Driver license number" value={formData.dl} onChange={(v:any)=>setFormData({...formData, dl:v})} placeholder="Driver license number" />
                <InputField label="Email" value={formData.email} onChange={(v:any)=>setFormData({...formData, email:v})} type="email" required onValidation={(valid: boolean) => setPrimaryEmailValid(valid)} />
                <InputField
                  label="Phone number"
                  value={formData.phone}
                  onChange={(v:any)=>setFormData({...formData, phone:v})}
                  isPhone
                  required
                  onValidation={(valid: boolean) => setPrimaryPhoneValid(valid)}
                />
              </div>
              <InputField label="Full Address" value={formData.addresses[0].full} onChange={(v:any)=>{const a=[...formData.addresses]; a[0].full=v; setFormData({...formData, addresses:a})}} required subtext="For best results use address shown on your ID" />
              <div className="mt-10 pt-10 border-t border-slate-100">
                <label className="flex items-center gap-4 cursor-pointer group">
                  <div className="relative">
                    <input type="checkbox" checked={formData.consent} onChange={e => setFormData({...formData, consent: e.target.checked})} className="peer w-6 h-6 border-2 border-slate-300 rounded bg-white checked:bg-blue-600 checked:border-blue-600 transition-all appearance-none cursor-pointer" />
                    <svg className="absolute inset-0 m-auto w-4 h-4 text-white opacity-0 peer-checked:opacity-100 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </div>
                  <span className="text-sm font-bold text-slate-700">I consent to a credit check and accept RentPath's <button className="text-blue-600 underline">Terms and Conditions</button></span>
                </label>
              </div>
            </Section>
          )}

          {step === 2 && (
            <Section title="Address history" subTitle="Include your current and previous addresses.">
              {formData.addresses.map((addr: any, idx: number) => (
                <Card key={addr.id} title={idx === 0 ? "Your current address" : `Previous address #${idx}`} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011-1v4a1 1 0 001 1m-6 0h6" strokeWidth="2"/></svg>} collapsible onRemove={idx > 0 && (() => setFormData({...formData, addresses: formData.addresses.filter((a: any) => a.id !== addr.id)}))}>
                  <div className="space-y-8">
                    <InputField label="Full Address" value={addr.full} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].full=v; setFormData({...formData, addresses:n})}} required subtext="For best results use address shown on your ID" />
                    <InputField label="Street Address (or Post Office Box)" value={addr.street} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].street=v; setFormData({...formData, addresses:n})}} required />
                    <InputField label="Apartment, unit, suite, or floor" value={addr.unit} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].unit=v; setFormData({...formData, addresses:n})}} />
                    <div className="grid grid-cols-2 gap-6">
                      <InputField label="City" value={addr.city} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].city=v; setFormData({...formData, addresses:n})}} required />
                      <InputField label="Province/State" value={addr.state} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].state=v; setFormData({...formData, addresses:n})}} required isSelect options={US_STATES_AND_CA_PROVINCES} />
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <InputField label="Country" value={addr.country} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].country=v; setFormData({...formData, addresses:n})}} required isSelect options={['Canada', 'United States']} />
                      <InputField label="Postal/Zip Code" value={addr.zip} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].zip=v; setFormData({...formData, addresses:n})}} required />
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <InputField label="Residential status" value={addr.status} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].status=v; setFormData({...formData, addresses:n})}} required isSelect options={['Rent', 'Own', 'Family']} />
                      <InputField label="Current monthly rent" value={addr.rent} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].rent=v; setFormData({...formData, addresses:n})}} required placeholder="$3,200" info />
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <InputField label="Move in date" value={addr.moveIn} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].moveIn=v; setFormData({...formData, addresses:n})}} type="date" placeholder="dd - mm -YYYY" required />
                      <InputField label="Move out date" value={addr.moveOut} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].moveOut=v; setFormData({...formData, addresses:n})}} type="date" placeholder="dd - mm -YYYY" />
                    </div>
                    <InputField label="Reason for moving" value={addr.reason} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].reason=v; setFormData({...formData, addresses:n})}} type="textarea" placeholder="Nicer area" subtext={`${(addr.reason || '').length}/100 characters`} />
                    
                    <div className="pt-8 mt-8 border-t border-slate-100">
                      <div className="flex items-center gap-2 mb-6">
                        <h5 className="font-bold text-slate-900">Landlord reference</h5>
                        {addr.verified && <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-black uppercase tracking-wider"><svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>Reference is {addr.verified}</span>}
                      </div>
                      <div className="grid grid-cols-2 gap-6">
                        <InputField label="Landlord first name" value={addr.llFirst} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].llFirst=v; setFormData({...formData, addresses:n})}} />
                        <InputField label="Landlord last name" value={addr.llLast} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].llLast=v; setFormData({...formData, addresses:n})}} />
                        <InputField label="Phone number" value={addr.llPhone} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].llPhone=v; setFormData({...formData, addresses:n})}} isPhone />
                        <InputField label="Email" value={addr.llEmail} onChange={(v:any)=>{const n=[...formData.addresses]; n[idx].llEmail=v; setFormData({...formData, addresses:n})}} type="email" />
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
              <button onClick={addAddress} className="w-full h-14 border-2 border-blue-600 text-blue-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-blue-50 transition-all">+ Add previous address</button>
            </Section>
          )}

          {step === 3 && (
            <Section title="Occupants" subTitle="Include all adults and dependents (children, minors and seniors).">
              {formData.occupants.map((occ: any, idx: number) => (
                <Card key={occ.id} title={`${idx + 1}. ${occ.first || 'New'} ${occ.last || 'Occupant'} (${occ.type})`} onRemove={idx > 0 && (() => setFormData({...formData, occupants: formData.occupants.filter((o: any) => o.id !== occ.id)}))}>
                  <div className="space-y-8">
                    <RadioGroup options={[{label:'Adult', value:'Adult'}, {label:'Dependent (child, minor or senior)', value:'Dependent'}]} selected={occ.type} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].type=v; setFormData({...formData, occupants:n})}} />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <InputField label="First name" value={occ.first} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].first=v; setFormData({...formData, occupants:n})}} required />
                      <InputField label="Middle name" value={occ.middle} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].middle=v; setFormData({...formData, occupants:n})}} />
                      <InputField label="Last name" value={occ.last} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].last=v; setFormData({...formData, occupants:n})}} required />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <InputField label="Email address" value={occ.email} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].email=v; setFormData({...formData, occupants:n})}} required type="email" />
                      <InputField label="Phone number" value={occ.phone} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].phone=v; setFormData({...formData, occupants:n})}} isPhone />
                      <InputField label="Relationship to you" value={occ.relation} onChange={(v:any)=>{const n=[...formData.occupants]; n[idx].relation=v; setFormData({...formData, occupants:n})}} placeholder="Spouse" subtext={`${(occ.relation || '').length}/30 characters`} />
                    </div>
                    <label className="flex items-center gap-3 cursor-pointer group pt-4 border-t border-slate-50">
                      <input type="checkbox" checked={occ.invite} onChange={e => {const n=[...formData.occupants]; n[idx].invite=e.target.checked; setFormData({...formData, occupants:n})}} className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                      <span className="text-sm font-bold text-slate-700">Send invite to complete another rental application</span>
                      <InfoIcon />
                    </label>
                  </div>
                </Card>
              ))}
              <button onClick={addOccupant} className="w-full h-14 border-2 border-blue-600 text-blue-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-blue-50 transition-all">+ Add another occupant</button>
            </Section>
          )}

          {step === 4 && (
            <Section title="Current Employment" subTitle="Include all current employers. In the next step you will specify the income from your employment.">
              {formData.employments.map((emp: any, idx: number) => (
                <Card key={emp.id} title="Employment" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" strokeWidth="2.5"/></svg>} collapsible onRemove={idx > 0 && (() => setFormData({...formData, employments: formData.employments.filter((e: any) => e.id !== emp.id)}))}>
                  <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <InputField label="Employment status" value={emp.status} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].status=v; setFormData({...formData, employments:n})}} required isSelect options={['Full time employment', 'Part time', 'Contract']} />
                      <InputField label="Company name" value={emp.company} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].company=v; setFormData({...formData, employments:n})}} required />
                      <InputField label="Position" value={emp.position} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].position=v; setFormData({...formData, employments:n})}} required />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <InputField label="Length of employment" value={emp.length} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].length=v; setFormData({...formData, employments:n})}} required subtext="E.g. 1 year and 6 months" />
                      <InputField label="Company website" value={emp.website} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].website=v; setFormData({...formData, website:v})}} placeholder="www.google.com" />
                      <InputField label="Company LinkedIn profile" value={emp.linkedin} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].linkedin=v; setFormData({...formData, linkedin:v})}} placeholder="www.linkedin.com/company/go" />
                    </div>
                    <InputField label="Additional employment notes" value={emp.notes} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].notes=v; setFormData({...formData, employments:n})}} type="textarea" subtext={`${(emp.notes || '').length}/200 characters`} />
                    
                    <div className="pt-8 mt-8 border-t border-slate-100">
                      <div className="flex items-center gap-2 mb-6">
                        <h5 className="font-bold text-slate-900">Employment reference</h5>
                        {emp.verified && <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-black uppercase tracking-wider"><svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>Reference is {emp.verified}</span>}
                      </div>
                      <p className="text-xs text-slate-500 mb-6 leading-relaxed">Provide the reference details of your supervisor or manager to confirm your employment. Ensure they have given consent to be contacted.</p>
                      <div className="grid grid-cols-2 gap-6">
                        <InputField label="First name" value={emp.refFirst} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].refFirst=v; setFormData({...formData, employments:n})}} />
                        <InputField label="Last name" value={emp.refLast} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].refLast=v; setFormData({...formData, employments:n})}} />
                        <InputField label="Phone number" value={emp.refPhone} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].refPhone=v; setFormData({...formData, employments:n})}} isPhone />
                        <InputField label="Work email" value={emp.refEmail} onChange={(v:any)=>{const n=[...formData.employments]; n[idx].refEmail=v; setFormData({...formData, employments:n})}} type="email" />
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
              <button onClick={addEmployment} className="w-full h-14 border-2 border-blue-600 text-blue-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-blue-50 transition-all">+ Additional employment</button>
            </Section>
          )}

          {step === 5 && (
            <Section title="Current Income" subTitle="Include all income that you receive on a regular basis.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                <Card title="Personal annual income" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" strokeWidth="2.5"/></svg>}>
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500 font-medium">Your total annual income as an individual, pre-tax.</p>
                    <InputField label="Personal annual income ($)" value={formData.personalIncome} onChange={(v:any)=>setFormData({...formData, personalIncome:v})} placeholder="$60,000" required info subtext={formData.personalIncome ? `Your annual amount equates to $${(parseInt(formData.personalIncome.replace(/\D/g, '') || '0') / 12).toLocaleString()} per month` : ""} />
                  </div>
                </Card>
                <Card title="Household annual income" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" strokeWidth="2"/></svg>}>
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500 font-medium">The combined income of everyone in your household, pre-tax.</p>
                    <InputField label="Household annual income ($)" value={formData.householdIncome} onChange={(v:any)=>setFormData({...formData, householdIncome:v})} placeholder="$120,000" required info subtext={formData.householdIncome ? `Combined annual amount equates to $${(parseInt(formData.householdIncome.replace(/\D/g, '') || '0') / 12).toLocaleString()} per month` : ""} />
                  </div>
                </Card>
              </div>

              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" strokeWidth="2"/></svg>
                  <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">Personal income sources</h4>
                </div>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">Include all income sources that contribute to your total personal income.</p>
                
                {formData.sources.map((src: any, idx: number) => (
                  <Card key={src.id} title={src.source || 'Income source'} collapsible>
                    <div className="space-y-6">
                      <InputField label="Source of income" value={src.source} onChange={(v:any)=>{const n=[...formData.sources]; n[idx].source=v; setFormData({...formData, sources:n})}} required placeholder="Google, Full time employment" subtext="e.g. Full time job, consulting, gig work" />
                      <InputField label="Amount (annually)" value={src.amount} onChange={(v:any)=>{const n=[...formData.sources]; n[idx].amount=v; setFormData({...formData, sources:n})}} required placeholder="$60,000" subtext={src.amount ? `Your annual amount equates to $${(parseInt(src.amount.replace(/\D/g, '') || '0') / 12).toLocaleString()} per month` : ""} />
                    </div>
                  </Card>
                ))}
                <button onClick={addIncomeSource} className="w-full h-14 border-2 border-blue-600 text-blue-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-blue-50 transition-all">+ Add another income source</button>
              </div>

              <div className="mt-12 pt-12 border-t border-slate-100 space-y-8">
                <div>
                  <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] mb-4">PROOF OF INCOME</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">Please upload 2-3 recent pay stubs along with an employment letter to verify your income. Submitting these documents will help us confirm your employment and improve your application's strength.</p>
                  <p className="text-sm font-black mt-2">PDF files preferred.</p>
                </div>

                <FileUploadDropzone 
                  description="Submit PDF, PNG or JPG files, up to 10MB" 
                  files={formData.files} 
                  onRemoveFile={(i: number)=>setFormData({...formData, files: formData.files.filter((_: any, idx: number)=>idx!==i)})}
                  onBrowse={handleBrowseFiles}
                  onTakePhoto={handleTakePhoto}
                />

                <div className="bg-slate-50 p-6 rounded-2xl space-y-4">
                  <p className="text-xs text-slate-500 font-medium">Note, when uploading proof of income documents, make sure the files are:</p>
                  <ul className="text-xs text-slate-600 font-bold space-y-2 ml-4 list-disc">
                    <li>Not password protected or corrupt</li>
                    <li>Clearly visible and legible</li>
                    <li>Clearly shows your full legal name</li>
                    <li>Clearly shows how much you earn and the pay period</li>
                    <li>Recent within the last 30 days (unless paid over a longer pay period)</li>
                  </ul>
                  <label className="flex items-center gap-3 cursor-pointer mt-6 pt-4 border-t border-slate-200/60">
                    <input type="checkbox" checked={formData.incomeAck} onChange={e=>setFormData({...formData, incomeAck: e.target.checked})} className="w-5 h-5 rounded border-slate-300 text-blue-600" />
                    <span className="text-xs font-bold text-slate-700">I acknowledge the above requirements for proof of income documents.</span>
                  </label>
                </div>
              </div>
            </Section>
          )}

          {step === 6 && (
            <Section title="Household Details" subTitle="Tell us about your guarantor, pets, and vehicles.">
              
              {/* Guarantor Card */}
              <Card title="Guarantor" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-7.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeWidth="2"/></svg>} collapsible>
                <div className="space-y-6 overflow-visible">
                  <RadioGroup label="Do you have a co-signer (guarantor)?" options={[{label:'Yes', value:'Yes'}, {label:'No', value:'No'}]} selected={formData.hasCosigner} onChange={(v:any)=>setFormData({...formData, hasCosigner:v})} />
                  {formData.hasCosigner === 'Yes' && (
                    <div className="mt-8 space-y-8 animate-in zoom-in-95 duration-500">
                      <div className="grid grid-cols-2 gap-8">
                        <InputField label="First name" value={formData.cosigner.first} onChange={(v:any)=>setFormData({...formData, cosigner:{...formData.cosigner, first:v}})} required />
                        <InputField label="Last name" value={formData.cosigner.last} onChange={(v:any)=>setFormData({...formData, cosigner:{...formData.cosigner, last:v}})} required />
                      </div>
                      <InputField label="Relationship to you" value={formData.cosigner.relation} onChange={(v:any)=>setFormData({...formData, cosigner:{...formData.cosigner, relation:v}})} required placeholder="relationship" subtext={`${(formData.cosigner.relation || '').length}/30 characters`} />
                      <div className="grid grid-cols-2 gap-8">
                        <InputField label="Email address" value={formData.cosigner.email} onChange={(v:any)=>setFormData({...formData, cosigner:{...formData.cosigner, email:v}})} type="email" />
                        <InputField label="Phone number" value={formData.cosigner.phone} onChange={(v:any)=>setFormData({...formData, cosigner:{...formData.cosigner, phone:v}})} isPhone />
                      </div>
                      <label className="flex items-center gap-3 cursor-pointer pt-6 border-t border-slate-50">
                        <input type="checkbox" checked={formData.cosigner.invite} onChange={e=>setFormData({...formData, cosigner:{...formData.cosigner, invite:e.target.checked}})} className="w-5 h-5 rounded border-slate-300 text-blue-600" />
                        <span className="text-sm font-bold text-slate-700">Send invite to complete another rental application</span>
                        <InfoIcon />
                      </label>
                    </div>
                  )}
                </div>
              </Card>

              {/* Pets Card */}
              <Card title="Pets" icon={<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M7 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM12 11c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z"/></svg>} collapsible>
                <div className="space-y-10 overflow-visible">
                  <InputField label="How many pets?" value={formData.petCount} onChange={handlePetCountChange} isSelect options={['No pets', '1 pet', '2 pets', '3+ pets']} required />
                  {formData.petCount !== 'No pets' && formData.pets.map((pet: any, idx: number) => (
                    <div key={pet.id} className="space-y-8 pt-10 border-t border-slate-100">
                      <p className="font-black text-slate-900 uppercase tracking-widest text-sm">Pet {idx + 1}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <InputField label="Type of animal" value={pet.type} onChange={(v:any)=>{const n=[...formData.pets]; n[idx].type=v; setFormData({...formData, pets:n})}} isSelect options={['Dog', 'Cat', 'Bird', 'Other']} required />
                        <InputField label="Breed" value={pet.breed} onChange={(v:any)=>{const n=[...formData.pets]; n[idx].breed=v; setFormData({...formData, pets:n})}} placeholder="French Bulldog" required />
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        <InputField label="Weight (lbs)" value={pet.weight} onChange={(v:any)=>{const n=[...formData.pets]; n[idx].weight=v; setFormData({...formData, pets:n})}} required placeholder="16" />
                        <InputField label="Age" value={pet.age} onChange={(v:any)=>{const n=[...formData.pets]; n[idx].age=v; setFormData({...formData, pets:n})}} placeholder="3" />
                        <InputField label="Sex" value={pet.sex} onChange={(v:any)=>{const n=[...formData.pets]; n[idx].sex=v; setFormData({...formData, pets:n})}} isSelect options={['Male', 'Female']} />
                        <InputField label="Fixed" value={pet.fixed} onChange={(v:any)=>{const n=[...formData.pets]; n[idx].fixed=v; setFormData({...formData, pets:n})}} isSelect options={['Yes', 'No']} />
                      </div>
                      <FileUploadDropzone label="Pet photo (optional)" description="Submit PDF, PNG, or JPG file, up to 10MB" onBrowse={handleBrowseFiles} onTakePhoto={handleTakePhoto} />
                    </div>
                  ))}
                </div>
              </Card>

              {/* Vehicles Card */}
              <Card title="Vehicles" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1" strokeWidth="2.5"/></svg>} collapsible>
                <div className="space-y-10 overflow-visible">
                  <InputField label="Number of vehicles?" value={formData.vehicleCount} onChange={handleVehicleCountChange} isSelect options={['No vehicles', '1 Vehicle', '2 Vehicles', '3+ Vehicles']} required />
                  {formData.vehicleCount !== 'No vehicles' && formData.vehicles.map((vh: any, idx: number) => (
                    <div key={vh.id} className="space-y-8 pt-10 border-t border-slate-100">
                      <p className="font-black text-slate-900 uppercase tracking-widest text-sm">Vehicle {idx + 1}</p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        <InputField label="Make" value={vh.make} onChange={(v:any)=>{const n=[...formData.vehicles]; n[idx].make=v; setFormData({...formData, vehicles:n})}} required placeholder="Honda" info />
                        <InputField label="Model" value={vh.model} onChange={(v:any)=>{const n=[...formData.vehicles]; n[idx].model=v; setFormData({...formData, vehicles:n})}} required placeholder="Civic" info />
                        <InputField label="Year" value={vh.year} onChange={(v:any)=>{const n=[...formData.vehicles]; n[idx].year=v; setFormData({...formData, vehicles:n})}} placeholder="2020" info />
                        <InputField label="License plate" value={vh.plate} onChange={(v:any)=>{const n=[...formData.vehicles]; n[idx].plate=v; setFormData({...formData, vehicles:n})}} placeholder="ABCD555" />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </Section>
          )}

          {step === 7 && (
            <Section title="Lifestyle Questions" subTitle="Tell us about your lifestyle preferences and habits.">
              {/* Lifestyle Habits Card */}
              <Card title="Disclosures & Habits" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeWidth="2"/></svg>} collapsible>
                <div className="space-y-12 overflow-visible">
                  
                  {/* High Visibility Critical Questions - Priority Ordered */}
                  <div className="space-y-12 p-10 bg-red-50/40 rounded-[2.5rem] border-2 border-red-200 shadow-lg shadow-red-50 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
                       <svg className="w-20 h-20 text-red-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
                    </div>
                    
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center text-red-600 shadow-sm">
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1-1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                      </div>
                      <div>
                        <h5 className="text-base font-black text-red-800 uppercase tracking-widest leading-none">Critical Background Check</h5>
                        <p className="text-[10px] font-bold text-red-500 uppercase tracking-[0.2em] mt-1">Full transparency required</p>
                      </div>
                    </div>
                    
                    <div className="space-y-12">
                      {/* 1. Eviction */}
                      <div className="space-y-6">
                        <RadioGroup label="Have you ever been evicted?" options={[{label:'Yes', value:'Yes'}, {label:'No', value:'No'}]} selected={formData.evicted} onChange={(v:any)=>setFormData({...formData, evicted:v})} />
                        {formData.evicted === 'Yes' && (
                          <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                            <div className="flex items-center gap-2">
                               <span className="bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-widest">Required Disclosure</span>
                               <span className="text-[10px] font-bold text-red-500 uppercase">Mandatory Detail</span>
                            </div>
                            <InputField label="Provide eviction context" value={formData.evictedReason} onChange={(v:any)=>setFormData({...formData, evictedReason:v})} type="textarea" placeholder="Please provide specific details regarding the eviction case..." />
                          </div>
                        )}
                      </div>

                      {/* 2. Refusal to pay */}
                      <div className="space-y-6">
                        <RadioGroup label="Have you ever refused to pay rent?" options={[{label:'Yes', value:'Yes'}, {label:'No', value:'No'}]} selected={formData.refusedPay} onChange={(v:any)=>setFormData({...formData, refusedPay:v})} />
                        {formData.refusedPay === 'Yes' && (
                          <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                            <div className="flex items-center gap-2">
                               <span className="bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-widest">Required Disclosure</span>
                               <span className="text-[10px] font-bold text-red-500 uppercase">Mandatory Detail</span>
                            </div>
                            <InputField label="Provide payment refusal context" value={formData.refusedPayReason} onChange={(v:any)=>setFormData({...formData, refusedPayReason:v})} type="textarea" placeholder="Please provide specific details regarding the rent dispute..." />
                          </div>
                        )}
                      </div>

                      {/* 3. Criminal Record */}
                      <div className="space-y-6">
                        <RadioGroup label="Do you have a criminal record?" options={[{label:'Yes', value:'Yes'}, {label:'No', value:'No'}]} selected={formData.criminal} onChange={(v:any)=>setFormData({...formData, criminal:v})} />
                        {formData.criminal === 'Yes' && (
                          <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                            <div className="flex items-center gap-2">
                               <span className="bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-widest">Required Disclosure</span>
                               <span className="text-[10px] font-bold text-red-500 uppercase">Mandatory Detail</span>
                            </div>
                            <InputField label="Provide criminal record context" value={formData.criminalReason} onChange={(v:any)=>setFormData({...formData, criminalReason:v})} type="textarea" placeholder="Please provide specific details regarding any records..." />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-12 pt-6">
                    <RadioGroup label="Do you smoke or vape?" options={[{label:'Yes', value:'Yes'}, {label:'No', value:'No'}]} selected={formData.smoke} onChange={(v:any)=>setFormData({...formData, smoke:v})} />
                    <RadioGroup label="Have you given notice to your landlord?" options={[{label:'Yes', value:'Yes'}, {label:'No', value:'No'}]} selected={formData.notice} onChange={(v:any)=>setFormData({...formData, notice:v})} />
                    <InputField label="Additional lifestyle notes" value={formData.briefDesc} onChange={(v:any)=>setFormData({...formData, briefDesc:v})} type="textarea" subtext={`${(formData.briefDesc || '').length}/254 characters`} />
                  </div>
                </div>
              </Card>
            </Section>
          )}

          {step === 8 && (
            <Section title="Finalize Application" subTitle="Review and share any final thoughts with the landlord.">
              <Card title="Personal message to the landlord">
                <p className="text-sm text-slate-500 mb-6 leading-relaxed">Provide any additional information you want to share with the landlord.</p>
                <InputField label="Personal message" value={formData.message} onChange={(v:any)=>setFormData({...formData, message:v})} type="textarea" placeholder="Hi, I have a great track record with rentals..." />
              </Card>

              <div className="bg-white border border-slate-200 rounded-3xl p-10 mt-10 space-y-6">
                <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">Additional files</h4>
                <p className="text-sm text-slate-500 leading-relaxed">Upload any other relevant documents like work permits, letters of reference from previous landlords etc.</p>
                <FileUploadDropzone 
                  description="Submit PDF, PNG or JPG files, up to 10MB" 
                  files={formData.files} 
                  onRemoveFile={(i: number)=>setFormData({...formData, files: formData.files.filter((_: any, idx: number)=>idx!==i)})}
                  onBrowse={handleBrowseFiles}
                  onTakePhoto={handleTakePhoto}
                />
              </div>

              <div className="p-24 text-center mt-12 bg-slate-50 border-4 border-dashed border-slate-200 rounded-[4rem]">
                <div className="w-24 h-24 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-blue-50">
                  <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <h4 className="text-3xl font-black text-slate-900 tracking-tight">Application Complete</h4>
                <p className="text-slate-500 mt-3 font-medium text-lg max-w-md mx-auto">Ready to submit your secure dossier to {property.address.split(',')[0]}.</p>
              </div>
            </Section>
          )}

          <div className="flex-1" />
          <div className="mt-16 flex items-center justify-between pt-10 border-t border-slate-100">
            <button onClick={step === 1 ? onCancel : prevStep} className="px-10 py-4 text-xs font-black text-slate-400 hover:text-slate-900 uppercase tracking-widest transition-all">{step === 1 ? 'Discard' : 'Go Back'}</button>
            <button 
              onClick={nextStep} 
              disabled={(step === 1 && (!formData.consent || !formData.email || !primaryEmailValid || !primaryPhoneValid)) || (step === 5 && !formData.incomeAck) || isSubmittingToAWS} 
              className={`h-16 px-12 bg-blue-600 text-white font-black text-sm rounded-2xl shadow-2xl shadow-blue-100 hover:bg-blue-700 transition-all uppercase tracking-[0.2em] disabled:opacity-30 ${step === totalSteps ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-100' : ''}`}
            >
              {isSubmittingToAWS ? 'Submitting...' : step === totalSteps ? 'Submit Now' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};