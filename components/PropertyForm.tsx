
import React, { useState, useRef } from 'react';
import { LandlordProperty, Unit } from '../types';
import { storageService } from '../services/storageService';

interface PropertyFormProps {
  onSave: (property: LandlordProperty) => void | Promise<void>;
  onCancel: () => void;
  existingCodes: string[];
}

export const PRESET_IMAGES = [
  { id: 'luxury', label: 'Urban Penthouse', sig: 'penthouse-interior', thumb: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=300&q=80' },
  { id: 'modern', label: 'Modern Minimalist', sig: 'modern-living-room', thumb: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=80' },
  { id: 'industrial', label: 'Industrial Loft', sig: 'industrial-loft', thumb: 'https://images.unsplash.com/photo-1558603668-6570496b66f8?auto=format&fit=crop&w=300&q=80' },
  { id: 'standard', label: 'Cozy Townhouse', sig: 'townhouse-exterior', thumb: 'https://images.unsplash.com/photo-1480074568708-e7b720bb3f09?auto=format&fit=crop&w=300&q=80' },
];

export const PropertyForm: React.FC<PropertyFormProps> = ({ onSave, onCancel, existingCodes }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [customImageFile, setCustomImageFile] = useState<File | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [units, setUnits] = useState<Unit[]>([]);
  const [formData, setFormData] = useState({
    propertyName: '',
    address: '',
    monthlyRent: '',
    leaseDuration: '12 Months',
    moveInDate: '',
    landlordGreeting: '',
    code: '',
    amenitiesInput: '',
    mapLocation: '',
    propertyImage: 'penthouse-interior',
    listingStyle: 'luxury'
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setCustomImage(base64String);
        setCustomImageFile(file);
        setFormData({ ...formData, propertyImage: base64String, listingStyle: 'custom' });
      };
      reader.readAsDataURL(file);
    }
  };

  const addUnit = () => {
    setUnits([
      ...units,
      {
        unit_number: `Unit ${units.length + 1}`,
        floor_number: 1,
        bedrooms: 1,
        bathrooms: 1,
        area_sqft: 500,
        monthly_rent: Number(formData.monthlyRent.replace(/\D/g, '')) || 0,
        available: true
      }
    ]);
  };

  const removeUnit = (index: number) => {
    setUnits(units.filter((_, i) => i !== index));
  };

  const updateUnit = (index: number, field: keyof Unit, value: any) => {
    const updatedUnits = [...units];
    updatedUnits[index] = { ...updatedUnits[index], [field]: value };
    setUnits(updatedUnits);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate unique access code
    const normalizedCode = formData.code.toUpperCase().trim();
    if (existingCodes.some(c => c.toUpperCase() === normalizedCode)) {
      setError(`Access code "${normalizedCode}" is already in use. Please choose a unique code.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    let propertyImage = formData.propertyImage;
    if (formData.listingStyle === 'custom' && customImageFile) {
      try {
        setIsUploadingImage(true);
        const uploaded = await storageService.uploadFile(customImageFile, 'properties', normalizedCode || 'listing');
        propertyImage = uploaded.url;
      } catch (uploadErr: any) {
        setError(uploadErr?.message || 'Image upload failed. Please check Amplify configuration.');
        setIsUploadingImage(false);
        return;
      } finally {
        setIsUploadingImage(false);
      }
    }

    const newProperty: LandlordProperty = {
      id: Math.random().toString(36).substr(2, 9),
      propertyName: formData.propertyName,
      address: formData.address,
      monthlyRent: `$${formData.monthlyRent.replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`,
      leaseDuration: formData.leaseDuration,
      moveInDate: formData.moveInDate || 'Immediate',
      amenities: formData.amenitiesInput.split(',').map(s => s.trim()).filter(s => s !== ''),
      landlordGreeting: formData.landlordGreeting || 'Welcome to your potential new home.',
      propertyImage,
      listingStyle: formData.listingStyle,
      code: formData.code.toUpperCase() || `P-${Math.floor(Math.random() * 9000) + 1000}`,
      status: 'Active',
      applicationCount: 0,
      lastActivity: 'Just now',
      mapLocation: formData.mapLocation || formData.address,
      units: units
    };
    await onSave(newProperty);
  };

  return (
    <div className="w-full max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 pb-20">
      <div className="bg-white rounded-[3rem] shadow-2xl border border-slate-200/60 overflow-hidden">
        <div className="p-12 lg:p-16">
          <div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-4xl font-black text-slate-900 tracking-tight">List Property</h2>
              <p className="text-slate-500 font-medium mt-1">Initialize your executive asset listing.</p>
            </div>
            <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" /></svg>
            </div>
          </div>

          {error && (
            <div className="mb-8 p-6 bg-red-50 border-2 border-red-100 rounded-[2rem] flex items-center gap-4 animate-in slide-in-from-top-4 duration-500">
              <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center text-white shadow-lg shadow-red-100 shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </div>
              <p className="text-red-700 font-bold text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-12">
            
            {/* Image Selection Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Listing Presentation Style</label>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileChange} 
                />
                <button 
                  type="button" 
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:text-blue-800 transition-colors flex items-center gap-1"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  Upload from device
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {PRESET_IMAGES.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, propertyImage: img.sig, listingStyle: img.id })}
                    className={`relative aspect-square rounded-2xl overflow-hidden border-4 transition-all group ${
                      formData.propertyImage === img.sig ? 'border-blue-600 scale-105 shadow-xl' : 'border-transparent opacity-60 grayscale hover:opacity-100 hover:grayscale-0'
                    }`}
                  >
                    <img src={img.thumb} className="w-full h-full object-cover" alt={img.label} />
                    <div className="absolute inset-x-0 bottom-0 bg-black/50 p-2 text-white text-[9px] font-bold text-center uppercase tracking-wider">
                      {img.label}
                    </div>
                  </button>
                ))}
                {customImage && (
                  <div className="relative group">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, propertyImage: customImage, listingStyle: 'custom' })}
                      className={`w-full aspect-square rounded-2xl overflow-hidden border-4 transition-all ${
                        formData.propertyImage === customImage ? 'border-blue-600 scale-105 shadow-xl' : 'border-transparent opacity-60 grayscale hover:opacity-100 hover:grayscale-0'
                      }`}
                    >
                      <img src={customImage} className="w-full h-full object-cover" alt="Custom upload" />
                      <div className="absolute inset-x-0 bottom-0 bg-blue-600 p-2 text-white text-[9px] font-bold text-center uppercase tracking-wider">
                        Custom
                      </div>
                    </button>
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCustomImage(null);
                        setCustomImageFile(null);
                        if (formData.propertyImage === customImage) {
                          setFormData({ ...formData, propertyImage: PRESET_IMAGES[0].sig, listingStyle: PRESET_IMAGES[0].id });
                        }
                      }}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-red-600 transition-all z-10"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M6 18L18 6M6 6l12 12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Property Name & Address */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Property Name (Optional)</label>
                <input 
                  type="text"
                  placeholder="e.g., Sterling Heights"
                  className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-2xl text-lg font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all shadow-inner"
                  value={formData.propertyName}
                  onChange={e => setFormData({...formData, propertyName: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Full Property Address</label>
                <input 
                  required
                  type="text"
                  placeholder="e.g., 555 Fifth Ave, NY"
                  className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-2xl text-lg font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all shadow-inner"
                  value={formData.address}
                  onChange={e => setFormData({...formData, address: e.target.value})}
                />
              </div>
            </div>

            {/* Maps & Other */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Google Maps Location Query</label>
                <input 
                  type="text"
                  placeholder="Searchable name or address..."
                  className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-2xl text-lg font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all shadow-inner"
                  value={formData.mapLocation}
                  onChange={e => setFormData({...formData, mapLocation: e.target.value})}
                />
                <p className="text-[9px] text-slate-400 px-1 italic">This query is used to fetch the map pin for tenants.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Monthly Rent (USD)</label>
                <div className="relative">
                  <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                  <input 
                    required
                    type="text"
                    placeholder="3,500"
                    className="w-full h-16 pl-12 pr-6 bg-slate-50 border border-slate-100 rounded-2xl text-lg font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all shadow-inner"
                    value={formData.monthlyRent}
                    onChange={e => setFormData({...formData, monthlyRent: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Access Code (Tenant Entry)</label>
                <input 
                  required
                  type="text"
                  placeholder="e.g., NYC-555"
                  className="w-full h-16 px-6 bg-slate-900 border border-slate-800 rounded-2xl text-lg font-black text-blue-400 focus:text-white outline-none transition-all shadow-inner uppercase font-mono"
                  value={formData.code}
                  onChange={e => setFormData({...formData, code: e.target.value.toUpperCase()})}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Move-In Date</label>
                <div className="relative flex items-center w-full h-16 bg-slate-50 border border-slate-100 rounded-2xl px-6 transition-all focus-within:bg-white focus-within:border-blue-600 group">
                  {!formData.moveInDate && (
                    <span className="absolute left-6 text-slate-300 font-bold pointer-events-none">
                      dd - mm -YYYY
                    </span>
                  )}
                  <input 
                    type="date"
                    className={`flex-1 bg-transparent outline-none font-bold text-slate-900 w-full h-full z-10 cursor-pointer 
                      [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer
                      ${!formData.moveInDate ? 'opacity-0' : 'opacity-100'}`}
                    value={formData.moveInDate}
                    onChange={e => setFormData({...formData, moveInDate: e.target.value})}
                  />
                  <svg className="w-5 h-5 text-slate-400 pointer-events-none shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Amenities (Comma separated)</label>
                <input 
                  type="text"
                  placeholder="Pool, Gym, Parking, WiFi..."
                  className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                  value={formData.amenitiesInput}
                  onChange={e => setFormData({...formData, amenitiesInput: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Welcome Message for Tenants</label>
              <textarea 
                rows={3}
                placeholder="A brief greeting for prospective applicants..."
                className="w-full p-6 bg-slate-50 border border-slate-100 rounded-2xl font-medium text-slate-600 focus:bg-white focus:border-blue-600 outline-none transition-all resize-none"
                value={formData.landlordGreeting}
                onChange={e => setFormData({...formData, landlordGreeting: e.target.value})}
              ></textarea>
            </div>

            {/* Units Section */}
            <div className="mt-12 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight">Units</h3>
                  <p className="text-slate-500 font-medium text-sm mt-1">Add individual units for this property.</p>
                </div>
                <button 
                  type="button"
                  onClick={addUnit}
                  className="h-12 px-8 bg-blue-600 text-white font-black text-xs uppercase tracking-widest rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4" strokeWidth="3" strokeLinecap="round" /></svg>
                  Add Unit
                </button>
              </div>

              {units.length === 0 ? (
                <div className="text-center py-16 bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
                  <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                    </svg>
                  </div>
                  <p className="text-slate-900 font-black">No units added yet.</p>
                  <p className="text-slate-400 text-sm mt-1">Click "Add Unit" to add units to this property.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {units.map((unit, index) => (
                    <div key={index} className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm relative group animate-in zoom-in-95 duration-300">
                      <button 
                        type="button"
                        onClick={() => removeUnit(index)}
                        className="absolute top-6 right-6 w-10 h-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-sm"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="3" strokeLinecap="round" /></svg>
                      </button>

                      <h4 className="text-xl font-black text-slate-900 mb-8">Unit {index + 1}</h4>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Unit Number</label>
                          <input 
                            type="text"
                            className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                            value={unit.unit_number}
                            onChange={e => updateUnit(index, 'unit_number', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Floor</label>
                          <input 
                            type="number"
                            className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                            value={unit.floor_number}
                            onChange={e => updateUnit(index, 'floor_number', Number(e.target.value))}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Bedrooms</label>
                          <input 
                            type="number"
                            className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                            value={unit.bedrooms}
                            onChange={e => updateUnit(index, 'bedrooms', Number(e.target.value))}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Bathrooms</label>
                          <input 
                            type="number"
                            className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                            value={unit.bathrooms}
                            onChange={e => updateUnit(index, 'bathrooms', Number(e.target.value))}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Area (SQFT)</label>
                          <input 
                            type="number"
                            className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                            value={unit.area_sqft}
                            onChange={e => updateUnit(index, 'area_sqft', Number(e.target.value))}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Rent ($)</label>
                          <input 
                            type="number"
                            className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 focus:bg-white focus:border-blue-600 outline-none transition-all"
                            value={unit.monthly_rent}
                            onChange={e => updateUnit(index, 'monthly_rent', Number(e.target.value))}
                          />
                        </div>
                      </div>

                      <div className="mt-6 flex items-center gap-3">
                        <button 
                          type="button"
                          onClick={() => updateUnit(index, 'available', !unit.available)}
                          className={`w-6 h-6 rounded flex items-center justify-center transition-all ${unit.available ? 'bg-blue-600 text-white' : 'bg-slate-200 text-transparent'}`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </button>
                        <span className="text-xs font-black text-slate-700 uppercase tracking-widest">Available</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-4 pt-6">
              <button 
                type="button"
                onClick={onCancel}
                className="h-16 flex-1 bg-white border border-slate-200 text-slate-400 font-black text-xs uppercase tracking-widest rounded-xl hover:text-slate-900 transition-all"
              >
                Cancel
              </button>
              <button 
                type="submit"
                disabled={isUploadingImage}
                className="h-16 flex-[2] premium-gradient text-white font-black text-sm uppercase tracking-widest rounded-xl shadow-xl shadow-blue-100 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                {isUploadingImage ? 'Uploading Image...' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};