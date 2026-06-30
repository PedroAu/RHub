import { tokenManager, userManager, authAPI } from '@/utils/auth';

global.fetch = jest.fn();

describe('Auth Utils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  describe('tokenManager', () => {
    it('should set and get token', () => {
      const token = 'test-token';
      tokenManager.set(token);
      expect(localStorage.setItem).toHaveBeenCalledWith('rhub_token', token);
    });

    it('should remove token', () => {
      tokenManager.remove();
      expect(localStorage.removeItem).toHaveBeenCalledWith('rhub_token');
    });

    it('should validate token expiration', () => {
      // Valid token (expires in future)
      const validToken = `header.${Buffer.from(
        JSON.stringify({ exp: Date.now() / 1000 + 3600 })
      ).toString('base64')}.signature`;

      (localStorage.getItem as jest.Mock).mockReturnValue(validToken);
      expect(tokenManager.isValid()).toBe(true);

      // Expired token
      const expiredToken = `header.${Buffer.from(
        JSON.stringify({ exp: Date.now() / 1000 - 3600 })
      ).toString('base64')}.signature`;

      (localStorage.getItem as jest.Mock).mockReturnValue(expiredToken);
      expect(tokenManager.isValid()).toBe(false);
    });
  });

  describe('userManager', () => {
    it('should set and get user', () => {
      const user = { id: '1', name: 'John', email: 'john@example.com', role: 'admin' as const };
      userManager.set(user);
      expect(localStorage.setItem).toHaveBeenCalledWith('rhub_user', JSON.stringify(user));
    });

    it('should remove user', () => {
      userManager.remove();
      expect(localStorage.removeItem).toHaveBeenCalledWith('rhub_user');
    });
  });

  describe('authAPI', () => {
    it('should login successfully', async () => {
      const mockResponse = {
        token: 'test-token',
        user: { id: '1', name: 'John', email: 'john@example.com', role: 'admin' as const },
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await authAPI.login({ email: 'john@example.com', password: 'password' });
      expect(result).toEqual(mockResponse);
      expect(localStorage.setItem).toHaveBeenCalled();
    });

    it('should handle login error', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'Invalid credentials' }),
      });

      await expect(
        authAPI.login({ email: 'john@example.com', password: 'wrong' })
      ).rejects.toThrow('Invalid credentials');
    });

    it('should logout and clear storage', () => {
      authAPI.logout();
      expect(localStorage.removeItem).toHaveBeenCalledWith('rhub_token');
      expect(localStorage.removeItem).toHaveBeenCalledWith('rhub_user');
    });
  });
});
