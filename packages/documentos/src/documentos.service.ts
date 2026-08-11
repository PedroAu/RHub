import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { generateProposalPdf } from './pdf.ts';
import type {
  CommercialProposal,
  IssuerProfile,
  ProposalHistoryItem,
  ProposalItemSnapshot,
  ProposalSnapshot,
  ProposalStatus,
} from './types.ts';

const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}, 'invalid_date');
const requiredText = z.string().trim().min(1).max(8000);

export const ConfigureIssuerSchema = z.object({
  legal_name: z.string().trim().min(1).max(255),
  tax_document: z.string().transform((value) => value.replace(/\D/g, '')).refine((value) => value.length === 11 || value.length === 14),
  email: z.string().trim().email(),
  phone: z.string().trim().max(60).optional().transform((value) => value || null),
  address: z.record(z.string(), z.unknown()).default({}),
});

export const GenerateProposalSchema = z.object({
  venda_id: uuid,
  scope: requiredText,
  commercial_terms: requiredText,
  issue_date: date.optional(),
  validity_days: z.number().int().min(1).max(365).default(30),
});

export const ListProposalsSchema = z.object({
  venda_id: uuid.optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export const ReleaseProposalSchema = z.object({
  proposal_id: uuid,
  expected_sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export type ConfigureIssuerInput = z.input<typeof ConfigureIssuerSchema>;
export type GenerateProposalInput = z.input<typeof GenerateProposalSchema>;
export type ListProposalsInput = z.input<typeof ListProposalsSchema>;
export type ReleaseProposalInput = z.input<typeof ReleaseProposalSchema>;

export class DocumentDomainError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'DocumentDomainError';
  }
}

type ServiceOptions = { client: SupabaseClient };

function today() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number) {
  const value = new Date(`${isoDate}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function toNumber(value: unknown, field: string) {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) throw new DocumentDomainError(`invalid_numeric_field:${field}`);
  return number;
}

function singleData<T>(result: { data: unknown; error: { message?: string } | null }, code: string) {
  if (result.error || !result.data) throw new DocumentDomainError(code);
  return result.data as T;
}

export async function configureIssuer(input: ConfigureIssuerInput, options: ServiceOptions) {
  const validated = ConfigureIssuerSchema.parse(input);
  const { data, error } = await options.client
    .from('document_issuer_profile')
    .upsert({ singleton_key: true, ...validated }, { onConflict: 'singleton_key' })
    .select('*')
    .single();
  return singleData<IssuerProfile>({ data, error }, 'issuer_configuration_failed');
}

async function loadProposalSource(vendaId: string, client: SupabaseClient) {
  const saleResult = await client.from('venda').select('*').eq('id', vendaId).maybeSingle();
  const sale = singleData<Record<string, unknown>>(saleResult, 'sale_not_found');

  const [issuerResult, clientResult, itemsResult, participantsResult, templateResult] = await Promise.all([
    client.from('document_issuer_profile').select('*').eq('singleton_key', true).maybeSingle(),
    client.from('cliente').select('*').eq('id', String(sale.cliente_id)).maybeSingle(),
    client.from('item_venda').select('*').eq('venda_id', vendaId).order('created_at', { ascending: true }),
    client.from('participante').select('id', { count: 'exact', head: true }).eq('venda_id', vendaId),
    client.from('document_template_version').select('*').eq('code', 'proposta-comercial-adaptativa').eq('status', 'active').maybeSingle(),
  ]);
  const issuer = singleData<Record<string, unknown>>(issuerResult, 'issuer_not_configured');
  const customer = singleData<Record<string, unknown>>(clientResult, 'client_not_found');
  const template = singleData<Record<string, unknown>>(templateResult, 'proposal_template_not_found');
  if (itemsResult.error || !itemsResult.data?.length) throw new DocumentDomainError('proposal_requires_items');
  if (participantsResult.error) throw new DocumentDomainError('participant_count_failed');

  const offerIds = [...new Set(itemsResult.data.map((item) => String(item.oferta_id)))];
  const deliveryIds = [...new Set(itemsResult.data.map((item) => item.entrega_id).filter(Boolean).map(String))];
  const [offersResult, deliveriesResult] = await Promise.all([
    client.from('oferta').select('*').in('id', offerIds),
    deliveryIds.length > 0
      ? client.from('entrega').select('*').in('id', deliveryIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (offersResult.error || offersResult.data?.length !== offerIds.length) throw new DocumentDomainError('proposal_offer_load_failed');
  if (deliveriesResult.error) throw new DocumentDomainError('proposal_delivery_load_failed');

  return {
    sale,
    issuer,
    customer,
    rawItems: itemsResult.data,
    offers: new Map((offersResult.data ?? []).map((offer) => [String(offer.id), offer])),
    deliveries: new Map((deliveriesResult.data ?? []).map((delivery) => [String(delivery.id), delivery])),
    participantCount: participantsResult.count ?? 0,
    template,
  };
}

function buildSnapshot(
  source: Awaited<ReturnType<typeof loadProposalSource>>,
  proposal: CommercialProposal,
): ProposalSnapshot {
  const items: ProposalItemSnapshot[] = source.rawItems.map((item) => {
    const offer = source.offers.get(String(item.oferta_id));
    if (!offer) throw new DocumentDomainError('proposal_offer_missing');
    const delivery = item.entrega_id ? source.deliveries.get(String(item.entrega_id)) : null;
    const quantity = toNumber(item.quantidade, 'quantity');
    const unitValue = toNumber(item.valor, 'unit_value');
    return {
      item_id: String(item.id),
      offer_id: String(item.oferta_id),
      offer_name: String(offer.nome),
      offer_type: String(offer.tipo),
      description: typeof offer.descricao === 'string' ? offer.descricao : null,
      quantity,
      unit_value: unitValue,
      total_value: Math.round(unitValue * quantity * 100) / 100,
      delivery: delivery
        ? {
            delivery_id: String(delivery.id),
            modality: String(delivery.modalidade),
            start_date: typeof delivery.data_inicio === 'string' ? delivery.data_inicio : null,
            end_date: typeof delivery.data_fim === 'string' ? delivery.data_fim : null,
            location: typeof delivery.local === 'string' ? delivery.local : null,
          }
        : null,
    };
  });
  const contactName = typeof source.sale.responsavel_nome === 'string' ? source.sale.responsavel_nome.trim() : '';
  if (!contactName) throw new DocumentDomainError('proposal_requires_contact');

  return {
    schema_version: 1,
    identifier: proposal.public_identifier,
    revision: proposal.revision,
    template: {
      id: String(source.template.id),
      code: String(source.template.code),
      version: toNumber(source.template.version, 'template_version'),
      sha256: String(source.template.definition_sha256),
    },
    issue_date: proposal.issue_date,
    valid_until: proposal.valid_until,
    issuer: {
      legal_name: String(source.issuer.legal_name),
      tax_document: String(source.issuer.tax_document),
      email: String(source.issuer.email),
      phone: typeof source.issuer.phone === 'string' ? source.issuer.phone : null,
      address: (source.issuer.address ?? {}) as Record<string, unknown>,
    },
    client: {
      id: String(source.customer.id),
      name: String(source.customer.razao_social_ou_nome),
      tax_document: String(source.customer.documento),
      state_registration: typeof source.customer.inscricao_estadual === 'string' ? source.customer.inscricao_estadual : null,
      email: typeof source.customer.email === 'string' ? source.customer.email : null,
      phone: typeof source.customer.telefone === 'string' ? source.customer.telefone : null,
      address: (source.customer.endereco ?? {}) as Record<string, unknown>,
    },
    contact: {
      name: contactName,
      email: typeof source.sale.responsavel_email === 'string' ? source.sale.responsavel_email : null,
      role: typeof source.sale.responsavel_cargo === 'string' ? source.sale.responsavel_cargo : null,
    },
    participant_count: source.participantCount,
    scope: proposal.scope,
    commercial_terms: proposal.commercial_terms,
    items,
    total_value: Math.round(items.reduce((sum, item) => sum + item.total_value, 0) * 100) / 100,
  };
}

export async function generateProposal(input: GenerateProposalInput, options: ServiceOptions) {
  const validated = GenerateProposalSchema.parse(input);
  const issueDate = validated.issue_date ?? today();
  const validUntil = addDays(issueDate, validated.validity_days);
  const source = await loadProposalSource(validated.venda_id, options.client);
  const preparedResult = await options.client.rpc('prepare_commercial_proposal', {
    p_venda_id: validated.venda_id,
    p_issue_date: issueDate,
    p_valid_until: validUntil,
    p_scope: validated.scope,
    p_commercial_terms: validated.commercial_terms,
  });
  const proposal = singleData<CommercialProposal>(preparedResult, 'proposal_prepare_failed');
  const storagePath = `generated/proposals/${validated.venda_id}/${proposal.id}.pdf`;
  let uploaded = false;

  try {
    const snapshot = buildSnapshot(source, proposal);
    const pdf = generateProposalPdf(snapshot);
    const sha256 = createHash('sha256').update(pdf).digest('hex');
    const uploadResult = await options.client.storage.from('documentos-privados').upload(storagePath, pdf, {
      contentType: 'application/pdf',
      upsert: false,
    });
    if (uploadResult.error) throw new DocumentDomainError('proposal_pdf_upload_failed');
    uploaded = true;

    const finalizedResult = await options.client.rpc('finalize_commercial_proposal', {
      p_proposal_id: proposal.id,
      p_payload_snapshot: snapshot,
      p_storage_path: storagePath,
      p_pdf_sha256: sha256,
      p_pdf_size: pdf.byteLength,
    });
    return singleData<CommercialProposal>(finalizedResult, 'proposal_finalize_failed');
  } catch (error) {
    let failureCode = error instanceof DocumentDomainError ? error.code : 'proposal_generation_failed';
    if (uploaded) {
      const compensation = await options.client.storage.from('documentos-privados').remove([storagePath]);
      if (compensation.error) failureCode = 'proposal_storage_compensation_failed';
    }
    await options.client.rpc('fail_commercial_proposal', {
      p_proposal_id: proposal.id,
      p_failure_code: failureCode,
    });
    if (failureCode === 'proposal_storage_compensation_failed') {
      throw new DocumentDomainError(failureCode);
    }
    throw error;
  }
}

export async function listProposals(input: ListProposalsInput = {}, options: ServiceOptions) {
  const validated = ListProposalsSchema.parse(input);
  let query = options.client
    .from('commercial_proposal')
    .select('id,venda_id,public_identifier,revision,status,issue_date,valid_until,template_version_id,pdf_sha256,pdf_size,created_at,finalized_at,released_at')
    .limit(validated.limit);
  if (validated.venda_id) {
    query = query.eq('venda_id', validated.venda_id).order('revision', { ascending: false });
  } else {
    query = query.order('created_at', { ascending: false }).order('id', { ascending: false });
  }
  const { data, error } = await query;
  if (error) throw new DocumentDomainError('proposal_history_failed');
  return (data ?? []) as ProposalHistoryItem[];
}

export async function releaseProposal(input: ReleaseProposalInput, options: ServiceOptions) {
  const validated = ReleaseProposalSchema.parse(input);
  const result = await options.client.rpc('release_commercial_proposal', {
    p_proposal_id: validated.proposal_id,
    p_expected_sha256: validated.expected_sha256,
  });
  return singleData<CommercialProposal>(result, 'proposal_release_conflict');
}

async function getProposalStoragePath(proposalId: string, options: ServiceOptions) {
  const id = uuid.parse(proposalId);
  const result = await options.client.from('commercial_proposal').select('storage_path,status').eq('id', id).maybeSingle();
  const proposal = singleData<{ storage_path: string | null; status: ProposalStatus }>(result, 'proposal_not_found');
  if (!proposal.storage_path || !['draft', 'released'].includes(proposal.status)) {
    throw new DocumentDomainError('proposal_pdf_unavailable');
  }
  return proposal.storage_path;
}

export async function createProposalDownloadUrl(proposalId: string, options: ServiceOptions) {
  const storagePath = await getProposalStoragePath(proposalId, options);
  const signed = await options.client.storage.from('documentos-privados').createSignedUrl(storagePath, 600);
  if (signed.error || !signed.data?.signedUrl) throw new DocumentDomainError('proposal_download_failed');
  return signed.data.signedUrl;
}

export async function downloadProposal(proposalId: string, options: ServiceOptions) {
  const storagePath = await getProposalStoragePath(proposalId, options);
  const result = await options.client.storage.from('documentos-privados').download(storagePath);
  if (result.error || !result.data) throw new DocumentDomainError('proposal_download_failed');
  return new Uint8Array(await result.data.arrayBuffer());
}
