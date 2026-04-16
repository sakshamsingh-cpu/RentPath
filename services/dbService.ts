
import { LandlordProperty, Unit } from "../types";

const DB_NAME = 'rentpath_db';
const PROPERTIES_STORE = 'properties';
const UNITS_STORE = 'units';
const DB_VERSION = 1;

export const dbService = {
  openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(PROPERTIES_STORE)) {
          db.createObjectStore(PROPERTIES_STORE, { keyPath: 'property_id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(UNITS_STORE)) {
          db.createObjectStore(UNITS_STORE, { keyPath: 'unit_id', autoIncrement: true });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  /** Ensures IndexedDB object stores exist. Does not seed mock listings. */
  async initDB(): Promise<void> {
    await this.openDB();
  },

  async saveProperty(property: LandlordProperty): Promise<number> {
    const db = await this.openDB();
    const properties = await this.getAllProperties();
    
    // Check if property already exists in DB by code or id
    const existing = properties.find(p => 
      (p.id && p.id === property.id) || 
      (p.code && p.code.toUpperCase() === property.code.toUpperCase())
    );

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PROPERTIES_STORE, 'readwrite');
      const store = transaction.objectStore(PROPERTIES_STORE);
      
      const data = { ...property };
      if (existing && existing.property_id) {
        data.property_id = existing.property_id;
      }

      const request = store.put(data);

      request.onsuccess = () => resolve(request.result as number);
      request.onerror = () => reject(request.error);
    });
  },

  async getAllProperties(): Promise<LandlordProperty[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PROPERTIES_STORE, 'readonly');
      const store = transaction.objectStore(PROPERTIES_STORE);
      const request = store.getAll();

      request.onsuccess = () => {
        const results = request.result.map((item: any) => ({
          ...item,
          id: item.id || item.property_id?.toString() // Ensure 'id' exists for the app
        }));
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  },

  async getPropertyByCode(code: string): Promise<LandlordProperty | undefined> {
    const properties = await this.getAllProperties();
    return properties.find(p => p.code.toUpperCase() === code.toUpperCase());
  },

  async updateProperty(id: string, property: Partial<LandlordProperty>): Promise<void> {
    const db = await this.openDB();
    const properties = await this.getAllProperties();
    const existing = properties.find(p => p.id === id || p.property_id?.toString() === id);
    
    if (existing) {
      const updated = { ...existing, ...property };
      await this.saveProperty(updated);
    }
  },

  async deleteProperty(id: string): Promise<void> {
    const db = await this.openDB();
    const properties = await this.getAllProperties();
    const existing = properties.find(p => p.id === id || p.property_id?.toString() === id);
    
    if (existing && existing.property_id) {
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(PROPERTIES_STORE, 'readwrite');
        const store = transaction.objectStore(PROPERTIES_STORE);
        const request = store.delete(existing.property_id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    }
  }
};
