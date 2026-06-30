import {
  TeamDashboardData,
  ExecutiveDashboardData,
  Requisition,
  Candidate,
  Feedback,
} from '@/types';
import { getAuthHeaders } from './auth';

// API Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const API_TIMEOUT = 10000; // 10 seconds

// Error Types
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Request/Response Types
export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
  statusCode?: number;
}

interface FetchOptions extends RequestInit {
  timeout?: number;
}

// Core Fetch Wrapper
async function apiFetch<T>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const { timeout = API_TIMEOUT, ...fetchOptions } = options;

  const url = `${API_BASE_URL}${endpoint}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...fetchOptions.headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(
        errorData.message || `HTTP ${response.status}`,
        response.status
      );
    }

    const data = await response.json();
    return data as T;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      throw new ApiError('Network error. Check your connection.', undefined, error as Error);
    }

    throw new ApiError(
      error instanceof Error ? error.message : 'Unknown error occurred',
      undefined,
      error instanceof Error ? error : new Error(String(error))
    );
  }
}

// Dashboard APIs
export const dashboardAPI = {
  // Get team dashboard data
  getTeamDashboard: async (teamId: string): Promise<TeamDashboardData> => {
    return apiFetch<TeamDashboardData>(`/dashboards/team/${teamId}`);
  },

  // Get executive dashboard data
  getExecutiveDashboard: async (): Promise<ExecutiveDashboardData> => {
    return apiFetch<ExecutiveDashboardData>('/dashboards/executive');
  },
};

// Requisition APIs
export const requisitionAPI = {
  // Get requisition by ID
  getRequisition: async (id: string): Promise<Requisition> => {
    return apiFetch<Requisition>(`/requisitions/${id}`);
  },

  // Create new requisition
  createRequisition: async (data: {
    jobTitle: string;
    department: string;
    level: string;
    urgency: 'low' | 'medium' | 'high' | 'critical';
    hiringManagerId: string;
    description?: string;
  }): Promise<Requisition> => {
    return apiFetch<Requisition>('/requisitions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // List all requisitions
  listRequisitions: async (): Promise<Requisition[]> => {
    return apiFetch<Requisition[]>('/requisitions');
  },

  // Update requisition
  updateRequisition: async (
    id: string,
    data: Partial<Requisition>
  ): Promise<Requisition> => {
    return apiFetch<Requisition>(`/requisitions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};

// Candidate APIs
export const candidateAPI = {
  // Get candidate by ID
  getCandidate: async (id: string): Promise<Candidate> => {
    return apiFetch<Candidate>(`/candidates/${id}`);
  },

  // Create new candidate
  createCandidate: async (data: {
    requisitionId: string;
    name: string;
    email: string;
    phone?: string;
    stage: Candidate['stage'];
  }): Promise<Candidate> => {
    return apiFetch<Candidate>('/candidates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Get candidates by requisition
  getCandidatesByRequisition: async (requisitionId: string): Promise<Candidate[]> => {
    return apiFetch<Candidate[]>(`/requisitions/${requisitionId}/candidates`);
  },

  // Update candidate
  updateCandidate: async (id: string, data: Partial<Candidate>): Promise<Candidate> => {
    return apiFetch<Candidate>(`/candidates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};

// Feedback APIs
export const feedbackAPI = {
  // Create feedback
  createFeedback: async (data: {
    candidateId: string;
    reviewerId: string;
    score: number;
    comment: string;
  }): Promise<Feedback> => {
    return apiFetch<Feedback>('/feedback', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Get feedback by candidate
  getFeedbackByCandidate: async (candidateId: string): Promise<Feedback[]> => {
    return apiFetch<Feedback[]>(`/candidates/${candidateId}/feedback`);
  },
};

// Health Check
export const healthAPI = {
  check: async (): Promise<{ status: 'ok' | 'error' }> => {
    try {
      return await apiFetch<{ status: 'ok' | 'error' }>('/health');
    } catch {
      return { status: 'error' };
    }
  },
};

// Export all APIs individually (no default export)
export { dashboardAPI, requisitionAPI, candidateAPI, feedbackAPI, healthAPI };
