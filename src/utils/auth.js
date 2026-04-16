import { AUTH_API_BASE_URL, USE_MOCK_AUTH } from '../config/auth';

const TOKEN_KEY = 'token';
const USER_KEY = 'rentpath_landlord_user';

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function login(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (USE_MOCK_AUTH) {
    if (normalizedEmail === 'landlord@test.com' && password === '123456') {
      const fakeToken = `mock-jwt-${Date.now()}`;
      const user = {
        id: 1,
        name: 'Mock Landlord',
        email: 'landlord@test.com',
        created_at: new Date().toISOString()
      };
      saveSession(fakeToken, user);
      return { success: true, user };
    }

    return { success: false, message: 'Invalid mock credentials. Use landlord@test.com / 123456' };
  }

  try {
    const response = await fetch(`${AUTH_API_BASE_URL}/auth/login-landlord`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalizedEmail, password })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.message || 'Login failed. Please try again.' };
    }

    saveSession(data.token, data.landlord);
    return { success: true, user: data.landlord };
  } catch {
    return { success: false, message: 'Server not available. Try again later' };
  }
}

export async function register(name, email, password) {
  if (USE_MOCK_AUTH) {
    return { success: false, message: 'Register is disabled in mock mode. Use landlord@test.com / 123456' };
  }

  try {
    const response = await fetch(`${AUTH_API_BASE_URL}/auth/register-landlord`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.message || 'Registration failed. Please try again.' };
    }

    saveSession(data.token, data.landlord);
    return { success: true, user: data.landlord };
  } catch {
    return { success: false, message: 'Server not available. Try again later' };
  }
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function isAuthenticated() {
  return Boolean(getToken());
}

export function getCurrentUser() {
  return getStoredUser();
}

export async function validateSession() {
  const token = getToken();
  if (!token) return null;

  if (USE_MOCK_AUTH) {
    return getStoredUser();
  }

  try {
    const response = await fetch(`${AUTH_API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return null;

    saveSession(token, data.landlord);
    return data.landlord;
  } catch {
    return null;
  }
}
