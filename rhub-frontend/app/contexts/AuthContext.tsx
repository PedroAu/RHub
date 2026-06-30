'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@/types';
import { authAPI, userManager, tokenManager, AuthError, LoginCredentials } from '@/utils/auth';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: AuthError | null;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AuthError | null>(null);

  // Initialize auth state on mount
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Check if token exists and is valid
        if (!tokenManager.isValid()) {
          userManager.remove();
          setUser(null);
          setLoading(false);
          return;
        }

        // Try to get user from localStorage first
        const cachedUser = userManager.get();
        if (cachedUser) {
          setUser(cachedUser);
        }

        // Validate token with server
        try {
          await authAPI.me();
          const updatedUser = userManager.get();
          setUser(updatedUser);
        } catch {
          // Token invalid, clear everything
          tokenManager.remove();
          userManager.remove();
          setUser(null);
        }
      } catch (err) {
        console.error('Auth initialization failed:', err);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = async (credentials: LoginCredentials) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authAPI.login(credentials);
      setUser(response.user);
    } catch (err) {
      const authError = err instanceof AuthError ? err : new AuthError(String(err));
      setError(authError);
      throw authError;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    authAPI.logout();
    setUser(null);
    setError(null);
  };

  const refresh = async () => {
    try {
      setError(null);
      const response = await authAPI.refresh();
      setUser(response.user);
    } catch (err) {
      const authError = err instanceof AuthError ? err : new AuthError(String(err));
      setError(authError);
      setUser(null);
      throw authError;
    }
  };

  const clearError = () => {
    setError(null);
  };

  const value: AuthContextType = {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    login,
    logout,
    refresh,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
