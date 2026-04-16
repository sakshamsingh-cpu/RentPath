export interface LandlordUser {
  id: number;
  name: string;
  email: string;
  created_at?: string;
}

const TOKEN_KEY = 'rentpath_landlord_token';
const USER_KEY = 'rentpath_landlord_user';
const BASE_URL = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000') + '/api';

async function parseResponse(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}

export const landlordAuth = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  getUser(): LandlordUser | null {
    const value = localStorage.getItem(USER_KEY);
    if (!value) return null;
    try {
      return JSON.parse(value) as LandlordUser;
    } catch {
      return null;
    }
  },

  saveSession(token: string, user: LandlordUser) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  async register(name: string, email: string, password: string) {
    const response = await fetch(`${BASE_URL}/auth/register-landlord`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await parseResponse(response);
    this.saveSession(data.token, data.landlord);
    return data.landlord as LandlordUser;
  },

  async login(email: string, password: string) {
    const response = await fetch(`${BASE_URL}/auth/login-landlord`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await parseResponse(response);
    this.saveSession(data.token, data.landlord);
    return data.landlord as LandlordUser;
  },

  async validateToken() {
    const token = this.getToken();
    if (!token) return null;

    const response = await fetch(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await parseResponse(response);
    this.saveSession(token, data.landlord);
    return data.landlord as LandlordUser;
  }
};
