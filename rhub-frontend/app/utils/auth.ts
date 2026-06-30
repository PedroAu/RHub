import { User } from '@/types';
import { ApiError } from './api';

const TOKEN_KEY = 'rhub_token';
const USER_KEY = 'rhub_user';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export class AuthError extends ApiError {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

// Token Management
export const tokenManager = {
  get: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  },

  set: (token: string): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(TOKEN_KEY, token);
  },

  remove: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(TOKEN_KEY);
  },

  isValid: (): boolean => {
    const token = tokenManager.get();
    if (!token) return false;

    try {
      const decoded = JSON.parse(atob(token.split('.')[1]));
      return decoded.exp > Date.now() / 1000;
    } catch {
      return false;
    }
  },
};

// User Management
export const userManager = {
  get: (): User | null => {
    if (typeof window === 'undefined') return null;
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  },

  set: (user: User): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  remove: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(USER_KEY);
  },
};

// Auth API
export const authAPI = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new AuthError(error.message || 'Login failed');
    }

    const data: AuthResponse = await response.json();
    tokenManager.set(data.token);
    userManager.set(data.user);
    return data;
  },

  logout: (): void => {
    tokenManager.remove();
    userManager.remove();
  },

  refresh: async (): Promise<AuthResponse> => {
    const token = tokenManager.get();
    if (!token) throw new AuthError('No token available');

    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      tokenManager.remove();
      userManager.remove();
      throw new AuthError('Token refresh failed');
    }

    const data: AuthResponse = await response.json();
    tokenManager.set(data.token);
    userManager.set(data.user);
    return data;
  },

  me: async (): Promise<User> => {
    const token = tokenManager.get();
    if (!token) throw new AuthError('Not authenticated');

    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new AuthError('Failed to fetch user');
    }

    const user: User = await response.json();
    userManager.set(user);
    return user;
  },
};

// Request interceptor for API calls
export function getAuthHeaders(): Record<string, string> {
  const token = tokenManager.get();
  return token ? { 'Authorization': `Bearer ${token}` } : {};
}
