'use client';

import { requisitionAPI, candidateAPI } from '@/utils/api';
import { useMutation } from './useApi';
import { Requisition, Candidate } from '@/types';

export function useCreateRequisition() {
  return useMutation<Requisition, {
    jobTitle: string;
    department: string;
    level: string;
    urgency: 'low' | 'medium' | 'high' | 'critical';
    hiringManagerId?: string;
    description?: string;
  }>(
    (data) => requisitionAPI.createRequisition(data)
  );
}

export function useCreateCandidate() {
  return useMutation<Candidate, {
    requisitionId: string;
    name: string;
    email: string;
    phone?: string;
    stage: Candidate['stage'];
  }>(
    (data) => candidateAPI.createCandidate(data)
  );
}
