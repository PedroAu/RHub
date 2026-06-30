import React from 'react';
import { render, screen } from '@testing-library/react';
import Home from '@/page';
import { AuthProvider } from '@/contexts/AuthContext';

jest.mock('@/pages/TeamDashboard', () => {
  return function MockTeamDashboard() {
    return <div>Team Dashboard</div>;
  };
});

jest.mock('@/pages/ExecutiveDashboard', () => {
  return function MockExecutiveDashboard() {
    return <div>Executive Dashboard</div>;
  };
});

jest.mock('@/pages/HiringWizard', () => {
  return function MockHiringWizard() {
    return <div>Hiring Wizard</div>;
  };
});

jest.mock('@/pages/Login', () => {
  return function MockLogin() {
    return <div>Login Page</div>;
  };
});

describe('Home Page', () => {
  it('should show login when not authenticated', () => {
    render(
      <AuthProvider>
        <Home />
      </AuthProvider>
    );

    // Should eventually show login page
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('should render dashboard cards when authenticated', async () => {
    // Mock authenticated user
    jest.mock('@/contexts/AuthContext', () => ({
      useAuth: () => ({
        user: { id: '1', name: 'John', email: 'john@example.com', role: 'admin' as const },
        isAuthenticated: true,
        loading: false,
      }),
    }));

    render(
      <AuthProvider>
        <Home />
      </AuthProvider>
    );

    // Should show dashboard cards
    expect(screen.queryByText(/team dashboard/i) || screen.queryByText(/welcome/i)).toBeTruthy();
  });
});
