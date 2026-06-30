'use client';

import { useAuth } from '@/contexts/AuthContext';
import { User } from '@/types';

export function useAuthState() {
  const auth = useAuth();

  return {
    ...auth,
    hasRole: (role: User['role'] | User['role'][]): boolean => {
      if (!auth.user) return false;
      if (Array.isArray(role)) {
        return role.includes(auth.user.role);
      }
      return auth.user.role === role;
    },
    isAdmin: auth.user?.role === 'admin',
    isDirector: auth.user?.role === 'director',
    isHRManager: auth.user?.role === 'hr_manager',
    isCoordinator: auth.user?.role === 'coordinator',
  };
}
