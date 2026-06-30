'use client';

import { dashboardAPI } from '@/utils/api';
import { useApi } from './useApi';

export function useTeamDashboard(teamId: string) {
  return useApi(
    () => dashboardAPI.getTeamDashboard(teamId),
    `team-dashboard-${teamId}`,
    { cache: true, cacheTime: 5 * 60 * 1000 } // 5 minutes cache
  );
}

export function useExecutiveDashboard() {
  return useApi(
    () => dashboardAPI.getExecutiveDashboard(),
    'executive-dashboard',
    { cache: true, cacheTime: 5 * 60 * 1000 } // 5 minutes cache
  );
}
