
export interface PropertyDetails {
  propertyName?: string;
  address: string;
  monthlyRent: string;
  leaseDuration: string;
  moveInDate: string;
  amenities: string[];
  landlordGreeting: string;
  propertyImage: string;
  listingStyle: string; // Style identifier for the listing (e.g., 'luxury', 'modern')
  mapLocation?: string; // Search query for Google Maps
  units?: Unit[];
}

export interface AuthUser {
  fullName: string;
  email: string;
  phone: string;
  address?: string;
  verifiedAt: string | null;
}

export interface TenantApplication {
  id: string;
  referenceId?: string;
  propertyId: string;
  landlordId?: string;
  fullName: string;
  email: string;
  phone: string;
  income: number;
  employer: string;
  jobTitle: string;
  ssnStatus: 'Verified' | 'Pending' | 'Error';
  rentalHistory: {
    address: string;
    duration: string;
    monthlyPayment: string;
  };
  documents: {
    name: string;
    type: string;
    status: 'Verified' | 'Pending';
    url?: string;
    key?: string;
  }[];
  submittedAt: string;
  status: 'Pending' | 'Review' | 'Approved' | 'Rejected';
  unitNumbers?: string[];
  formData?: any;
  aiRiskScore?: number | null;
  aiVerdict?: string | null;
  aiAnalysisSummary?: string | null;
  aiFlags?: string[] | Record<string, unknown> | null;
  /** Grounded address check from Gemini (residential vs commercial/PO Box; match to uploaded reports). */
  aiAddressVerification?: {
    is_real_residential: boolean;
    match_with_documents: boolean;
    details: string;
  } | null;
}

export interface ApplicationNote {
  note_id: number;
  app_id: string;
  landlord_id?: number;
  note_text: string;
  created_at: string;
}

export interface Unit {
  unit_id?: number;
  unit_number: string;
  floor_number: number;
  bedrooms: number;
  bathrooms: number;
  area_sqft: number;
  monthly_rent: number;
  available: boolean;
}

export interface LandlordProperty extends PropertyDetails {
  id: string;
  property_id?: number;
  code: string;
  status: 'Active' | 'Inactive' | 'Pending' | 'Archived' | 'Rented';
  applicationCount: number;
  lastActivity: string;
  units?: Unit[];
}

export enum AppState {
  IDLE = 'IDLE',
  AUTHORIZING = 'AUTHORIZING',
  LOADING = 'LOADING',
  PREVIEW = 'PREVIEW',
  APPLYING = 'APPLYING',
  SUBMITTED = 'SUBMITTED',
  ERROR = 'ERROR'
}

export enum UserRole {
  TENANT = 'TENANT',
  LANDLORD = 'LANDLORD'
}

export type ApplicationStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;