import type { CommercialProposalStatus } from '@rhub/shared';

export type ProposalStatus = CommercialProposalStatus;

export type IssuerProfile = {
  singleton_key: true;
  legal_name: string;
  tax_document: string;
  email: string;
  phone: string | null;
  address: Record<string, unknown>;
  updated_at: string;
  updated_by: string | null;
};

export type ProposalItemSnapshot = {
  item_id: string;
  offer_id: string;
  offer_name: string;
  offer_type: string;
  description: string | null;
  quantity: number;
  unit_value: number;
  total_value: number;
  delivery: null | {
    delivery_id: string;
    modality: string;
    start_date: string | null;
    end_date: string | null;
    location: string | null;
  };
};

export type ProposalSnapshot = {
  schema_version: 1;
  identifier: string;
  revision: number;
  template: { id: string; code: string; version: number; sha256: string };
  issue_date: string;
  valid_until: string;
  issuer: {
    legal_name: string;
    tax_document: string;
    email: string;
    phone: string | null;
    address: Record<string, unknown>;
  };
  client: {
    id: string;
    name: string;
    tax_document: string;
    state_registration: string | null;
    email: string | null;
    phone: string | null;
    address: Record<string, unknown>;
  };
  contact: { name: string; email: string | null; role: string | null };
  participant_count: number;
  scope: string;
  commercial_terms: string;
  items: ProposalItemSnapshot[];
  total_value: number;
};

export type CommercialProposal = {
  id: string;
  venda_id: string;
  template_version_id: string;
  public_identifier: string;
  revision: number;
  status: ProposalStatus;
  issue_date: string;
  valid_until: string;
  scope: string;
  commercial_terms: string;
  payload_snapshot: ProposalSnapshot | null;
  storage_path: string | null;
  pdf_sha256: string | null;
  pdf_size: number | null;
  generated_by: string;
  released_by: string | null;
  created_at: string;
  finalized_at: string | null;
  released_at: string | null;
  failure_code: string | null;
};

export type ProposalHistoryItem = Pick<
  CommercialProposal,
  | 'id'
  | 'venda_id'
  | 'public_identifier'
  | 'revision'
  | 'status'
  | 'issue_date'
  | 'valid_until'
  | 'template_version_id'
  | 'pdf_sha256'
  | 'pdf_size'
  | 'created_at'
  | 'finalized_at'
  | 'released_at'
>;
