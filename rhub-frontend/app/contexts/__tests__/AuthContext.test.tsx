import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import * as authAPI from '@/utils/auth';

jest.mock('@/utils/auth');

const TestComponent = () => {
  const { user, isAuthenticated, login, logout, loading } = useAuth();

  if (loading) return <div>Loading...</div>;

  if (!isAuthenticated) {
    return (
      <div>
        <button
          onClick={() => login({ email: 'test@example.com', password: 'password' })}
        >
          Login
        </button>
      </div>
    );
  }

  return (
    <div>
      <p>Welcome {user?.name}</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
};

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should provide auth context', () => {
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('should login user', async () => {
    const mockUser = { id: '1', name: 'John', email: 'test@example.com', role: 'admin' as const };
    (authAPI.authAPI.login as jest.Mock).mockResolvedValue({
      token: 'test-token',
      user: mockUser,
    });
    (authAPI.userManager.get as jest.Mock).mockReturnValue(mockUser);

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(authAPI.authAPI.login).toHaveBeenCalled();
    });
  });

  it('should throw error if useAuth is used outside provider', () => {
    // Suppress console.error for this test
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(<TestComponent />);
    }).toThrow('useAuth must be used within AuthProvider');

    spy.mockRestore();
  });
});
