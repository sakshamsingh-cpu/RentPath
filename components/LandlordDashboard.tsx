
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { LandlordProperty, TenantApplication } from '../types';
import { ApplicationReview } from './ApplicationReview';
import { PropertyForm, PRESET_IMAGES } from './PropertyForm';
import { apiService } from '../services/apiService';
import { storageService } from '../services/storageService';
import { isRemoteUrl, toPropertyImageUrl } from '../utils/media';

const sortPropertiesByIdDesc = (list: LandlordProperty[]) =>
  [...list].sort((a, b) => Number(b.id) - Number(a.id));

type FilterStatus = 'ALL' | 'ACTIVE' | 'LEASED';

export const LandlordDashboard: React.FC = () => {
  const [view, setView] = useState<'PROPERTIES' | 'REVIEW' | 'CREATE' | 'EDIT' | 'LEADS'>('PROPERTIES');
  const [properties, setProperties] = useState<LandlordProperty[]>([]);
  const [applications, setApplications] = useState<TenantApplication[]>([]);
  const [leadsPropertyFilter, setLeadsPropertyFilter] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<TenantApplication | null>(null);
  const [selectedProp, setSelectedProp] = useState<LandlordProperty | null>(null);
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [notification, setNotification] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [editForm, setEditForm] = useState<any | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [customEditImage, setCustomEditImage] = useState<string | null>(null);
  const fileEditRef = useRef<HTMLInputElement>(null);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesLoadError, setPropertiesLoadError] = useState<string | null>(null);
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setPropertiesLoading(true);
    setPropertiesLoadError(null);
    try {
      const [propsData, appsData] = await Promise.all([
        apiService.getProperties(),
        apiService.getApplications(),
      ]);
      const sorted = sortPropertiesByIdDesc(propsData);
      console.log('[LandlordDashboard] Loaded properties from API — count:', sorted.length, sorted);
      setProperties(sorted);
      setApplications(appsData);
    } catch (err) {
      console.error('[LandlordDashboard] Failed to load properties:', err);
      setProperties([]);
      setPropertiesLoadError(
        err instanceof Error ? err.message : 'Could not load properties. Is the API running?'
      );
    } finally {
      setPropertiesLoading(false);
    }
  }, []);

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editForm) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setCustomEditImage(base64String);
        setEditForm({ ...editForm, propertyImage: base64String, listingStyle: 'custom' });
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    // Keep landlord lead list fresh after tenant submissions.
    const interval = window.setInterval(() => {
      loadDashboardData();
    }, 10000);
    const onFocus = () => loadDashboardData();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadDashboardData]);

  useEffect(() => {
    console.log('[LandlordDashboard] properties state (render source):', properties);
  }, [properties]);

  const showNotification = useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const filteredProperties = useMemo(() => {
    let result = [...properties];
    if (filter === 'ACTIVE') result = result.filter(p => p.status === 'Active');
    else if (filter === 'LEASED') result = result.filter(p => p.status === 'Inactive' || p.status === 'Rented' || p.status === 'Archived');
    if (searchTerm.trim() !== '') {
      const term = searchTerm.toLowerCase();
      result = result.filter(p => p.address.toLowerCase().includes(term) || p.code.toLowerCase().includes(term));
    }
    return result;
  }, [filter, searchTerm, properties]);

  const stats = [
    { label: 'Portfolio Value', value: `$${(properties.reduce((acc, p) => acc + parseInt(p.monthlyRent.replace(/\D/g,'') || '0'), 0)).toLocaleString()}`, sub: 'Total Revenue', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2', color: 'bg-blue-50 text-blue-600' },
    { label: 'Active Leads', value: applications.length.toString(), sub: 'Awaiting review', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857', color: 'bg-emerald-50 text-emerald-600', action: () => { setView('LEADS'); setLeadsPropertyFilter(null); } },
    { label: 'Market Interest', value: 'High', sub: 'Last 7 days', icon: 'M9 12l2 2 4-4', color: 'bg-blue-50 text-blue-600' },
  ];

  const handleReviewApp = (prop: LandlordProperty) => {
    const propId = String(prop.id);
    const propApps = applications.filter(a => String(a.propertyId) === propId);
    if (propApps.length > 0) {
      setLeadsPropertyFilter(prop.id);
      setView('LEADS');
    } else {
      showNotification('No applications found for this property.');
    }
  };

  const handleEditProperty = (prop: LandlordProperty) => {
    if (prop.propertyImage.startsWith('data:') || isRemoteUrl(prop.propertyImage)) {
      setCustomEditImage(prop.propertyImage);
    } else {
      setCustomEditImage(null);
    }
    setEditForm({
      id: prop.id,
      propertyName: prop.propertyName || '',
      address: prop.address,
      mapLocation: prop.mapLocation || prop.address,
      monthlyRent: prop.monthlyRent.replace(/\D/g, ''),
      code: prop.code,
      amenities: prop.amenities.join(', '),
      landlordGreeting: prop.landlordGreeting || '',
      moveInDate: prop.moveInDate || '',
      listingStyle: prop.listingStyle || 'luxury',
      propertyImage: prop.propertyImage,
      status: prop.status,
      units: prop.units || []
    });
    setView('EDIT');
  };

  const handleSaveEdit = async () => {
    if (!editForm) return;
    setIsSaving(true);
    
    const originalProp = properties.find(p => p.id === editForm.id);
    if (!originalProp) {
      setIsSaving(false);
      return;
    }

    let resolvedPropertyImage = editForm.propertyImage;
    if (typeof resolvedPropertyImage === 'string' && resolvedPropertyImage.startsWith('data:')) {
      try {
        const blob = await fetch(resolvedPropertyImage).then((r) => r.blob());
        const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
        const file = new File([blob], `listing-edit-${editForm.id}.${ext}`, { type: blob.type || 'image/jpeg' });
        const uploaded = await storageService.uploadFile(file, 'properties', String(editForm.id || 'listing'));
        resolvedPropertyImage = uploaded.url;
      } catch (uploadErr: any) {
        showNotification(uploadErr?.message || 'Image upload failed. Please check Amplify configuration.');
        setIsSaving(false);
        return;
      }
    }

    const fullUpdatedProp: LandlordProperty = {
      ...originalProp,
      propertyName: editForm.propertyName,
      address: editForm.address,
      mapLocation: editForm.mapLocation,
      monthlyRent: `$${Number(editForm.monthlyRent).toLocaleString()}`,
      code: editForm.code,
      amenities: editForm.amenities.split(',').map((s: string) => s.trim()).filter((s: string) => s !== ''),
      landlordGreeting: editForm.landlordGreeting,
      moveInDate: editForm.moveInDate,
      listingStyle: editForm.listingStyle,
      propertyImage: resolvedPropertyImage,
      status: editForm.status,
      units: editForm.units
    };

    // Validate unique access code (excluding current property)
    const normalizedCode = fullUpdatedProp.code.toUpperCase().trim();
    const isDuplicate = properties.some(p => 
      p.code.toUpperCase() === normalizedCode && 
      String(p.id) !== String(fullUpdatedProp.id)
    );

    if (isDuplicate) {
      setIsSaving(false);
      showNotification(`Error: Access code "${normalizedCode}" is already in use.`);
      return;
    }

    const result = await apiService.updateProperty(editForm.id, fullUpdatedProp);

    if (!result.success) {
      showNotification(result.message || 'Could not update property.');
      setIsSaving(false);
      return;
    }

    console.log('[LandlordDashboard] PUT updateProperty success:', {
      id: editForm.id,
      sent: fullUpdatedProp,
      returned: result.property,
    });

    // Apply the server's returned property immediately (prevents any stale UI).
    if (result.property) {
      setProperties(prev => prev.map(p => (p.id === editForm.id ? result.property as LandlordProperty : p)));
    }

    // Then re-fetch the full portfolio from API to guarantee full sync.
    await loadDashboardData();
    setView('PROPERTIES');
    showNotification('Property updated successfully!');
    setIsSaving(false);
  };

  const handleSaveProperty = async (newProp: LandlordProperty) => {
    setIsPublishing(true);

    const result = await apiService.savePropertyToMySQL(newProp);

    if (!result.success || !result.property) {
      showNotification(result.message || 'Could not publish listing.');
      setIsPublishing(false);
      return;
    }

    await loadDashboardData();
    setView('PROPERTIES');
    showNotification(`Property ${result.property.code} listed successfully!`);
    setIsPublishing(false);
  };

  const handleDeleteProperty = useCallback(
    async (e: React.MouseEvent, id: string, code: string) => {
      e.preventDefault();
      e.stopPropagation();

      if (!id) {
        showNotification('Error: Property ID missing.');
        return;
      }

      const result = await apiService.deleteProperty(id);
      if (!result.success) {
        showNotification(result.message || 'Could not delete listing.');
        return;
      }

      await loadDashboardData();
      showNotification(`Listing ${code} deleted.`);
    },
    [showNotification, loadDashboardData]
  );

  const [confirmPopup, setConfirmPopup] = useState<{
    visible: boolean;
    newAppId: string;
    existingApp: TenantApplication | null;
    propertyId: string;
  }>({ visible: false, newAppId: '', existingApp: null, propertyId: '' });

  const handleUpdateApplicationStatus = async (status: 'Approved' | 'Rejected' | 'Review') => {
    if (!selectedApp) return;

    if (status === 'Approved') {
      if (selectedApp.status === 'Approved') {
        alert('This application is already approved.');
        return;
      }
      try {
        const check = await apiService.checkApprovedForProperty(selectedApp.propertyId);
        if (check.hasApproved && check.application && check.application.id !== selectedApp.id) {
          setConfirmPopup({
            visible: true,
            newAppId: selectedApp.id,
            existingApp: check.application,
            propertyId: selectedApp.propertyId,
          });
          return;
        }
      } catch { /* proceed */ }
    }

    await executeStatusUpdate(selectedApp.id, status);
  };

  const executeStatusUpdate = async (appId: string, status: string) => {
    try {
      const result = await apiService.updateApplication(appId, { status } as any);
      if (result.success) {
        showNotification(`Application ${status.toLowerCase()} successfully.`);
        setApplications(prev => prev.map(a => a.id === appId ? { ...a, status: status as any } : a));
        setView('LEADS');
      } else {
        showNotification('Failed to update application status.');
      }
    } catch (error) {
      showNotification('An error occurred.');
    }
  };

  const handleConfirmReplace = async () => {
    if (!confirmPopup.existingApp) return;
    await executeStatusUpdate(confirmPopup.existingApp.id, 'Review');
    await executeStatusUpdate(confirmPopup.newAppId, 'Approved');
    setConfirmPopup({ visible: false, newAppId: '', existingApp: null, propertyId: '' });
    await loadDashboardData();
  };

  const handleCancelReplace = () => {
    setConfirmPopup({ visible: false, newAppId: '', existingApp: null, propertyId: '' });
  };

  const handleDeleteApplication = async (app: TenantApplication) => {
    if (!window.confirm(`Delete application from "${app.fullName}"? This cannot be undone.`)) return;
    try {
      const result = await apiService.deleteApplication(app.id);
      if (result.success) {
        setApplications(prev => prev.filter(a => a.id !== app.id));
        showNotification('Application deleted.');
      } else {
        showNotification(result.message || 'Could not delete application.');
      }
    } catch {
      showNotification('An error occurred while deleting.');
    }
  };

  const handleBulkAction = async (status: string) => {
    if (selectedAppIds.size === 0) return;
    setBulkProcessing(true);
    try {
      const result = await apiService.bulkUpdateApplicationStatus(Array.from(selectedAppIds), status);
      if (result.success) {
        showNotification(result.message);
        setApplications(prev => prev.map(a => selectedAppIds.has(a.id) ? { ...a, status: status as any } : a));
        setSelectedAppIds(new Set());
      } else {
        showNotification(result.message || 'Bulk action failed.');
      }
    } catch { showNotification('An error occurred.'); }
    finally { setBulkProcessing(false); }
  };

  const handleToggleSelectApp = (id: string) => {
    setSelectedAppIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleArchiveProperty = async (prop: LandlordProperty, newStatus: string) => {
    const result = await apiService.archiveProperty(prop.id, newStatus);
    if (result.success) {
      if (result.property) {
        setProperties(prev => prev.map(p => p.id === prop.id ? result.property as LandlordProperty : p));
      }
      showNotification(result.message || `Property marked as ${newStatus}.`);
    } else {
      showNotification(result.message || 'Could not update property status.');
    }
  };

  if (view === 'CREATE') {
    return <PropertyForm onSave={handleSaveProperty} onCancel={() => setView('PROPERTIES')} existingCodes={properties.map(p => p.code)} />;
  }

  if (view === 'REVIEW' && selectedApp && selectedProp) {
    return (
      <>
        <ApplicationReview 
          application={selectedApp} 
          property={selectedProp} 
          onBack={() => setView('LEADS')}
          onMarkReviewed={handleUpdateApplicationStatus}
        />
        {confirmPopup.visible && confirmPopup.existingApp && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-300">
              <div className="bg-amber-50 px-8 py-6 border-b border-amber-100 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                </div>
                <div>
                  <h3 className="text-lg font-black text-amber-900">Already Has Approved Application</h3>
                  <p className="text-xs text-amber-600 font-medium">Only one approved application is allowed per property.</p>
                </div>
              </div>
              <div className="px-8 py-6">
                <p className="text-sm text-slate-700 leading-relaxed mb-4">
                  <strong>{confirmPopup.existingApp.fullName}</strong> is currently approved for this property.
                  To approve the new application, the existing approval will be moved to <strong>Review</strong> status.
                </p>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Currently Approved</p>
                  <p className="text-sm font-bold text-slate-800">{confirmPopup.existingApp.fullName} — {confirmPopup.existingApp.email}</p>
                </div>
              </div>
              <div className="px-8 py-5 bg-slate-50 border-t border-slate-100 flex gap-3">
                <button type="button" onClick={handleCancelReplace} className="flex-1 h-12 bg-white border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-all">Cancel</button>
                <button type="button" onClick={handleConfirmReplace} className="flex-[2] h-12 bg-amber-500 text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-amber-600 transition-all shadow-lg shadow-amber-100">Replace & Approve New</button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (view === 'EDIT' && editForm) {
    return (
      <div className="w-full max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 pb-20">
        <div className="bg-white rounded-[3rem] shadow-2xl border border-slate-200/60 overflow-hidden">
          <div className="p-12">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h2 className="text-4xl font-black text-slate-900 tracking-tight">Edit Property</h2>
                <p className="text-slate-500 font-medium mt-1">Update listing details for your asset.</p>
              </div>
              <button onClick={() => setView('PROPERTIES')}
                className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-all">
                <svg className="w-5 h-5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18L18 6M6 6l12 12" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="space-y-6">
              {/* Image Selection Section */}
              <div className="space-y-4 mb-8">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Listing Presentation Style</label>
                  <input 
                    type="file" 
                    ref={fileEditRef} 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handleEditFileChange} 
                  />
                  <button 
                    type="button" 
                    onClick={() => fileEditRef.current?.click()}
                    className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:text-blue-800 transition-colors flex items-center gap-1"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Replace Image
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                  {PRESET_IMAGES.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, propertyImage: img.sig, listingStyle: img.id })}
                      className={`relative aspect-square rounded-2xl overflow-hidden border-4 transition-all group ${
                        editForm.propertyImage === img.sig ? 'border-blue-600 scale-105 shadow-xl' : 'border-transparent opacity-60 grayscale hover:opacity-100 hover:grayscale-0'
                      }`}
                    >
                      <img src={img.thumb} className="w-full h-full object-cover" alt={img.label} />
                      <div className="absolute inset-x-0 bottom-0 bg-black/50 p-2 text-white text-[9px] font-bold text-center uppercase tracking-wider">
                        {img.label}
                      </div>
                    </button>
                  ))}
                  {customEditImage && (
                    <div className="relative group">
                      <button
                        type="button"
                        onClick={() => setEditForm({ ...editForm, propertyImage: customEditImage, listingStyle: 'custom' })}
                        className={`w-full aspect-square rounded-2xl overflow-hidden border-4 transition-all ${
                          editForm.propertyImage === customEditImage ? 'border-blue-600 scale-105 shadow-xl' : 'border-transparent opacity-60 grayscale hover:opacity-100 hover:grayscale-0'
                        }`}
                      >
                        <img src={customEditImage} className="w-full h-full object-cover" alt="Custom upload" />
                        <div className="absolute inset-x-0 bottom-0 bg-blue-600 p-2 text-white text-[9px] font-bold text-center uppercase tracking-wider">
                          Custom
                        </div>
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCustomEditImage(null);
                          if (editForm.propertyImage === customEditImage) {
                            setEditForm({ ...editForm, propertyImage: PRESET_IMAGES[0].sig, listingStyle: PRESET_IMAGES[0].id });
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Property Name (Optional)</label>
                  <input type="text" value={editForm.propertyName}
                    onChange={e => setEditForm({ ...editForm, propertyName: e.target.value })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Full Address</label>
                  <input type="text" value={editForm.address}
                    onChange={e => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Access Code</label>
                  <input type="text" value={editForm.code}
                    onChange={e => setEditForm({ ...editForm, code: e.target.value.toUpperCase() })}
                    className="w-full h-14 px-5 bg-slate-900 border border-slate-800 rounded-2xl font-black text-blue-400 focus:outline-none uppercase font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Monthly Rent ($)</label>
                  <input type="number" value={editForm.monthlyRent}
                    onChange={e => setEditForm({ ...editForm, monthlyRent: e.target.value })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Listing Style</label>
                  <select value={editForm.listingStyle}
                    onChange={e => setEditForm({ ...editForm, listingStyle: e.target.value })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500">
                    <option value="luxury">Luxury</option>
                    <option value="modern">Modern</option>
                    <option value="industrial">Industrial</option>
                    <option value="standard">Standard</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Google Maps Query</label>
                  <input type="text" value={editForm.mapLocation}
                    onChange={e => setEditForm({ ...editForm, mapLocation: e.target.value })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Status</label>
                  <select value={editForm.status}
                    onChange={e => setEditForm({ ...editForm, status: e.target.value as any })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500">
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Archived">Archived</option>
                    <option value="Rented">Rented</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Move-In Date</label>
                  <div className="relative flex items-center w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl transition-all focus-within:bg-white focus-within:border-blue-600 group">
                    {!editForm.moveInDate && (
                      <span className="absolute left-5 text-slate-300 font-bold pointer-events-none">
                        dd - mm -YYYY
                      </span>
                    )}
                    <input 
                      type="date"
                      className={`flex-1 bg-transparent outline-none font-bold text-slate-900 w-full h-full z-10 cursor-pointer 
                        [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer
                        ${!editForm.moveInDate ? 'opacity-0' : 'opacity-100'}`}
                      value={editForm.moveInDate}
                      onChange={e => setEditForm({ ...editForm, moveInDate: e.target.value })}
                    />
                    <svg className="w-5 h-5 text-slate-400 pointer-events-none shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Amenities (comma separated)</label>
                  <input type="text" value={editForm.amenities}
                    onChange={e => setEditForm({ ...editForm, amenities: e.target.value })}
                    className="w-full h-14 px-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-900 focus:outline-none focus:border-blue-500" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Welcome Message</label>
                  <textarea value={editForm.landlordGreeting}
                    onChange={e => setEditForm({ ...editForm, landlordGreeting: e.target.value })}
                    rows={2}
                    className="w-full p-5 bg-slate-50 border border-slate-200 rounded-2xl font-medium text-slate-900 focus:outline-none focus:border-blue-500 resize-none" />
                </div>
              </div>

              {/* Units Management in Edit View */}
              <div className="mt-10 pt-10 border-t border-slate-100">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-2xl font-black text-slate-900 tracking-tight">Units Management</h3>
                    <p className="text-slate-500 font-medium text-sm mt-1">Configure individual units for this asset.</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      const newUnit = {
                        unit_number: `Unit ${editForm.units.length + 1}`,
                        floor_number: 1,
                        bedrooms: 1,
                        bathrooms: 1,
                        area_sqft: 500,
                        monthly_rent: Number(editForm.monthlyRent) || 0,
                        available: true
                      };
                      setEditForm({ ...editForm, units: [...editForm.units, newUnit] });
                    }}
                    className="h-12 px-6 bg-blue-600 text-white font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4" strokeWidth="3" strokeLinecap="round" /></svg>
                    Add Unit
                  </button>
                </div>

                <div className="space-y-4">
                  {editForm.units.map((unit: any, index: number) => (
                    <div key={index} className="p-6 bg-slate-50 rounded-2xl border border-slate-100 relative group">
                      <button 
                        type="button"
                        onClick={() => {
                          const updatedUnits = editForm.units.filter((_: any, i: number) => i !== index);
                          setEditForm({ ...editForm, units: updatedUnits });
                        }}
                        className="absolute top-4 right-4 w-8 h-8 bg-white text-red-500 rounded-lg flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-sm opacity-0 group-hover:opacity-100"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="3" strokeLinecap="round" /></svg>
                      </button>

                      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                        <div>
                          <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Unit #</label>
                          <input type="text" value={unit.unit_number}
                            onChange={e => {
                              const updatedUnits = [...editForm.units];
                              updatedUnits[index] = { ...updatedUnits[index], unit_number: e.target.value };
                              setEditForm({ ...editForm, units: updatedUnits });
                            }}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 text-xs focus:outline-none focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Floor</label>
                          <input type="number" value={unit.floor_number}
                            onChange={e => {
                              const updatedUnits = [...editForm.units];
                              updatedUnits[index] = { ...updatedUnits[index], floor_number: Number(e.target.value) };
                              setEditForm({ ...editForm, units: updatedUnits });
                            }}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 text-xs focus:outline-none focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Beds</label>
                          <input type="number" value={unit.bedrooms}
                            onChange={e => {
                              const updatedUnits = [...editForm.units];
                              updatedUnits[index] = { ...updatedUnits[index], bedrooms: Number(e.target.value) };
                              setEditForm({ ...editForm, units: updatedUnits });
                            }}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 text-xs focus:outline-none focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Baths</label>
                          <input type="number" value={unit.bathrooms}
                            onChange={e => {
                              const updatedUnits = [...editForm.units];
                              updatedUnits[index] = { ...updatedUnits[index], bathrooms: Number(e.target.value) };
                              setEditForm({ ...editForm, units: updatedUnits });
                            }}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 text-xs focus:outline-none focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Rent ($)</label>
                          <input type="number" value={unit.monthly_rent}
                            onChange={e => {
                              const updatedUnits = [...editForm.units];
                              updatedUnits[index] = { ...updatedUnits[index], monthly_rent: Number(e.target.value) };
                              setEditForm({ ...editForm, units: updatedUnits });
                            }}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 text-xs focus:outline-none focus:border-blue-500" />
                        </div>
                        <div className="flex items-end pb-2">
                          <button 
                            type="button"
                            onClick={() => {
                              const updatedUnits = [...editForm.units];
                              updatedUnits[index] = { ...updatedUnits[index], available: !unit.available };
                              setEditForm({ ...editForm, units: updatedUnits });
                            }}
                            className={`flex items-center gap-2 px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${unit.available ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}
                          >
                            <div className={`w-1.5 h-1.5 rounded-full ${unit.available ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            {unit.available ? 'Available' : 'Occupied'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {editForm.units.length === 0 && (
                    <div className="text-center py-10 bg-white rounded-2xl border-2 border-dashed border-slate-100 text-slate-400 text-xs font-bold italic">
                      No individual units configured.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-4 pt-6">
                <button onClick={() => setView('PROPERTIES')}
                  className="h-14 flex-1 bg-white border border-slate-200 text-slate-400 font-black text-xs uppercase tracking-widest rounded-xl hover:text-slate-900 transition-all">
                  Cancel
                </button>
                <button onClick={handleSaveEdit} disabled={isSaving}
                  className="h-14 flex-[2] premium-gradient text-white font-black text-sm uppercase tracking-widest rounded-xl shadow-xl shadow-blue-100 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50">
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'LEADS') {
    const filteredApps = leadsPropertyFilter 
      ? applications.filter(a => String(a.propertyId) === String(leadsPropertyFilter))
      : applications;
    
    const filteredProperty = leadsPropertyFilter 
      ? properties.find(p => p.id === leadsPropertyFilter)
      : null;

    return (
      <div className="w-full max-w-6xl animate-in fade-in slide-in-from-bottom-6 duration-700">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">
              {filteredProperty ? 'Property Leads' : 'Active Leads'}
            </h1>
            <p className="text-slate-500 font-medium mt-1">
              {filteredProperty 
                ? `Managing ${filteredApps.length} applications for ${filteredProperty.propertyName || filteredProperty.address.split(',')[0]}`
                : 'Manage incoming applications across your portfolio.'}
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {selectedAppIds.size > 0 && (
              <>
                <button
                  onClick={() => handleBulkAction('Rejected')}
                  disabled={bulkProcessing}
                  className="h-12 px-6 bg-red-50 text-red-600 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-red-100 transition-all flex items-center gap-2 border border-red-200 disabled:opacity-50"
                >
                  Bulk Reject ({selectedAppIds.size})
                </button>
                <button
                  onClick={() => handleBulkAction('Review')}
                  disabled={bulkProcessing}
                  className="h-12 px-6 bg-amber-50 text-amber-600 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-amber-100 transition-all flex items-center gap-2 border border-amber-200 disabled:opacity-50"
                >
                  Bulk Review ({selectedAppIds.size})
                </button>
                <button
                  onClick={() => setSelectedAppIds(new Set())}
                  className="h-12 px-4 bg-slate-50 text-slate-500 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-all"
                >
                  Deselect
                </button>
              </>
            )}
            {leadsPropertyFilter && (
              <button 
                onClick={() => setLeadsPropertyFilter(null)}
                className="h-12 px-6 bg-blue-50 text-blue-600 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-blue-100 transition-all flex items-center gap-2"
              >
                Clear Filter
              </button>
            )}
            <button 
              onClick={() => {
                setView('PROPERTIES');
                setLeadsPropertyFilter(null);
                setSelectedAppIds(new Set());
              }}
              className="h-12 px-6 bg-slate-100 text-slate-600 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-slate-200 transition-all flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Back to Portfolio
            </button>
          </div>
        </div>

        {confirmPopup.visible && confirmPopup.existingApp && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-300">
              <div className="bg-amber-50 px-8 py-6 border-b border-amber-100 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                </div>
                <div>
                  <h3 className="text-lg font-black text-amber-900">Already Has Approved Application</h3>
                  <p className="text-xs text-amber-600 font-medium">Only one approved application is allowed per property.</p>
                </div>
              </div>
              <div className="px-8 py-6">
                <p className="text-sm text-slate-700 leading-relaxed mb-4">
                  <strong>{confirmPopup.existingApp.fullName}</strong> is currently approved for this property.
                  To approve the new application, the existing approval will be moved to <strong>Review</strong> status.
                </p>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Currently Approved</p>
                  <p className="text-sm font-bold text-slate-800">{confirmPopup.existingApp.fullName} — {confirmPopup.existingApp.email}</p>
                </div>
              </div>
              <div className="px-8 py-5 bg-slate-50 border-t border-slate-100 flex gap-3">
                <button
                  type="button"
                  onClick={handleCancelReplace}
                  className="flex-1 h-12 bg-white border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReplace}
                  className="flex-[2] h-12 bg-amber-500 text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-amber-600 transition-all shadow-lg shadow-amber-100"
                >
                  Replace & Approve New
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-[3rem] shadow-xl border border-slate-200/60 overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left min-w-[800px]">
              <thead>
                <tr className="bg-slate-50/30">
                  <th className="pl-6 pr-2 py-6 w-12">
                    <input
                      type="checkbox"
                      checked={filteredApps.length > 0 && filteredApps.every(a => selectedAppIds.has(a.id))}
                      onChange={() => {
                        if (filteredApps.every(a => selectedAppIds.has(a.id))) {
                          setSelectedAppIds(new Set());
                        } else {
                          setSelectedAppIds(new Set(filteredApps.map(a => a.id)));
                        }
                      }}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                    />
                  </th>
                  <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Applicant</th>
                  <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Property</th>
                  <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-center">Income</th>
                  <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-center">Status</th>
                  <th className="px-10 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredApps.map((app) => {
                  const property = properties.find(p => String(p.id) === String(app.propertyId));
                  return (
                    <tr key={app.id} className={`hover:bg-slate-50/50 transition-all duration-300 ${selectedAppIds.has(app.id) ? 'bg-blue-50/30' : ''}`}>
                      <td className="pl-6 pr-2 py-8 w-12">
                        <input
                          type="checkbox"
                          checked={selectedAppIds.has(app.id)}
                          onChange={() => handleToggleSelectApp(app.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-6 py-8">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black text-sm">
                            {app.fullName.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900">{app.fullName}</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{app.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-8">
                        <p className="text-xs font-bold text-slate-700">{property?.propertyName || property?.address.split(',')[0] || 'Unknown Property'}</p>
                        <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mt-0.5">{property?.code}</p>
                      </td>
                      <td className="px-6 py-8 text-center">
                        <p className="text-xs font-black text-slate-900">${(app.income / 12).toLocaleString()}/mo</p>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Verified</p>
                      </td>
                      <td className="px-6 py-8 text-center">
                        <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                          app.status === 'Approved' ? 'bg-emerald-50 text-emerald-600' : 
                          app.status === 'Rejected' ? 'bg-red-50 text-red-600' :
                          app.status === 'Review' ? 'bg-amber-50 text-amber-600' :
                          'bg-blue-50 text-blue-600'
                        }`}>
                          {app.status}
                        </span>
                      </td>
                      <td className="px-10 py-8 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button 
                            onClick={() => {
                              setSelectedApp(app);
                              setSelectedProp(property || null);
                              setView('REVIEW');
                            }}
                            className="h-10 px-6 bg-blue-600 text-white font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
                          >
                            Review
                          </button>
                          <button
                            onClick={() => handleDeleteApplication(app)}
                            className="h-10 px-4 bg-white border border-red-200 text-red-500 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-red-50 hover:border-red-300 transition-all"
                            title="Delete application"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredApps.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-10 py-20 text-center text-slate-400 font-bold italic">No applications found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'PROPERTIES' && propertiesLoading) {
    return (
      <div className="w-full max-w-6xl flex flex-col items-center justify-center min-h-[280px] gap-4 text-slate-500 font-bold">
        <div className="w-10 h-10 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
        <p>Loading portfolio from server…</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl animate-in fade-in slide-in-from-bottom-6 duration-700 relative">
      {notification && (
        <div className="fixed top-28 right-10 z-[60] animate-in slide-in-from-right-10 duration-500">
          <div className="bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-sm font-bold tracking-tight">{notification}</span>
          </div>
        </div>
      )}

      {propertiesLoadError && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <span className="font-bold flex-1">{propertiesLoadError}</span>
          <button
            type="button"
            onClick={() => loadDashboardData()}
            className="h-10 px-4 rounded-xl bg-amber-900 text-white text-xs font-black uppercase tracking-widest hover:bg-amber-800"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-10 gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">Portfolio Overview</h1>
          <p className="text-slate-500 font-medium mt-1">Real-time performance metrics for your assets.</p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <button 
            type="button" 
            disabled={isPublishing}
            className="flex-1 md:flex-none h-12 px-8 premium-gradient text-white font-bold text-xs uppercase tracking-widest rounded-xl shadow-lg shadow-blue-200 hover:scale-105 active:scale-95 transition-all flex items-center justify-center disabled:opacity-50" 
            onClick={() => setView('CREATE')}
          >
            {isPublishing ? 'Publishing...' : 'Add Listing'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        {stats.map((stat) => (
          <div 
            key={stat.label} 
            onClick={stat.action}
            className={`bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-200/60 flex flex-col gap-4 group hover:shadow-xl hover:shadow-slate-100 transition-all duration-300 relative overflow-hidden ${stat.action ? 'cursor-pointer' : ''}`}
          >
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-700">
              <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d={stat.icon} /></svg>
            </div>
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${stat.color} shadow-inner`}>
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={stat.icon} /></svg>
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{stat.label}</p>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-4xl font-black text-slate-900 tracking-tighter">{stat.value}</p>
              </div>
              <p className="text-xs text-slate-400 mt-2">{stat.sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-[3rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)] border border-slate-200/60 overflow-hidden">
        <div className="p-10 border-b border-slate-100 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
            <div className="relative w-full sm:w-80">
              <input 
                type="text" 
                placeholder="Search properties..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="h-12 pl-12 pr-6 bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold placeholder:text-slate-300 focus:bg-white focus:border-blue-300 outline-none transition-all w-full" 
              />
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" /></svg>
            </div>
          </div>
          <p className="text-xs font-bold text-slate-400">Showing {filteredProperties.length} verified listings</p>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead>
              <tr className="bg-slate-50/30">
                <th className="px-10 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Listing</th>
                <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-center">Status</th>
                <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-center">Applications</th>
                <th className="px-6 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-center">Code</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredProperties.map((property) => {
                const appCount = applications.filter(a => String(a.propertyId) === String(property.id)).length;
                return (
                <tr key={property.id} className="hover:bg-slate-50/50 transition-all duration-300 group">
                  <td className="px-10 py-8">
                    <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-2xl bg-slate-100 overflow-hidden shrink-0 border border-slate-100 shadow-sm">
                        <img 
                          src={toPropertyImageUrl(property.propertyImage)}
                          className="w-full h-full object-cover" 
                          alt="Property"
                          onError={(e) => {
                             (e.target as HTMLImageElement).src = `https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=200&q=80&sig=luxury-apartment-interior`;
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-black text-slate-900 truncate tracking-tight">
                          {property.propertyName && property.propertyName !== property.address 
                            ? property.propertyName 
                            : property.address.split(',')[0]}
                        </p>
                        <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest truncate">{property.address}</p>
                        <p className="text-[10px] font-black text-blue-600 mt-0.5 uppercase tracking-widest">{property.monthlyRent} / month</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-8 text-center">
                    <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                      property.status === 'Active' ? 'bg-emerald-50 text-emerald-600' :
                      property.status === 'Archived' ? 'bg-slate-100 text-slate-500' :
                      property.status === 'Rented' ? 'bg-amber-50 text-amber-600' :
                      'bg-slate-100 text-slate-500'
                    }`}>
                      {property.status}
                    </span>
                  </td>
                  <td className="px-6 py-8 text-center font-black text-slate-900">{appCount}</td>
                  <td className="px-6 py-8 text-center">
                    <span className="px-3 py-1 bg-slate-100 rounded-lg font-mono text-xs font-bold text-slate-600">{property.code}</span>
                  </td>
                  <td className="px-10 py-8 text-right">
                    <div className="flex items-center justify-end gap-2 flex-wrap">
                      <button 
                        type="button" 
                        onClick={() => handleEditProperty(property)} 
                        className="h-10 px-4 bg-emerald-50 text-emerald-700 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-emerald-600 hover:text-white transition-all shadow-sm"
                      >
                        Edit
                      </button>
                       <button 
                        type="button" 
                        onClick={() => handleReviewApp(property)} 
                        className="h-10 px-4 bg-blue-50 text-blue-700 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                       >
                        Manage
                      </button>
                      {property.status !== 'Archived' && property.status !== 'Rented' ? (
                        <div className="relative group/archive">
                          <button
                            type="button"
                            className="h-10 px-3 bg-slate-50 text-slate-500 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-all border border-slate-200"
                            title="Archive / Mark as Rented"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                          </button>
                          <div className="absolute right-0 top-full mt-1 z-50 hidden group-hover/archive:block bg-white border border-slate-200 rounded-xl shadow-2xl p-1 min-w-[140px]">
                            <button onClick={() => handleArchiveProperty(property, 'archived')} className="w-full px-4 py-2.5 text-left text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 rounded-lg transition-all">Archive</button>
                            <button onClick={() => handleArchiveProperty(property, 'rented')} className="w-full px-4 py-2.5 text-left text-[10px] font-black uppercase tracking-widest text-amber-600 hover:bg-amber-50 rounded-lg transition-all">Mark Rented</button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleArchiveProperty(property, 'active')}
                          className="h-10 px-3 bg-emerald-50 text-emerald-600 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-emerald-100 transition-all border border-emerald-200"
                          title="Reactivate"
                        >
                          Reactivate
                        </button>
                      )}
                      <button 
                        type="button"
                        onClick={(e) => handleDeleteProperty(e, property.id, property.code)} 
                        className="w-10 h-10 flex items-center justify-center bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-100"
                        title="Delete Property"
                      >
                        <svg className="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
              {filteredProperties.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-10 py-20 text-center text-slate-400 font-bold italic">No listings found in your portfolio.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
