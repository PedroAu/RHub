import { ApiError, dashboardAPI, requisitionAPI } from '@/utils/api';

// Mock fetch
global.fetch = jest.fn();

describe('API Client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('ApiError', () => {
    it('should create error with message and status code', () => {
      const error = new ApiError('Test error', 404);
      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(404);
      expect(error.name).toBe('ApiError');
    });
  });

  describe('dashboardAPI', () => {
    it('should fetch team dashboard', async () => {
      const mockData = {
        teamId: 'team-001',
        teamName: 'Engineering',
        metrics: {
          headcount: { title: 'Headcount', value: 24 },
          openPositions: { title: 'Open Positions', value: 2 },
          retentionRisk: { title: 'Retention Risk', value: 1 },
        },
        alerts: [],
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockData,
      });

      const result = await dashboardAPI.getTeamDashboard('team-001');
      expect(result).toEqual(mockData);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/dashboards/team/team-001'),
        expect.any(Object)
      );
    });

    it('should fetch executive dashboard', async () => {
      const mockData = {
        metrics: { headcount: 245 },
        costs: { total: '$7.2M' },
        chartData: [],
        strategicItems: [],
        forecasts: {},
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockData,
      });

      const result = await dashboardAPI.getExecutiveDashboard();
      expect(result).toEqual(mockData);
    });
  });

  describe('requisitionAPI', () => {
    it('should create requisition', async () => {
      const mockRequisition = { id: 'req-001', title: 'Engineer' };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockRequisition,
      });

      const result = await requisitionAPI.createRequisition({
        jobTitle: 'Engineer',
        department: 'Engineering',
        level: 'Senior',
        urgency: 'high',
      });

      expect(result).toEqual(mockRequisition);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/requisitions'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('Error handling', () => {
    it('should throw ApiError on failed request', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      await expect(dashboardAPI.getTeamDashboard('team-001')).rejects.toThrow(
        ApiError
      );
    });

    it('should handle network errors', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(
        new TypeError('Network error')
      );

      await expect(dashboardAPI.getTeamDashboard('team-001')).rejects.toThrow();
    });
  });
});
