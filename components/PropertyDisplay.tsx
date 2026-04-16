import React, { useState } from 'react';
import { PropertyDetails, Unit } from '../types';
import { toPropertyImageUrl } from '../utils/media';

interface PropertyDisplayProps {
  details: PropertyDetails;
  onReset: () => void;
  onApply: (units?: Unit[]) => void;
  onBackToSearch?: () => void;
}

export const PropertyDisplay: React.FC<PropertyDisplayProps> = ({ details, onReset, onApply, onBackToSearch }) => {
  const [selectedUnits, setSelectedUnits] = useState<Unit[]>([]);
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(details.mapLocation || details.address)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  const imageUrl = toPropertyImageUrl(details.propertyImage);
  const headline = details.propertyName && details.propertyName !== details.address
    ? details.propertyName
    : details.address.split(',')[0];

  const selectedCount = selectedUnits.length;

  const UnitMetric: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-700">{value}</p>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-6">
      <div className="sticky top-24 z-40 rounded-3xl border border-slate-200 bg-white/90 p-3 shadow-xl backdrop-blur">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <button
            onClick={onBackToSearch || onReset}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-800"
              aria-label="Go back"
          >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-slate-900">{headline}</p>
              <p className="text-xs font-semibold text-blue-600">
                {details.monthlyRent} <span className="text-slate-400">/ month</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => onApply(selectedCount > 0 ? selectedUnits : undefined)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-xs font-bold uppercase tracking-widest text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:h-14 sm:px-7"
          >
            {selectedCount > 0 ? `Apply for ${selectedCount} unit${selectedCount > 1 ? 's' : ''}` : 'Start Application'}
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>
        </div>
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-1 xl:grid-cols-12">
          <div className="relative min-h-[340px] xl:col-span-7 xl:min-h-[520px]">
            <img src={imageUrl} alt="Property" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" />

            <div className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Verified Listing
            </div>

            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
              <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl">{headline}</h2>
              <p className="mt-1 max-w-2xl text-xs font-medium text-white/80 sm:text-sm">{details.address}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 backdrop-blur">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Lease Term</p>
                  <p className="text-sm font-semibold text-white">{details.leaseDuration}</p>
                </div>
                <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 backdrop-blur">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Available From</p>
                  <p className="text-sm font-semibold text-white">{details.moveInDate}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 xl:col-span-5 xl:border-l xl:border-t-0">
            <div className="border-b border-slate-100 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Location</p>
              <p className="mt-1 text-sm font-semibold text-slate-700">Neighborhood Map</p>
            </div>
            <div className="h-[320px] xl:h-[520px]">
              <iframe
                width="100%"
                height="100%"
                frameBorder="0"
                title="Property Location"
                style={{ border: 0 }}
                src={mapUrl}
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Amenities</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(details.amenities || []).length > 0 ? (
                details.amenities.map((amenity, idx) => (
                  <div key={idx} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    <span className="text-sm font-semibold text-slate-700">{amenity}</span>
                  </div>
                ))
              ) : (
                <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm font-medium text-slate-500">
                  Amenities are not listed for this property yet.
                </div>
              )}
            </div>
          </div>

          {details.units && details.units.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Available Units</p>
                <p className="text-xs font-semibold text-slate-500">
                  {selectedCount > 0 ? `${selectedCount} selected` : 'Select unit(s) to apply faster'}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {details.units.map((unit, idx) => {
                  const isSelected = selectedUnits.some((u) => u.unit_number === unit.unit_number);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (!unit.available) return;
                        if (isSelected) {
                          setSelectedUnits(selectedUnits.filter((u) => u.unit_number !== unit.unit_number));
                        } else {
                          setSelectedUnits([...selectedUnits, unit]);
                        }
                      }}
                      className={`rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        !unit.available
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-70'
                          : isSelected
                            ? 'border-blue-600 bg-blue-50 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                      }`}
                      disabled={!unit.available}
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <p className="text-lg font-bold text-slate-900">{unit.unit_number}</p>
                        <span
                          className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                            unit.available
                              ? isSelected
                                ? 'bg-blue-600 text-white'
                                : 'bg-emerald-600 text-white'
                              : 'bg-slate-300 text-slate-700'
                          }`}
                        >
                          {unit.available ? (isSelected ? 'Selected' : 'Available') : 'Occupied'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <UnitMetric label="Floor" value={String(unit.floor_number)} />
                        <UnitMetric label="Beds/Baths" value={`${unit.bedrooms} / ${unit.bathrooms}`} />
                        <UnitMetric label="Area" value={`${unit.area_sqft} sqft`} />
                        <UnitMetric label="Rent" value={`$${unit.monthly_rent.toLocaleString()}/mo`} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <aside className="xl:col-span-4">
          <div className="rounded-3xl border border-slate-200 bg-slate-900 p-6 text-white shadow-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-300">Landlord Message</p>
            <p className="mt-4 text-lg leading-relaxed text-slate-200">"{details.landlordGreeting}"</p>
            <div className="mt-8 border-t border-white/10 pt-6">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">RentPath Verified</p>
              <p className="mt-1 text-sm font-semibold text-white">Trusted listing and identity-checked manager</p>
            </div>
          </div>
        </aside>
      </section>
      <div className="pb-4 pt-2 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400">
          End-to-End Encryption Enabled
        </p>
      </div>
    </div>
  );
};