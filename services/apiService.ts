
import { LandlordProperty, TenantApplication, ApplicationNote } from "../types";

const backendBase = (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');
const API_BASE_URL = backendBase ? `${backendBase}/api` : '/api';

export const apiService = {
  /**
   * Fetches all properties from the backend (MySQL). No IndexedDB fallback.
   */
  async getProperties(): Promise<LandlordProperty[]> {
    const response = await fetch(`${API_BASE_URL}/properties`);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error('[apiService] GET /properties failed', response.status, data);
      throw new Error(
        typeof data === 'object' && data && 'message' in data && typeof (data as any).message === 'string'
          ? (data as any).message
          : 'Failed to fetch properties'
      );
    }

    if (!Array.isArray(data)) {
      console.error('[apiService] GET /properties: expected array, got', data);
      throw new Error('Invalid properties response from server');
    }

    console.log('[apiService] GET /properties OK — count:', data.length, data);
    return data;
  },

  /**
   * Fetches all applications
   */
  async getApplications(): Promise<TenantApplication[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications`);
      if (!response.ok) throw new Error('Backend unavailable');
      return await response.json();
    } catch (error) {
      console.warn('[apiService] getApplications failed:', error);
      return [];
    }
  },

  /**
   * Submits a new application
   */
  async submitApplication(application: Partial<TenantApplication>): Promise<{ success: boolean; message: string; application?: TenantApplication }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(application),
      });
      if (!response.ok) throw new Error('Backend unavailable');
      return await response.json();
    } catch (error) {
      console.error('Failed to submit application:', error);
      return { success: false, message: 'Submission failed.' };
    }
  },

  /**
   * Updates an existing application's status
   */
  async updateApplication(id: string, data: Partial<TenantApplication>): Promise<{ success: boolean; message: string; application?: TenantApplication }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Backend unavailable');
      return await response.json();
    } catch (error) {
      console.error('Failed to update application:', error);
      return { success: false, message: 'Update failed.' };
    }
  },

  async deleteApplication(id: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Backend unavailable');
      return await response.json();
    } catch (error) {
      console.error('Failed to delete application:', error);
      return { success: false, message: 'Delete failed.' };
    }
  },

  async checkApprovedForProperty(propertyId: string): Promise<{ hasApproved: boolean; application?: TenantApplication }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/approved-for-property/${propertyId}`);
      if (!response.ok) return { hasApproved: false };
      return await response.json();
    } catch {
      return { hasApproved: false };
    }
  },

  /**
   * Fetches a single property by its code (MySQL only).
   */
  async getPropertyByCode(code: string): Promise<LandlordProperty | null> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/properties/code/${encodeURIComponent(code.trim())}`
      );
      if (response.status === 404) {
        console.log('[apiService] getPropertyByCode — not found:', code);
        return null;
      }
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        console.warn('[apiService] getPropertyByCode HTTP', response.status, errBody);
        return null;
      }
      const data = await response.json();
      console.log('[apiService] getPropertyByCode OK:', code, data);
      return data as LandlordProperty;
    } catch (error) {
      console.error('[apiService] getPropertyByCode error:', error);
      return null;
    }
  },

  /**
   * Creates a property on the backend.
   */
  async savePropertyToMySQL(property: LandlordProperty): Promise<{
    success: boolean;
    message: string;
    property?: LandlordProperty;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/properties`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: property.address,
          propertyName: property.propertyName,
          mapLocation: property.mapLocation,
          monthlyRent: property.monthlyRent,
          code: property.code,
          moveInDate: property.moveInDate,
          amenities: property.amenities,
          landlordGreeting: property.landlordGreeting,
          listingStyle: property.listingStyle,
          propertyImage: property.propertyImage,
          units: property.units || [],
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error('[apiService] POST /properties failed', response.status, data);
        return {
          success: false,
          message:
            typeof data?.detail === 'string'
              ? data.detail
              : typeof data?.message === 'string'
                ? data.message
                : 'Could not create property.',
        };
      }

      console.log('[apiService] POST /properties OK', data);
      if (data.success && data.property) {
        return { success: true, message: data.message || 'Saved.', property: data.property };
      }
      return { success: true, message: data.message || 'Saved.' };
    } catch (error) {
      console.error('[apiService] savePropertyToMySQL:', error);
      return {
        success: false,
        message: 'Server not available. Check that the API is running.',
      };
    }
  },

  /**
   * Updates an existing property
   */
  async updateProperty(
    id: string,
    property: Partial<LandlordProperty>
  ): Promise<{ success: boolean; message: string; property?: LandlordProperty }> {
    try {
      const response = await fetch(`${API_BASE_URL}/properties/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(property),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error('[apiService] PUT /properties failed', response.status, data);
        return {
          success: false,
          message:
            typeof data?.detail === 'string'
              ? data.detail
              : typeof data?.message === 'string'
                ? data.message
                : 'Could not update property.',
        };
      }

      console.log('[apiService] PUT /properties OK', data);
      return {
        success: !!data.success,
        message: data.message || 'Updated.',
        property: data.property,
      };
    } catch (error) {
      console.error('[apiService] updateProperty:', error);
      return {
        success: false,
        message: 'Server not available. Check that the API is running.',
      };
    }
  },

  // === Tenant status tracker ===
  async checkApplicationStatus(referenceId: string): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/status/${encodeURIComponent(referenceId.trim())}`);
      return await response.json();
    } catch {
      return { success: false, message: 'Could not connect to server.' };
    }
  },

  // === Landlord notes ===
  async getApplicationNotes(appId: string): Promise<ApplicationNote[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/${appId}/notes`);
      if (!response.ok) return [];
      return await response.json();
    } catch { return []; }
  },

  async addApplicationNote(appId: string, noteText: string, landlordId?: number): Promise<{ success: boolean; notes?: ApplicationNote[] }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/${appId}/notes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noteText, landlordId }),
      });
      return await response.json();
    } catch { return { success: false }; }
  },

  async deleteApplicationNote(appId: string, noteId: number): Promise<{ success: boolean }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/${appId}/notes/${noteId}`, { method: 'DELETE' });
      return await response.json();
    } catch { return { success: false }; }
  },

  // === Archive property ===
  async archiveProperty(id: string, property_status: string): Promise<{ success: boolean; message: string; property?: LandlordProperty }> {
    try {
      const response = await fetch(`${API_BASE_URL}/properties/${id}/archive`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ property_status }),
      });
      return await response.json();
    } catch { return { success: false, message: 'Server not available.' }; }
  },

  // === Bulk status update ===
  async bulkUpdateApplicationStatus(appIds: string[], status: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/applications/bulk-status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appIds, status }),
      });
      return await response.json();
    } catch { return { success: false, message: 'Bulk update failed.' }; }
  },

  /**
   * Deletes a property
   */
  async deleteProperty(id: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/properties/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error('[apiService] DELETE /properties failed', response.status, data);
        return {
          success: false,
          message:
            typeof data?.message === 'string' ? data.message : 'Could not delete property.',
        };
      }

      console.log('[apiService] DELETE /properties OK', id, data);
      return { success: !!data.success, message: data.message || 'Deleted.' };
    } catch (error) {
      console.error('[apiService] deleteProperty:', error);
      return {
        success: false,
        message: 'Server not available. Check that the API is running.',
      };
    }
  },
};
