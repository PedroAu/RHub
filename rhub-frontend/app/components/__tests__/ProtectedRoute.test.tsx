import React from 'react';
import { render, screen } from '@testing-library/react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AuthContext } from '@/contexts/AuthContext';

describe('ProtectedRoute', () => {
  it('should show loading state when loading', () => {
    const mockAuth = {
      user: null,
      loading: true,
      error: null,
      isAuthenticated: false,
      login: jest.fn(),
      logout: jest.fn(),
      refresh: jest.fn(),
      clearError: jest.fn(),
    };

    render(
      <AuthContext.Provider value={mockAuth}>
        <ProtectedRoute>Protected Content</ProtectedRoute>
      </AuthContext.Provider>
    );

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('should redirect to login when not authenticated', () => {
    const mockAuth = {
      user: null,
      loading: false,
      error: null,
      isAuthenticated: false,
      login: jest.fn(),
      logout: jest.fn(),
      refresh: jest.fn(),
      clearError: jest.fn(),
    };

    render(
      <AuthContext.Provider value={mockAuth}>
        <ProtectedRoute>Protected Content</ProtectedRoute>
      </AuthContext.Provider>
    );

    expect(screen.getByText(/must be logged in/i)).toBeInTheDocument();
  });

  it('should show content when authenticated', () => {
    const mockAuth = {
      user: { id: '1', name: 'John', email: 'john@example.com', role: 'admin' as const },
      loading: false,
      error: null,
      isAuthenticated: true,
      login: jest.fn(),
      logout: jest.fn(),
      refresh: jest.fn(),
      clearError: jest.fn(),
    };

    render(
      <AuthContext.Provider value={mockAuth}>
        <ProtectedRoute>Protected Content</ProtectedRoute>
      </AuthContext.Provider>
    );

    expect(screen.getByText(/protected content/i)).toBeInTheDocument();
  });

  it('should check role-based access', () => {
    const mockAuth = {
      user: { id: '1', name: 'John', email: 'john@example.com', role: 'coordinator' as const },
      loading: false,
      error: null,
      isAuthenticated: true,
      login: jest.fn(),
      logout: jest.fn(),
      refresh: jest.fn(),
      clearError: jest.fn(),
    };

    render(
      <AuthContext.Provider value={mockAuth}>
        <ProtectedRoute requiredRoles={['admin', 'director']}>
          Admin Only
        </ProtectedRoute>
      </AuthContext.Provider>
    );

    expect(screen.getByText(/don't have permission/i)).toBeInTheDocument();
  });
});
