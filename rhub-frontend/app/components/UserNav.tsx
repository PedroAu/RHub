'use client';

import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';

export function UserNav() {
  const { user, logout, isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  if (!isAuthenticated || !user) return null;

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const roleBadgeColor = {
    admin: 'bg-purple-100 text-purple-800',
    director: 'bg-blue-100 text-blue-800',
    hr_manager: 'bg-green-100 text-green-800',
    coordinator: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className="flex items-center gap-4">
      {/* Role Badge */}
      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${roleBadgeColor[user.role]}`}>
        {user.role.replace('_', ' ').toUpperCase()}
      </span>

      {/* User Dropdown */}
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
        >
          {user.avatar ? (
            <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-bold">
              {user.name.charAt(0)}
            </div>
          )}
          <span className="text-sm font-medium text-gray-700">{user.name}</span>
          <span className="text-gray-400">▼</span>
        </button>

        {/* Dropdown Menu */}
        {isOpen && (
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-2 z-50">
            <div className="px-4 py-2 border-b border-gray-200">
              <p className="text-sm font-semibold text-gray-900">{user.name}</p>
              <p className="text-xs text-gray-600">{user.email}</p>
            </div>
            <button
              onClick={() => {
                router.push('/profile');
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
            >
              👤 Profile Settings
            </button>
            <button
              onClick={() => {
                router.push('/change-password');
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
            >
              🔐 Change Password
            </button>
            <div className="border-t border-gray-200 mt-2 pt-2">
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                🚪 Logout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
