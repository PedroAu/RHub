import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  ConfigureIssuerSchema,
  GenerateProposalSchema,
  generateProposalPdf,
  parseDocumentsCliArgs,
  runDocumentsCli,
  type ProposalSnapshot,
} from '../src/index.ts';

function sampleSnapshot(overrides: Partial<ProposalSnapshot> = {}): ProposalSnapshot {
  return {
    schema_version: 1,
    identifier: 'PROP-2026-000001-R01',
    revision: 1,
    template: {
      id: '123e4567-e89b-12d3-a456-426614174010',
      code: 'proposta-comercial-adaptativa',
      version: 1,
      sha256: 'a'.repeat(64),
    },
    issue_date: '2026-08-10',
    valid_until: '2026-09-09',
    issuer: {
      legal_name: 'RH Cursos Ltda.',
      tax_document: '12345678000199',
      email: 'contato@rhcursos.example',
      phone: '(11) 99999-9999',
      address: { cidade: 'São Paulo', estado: 'SP' },
    },
    client: {
      id: '123e4567-e89b-12d3-a456-426614174001',
      name: 'Órgão Público Exemplo',
      tax_document: '00394676000107',
      state_registration: null,
      email: 'compras@example.gov.br',
      phone: null,
      address: { cidade: 'Brasília', estado: 'DF' },
    },
    contact: { name: 'Responsável Exemplo', email: 'responsavel@example.gov.br', role: 'Gestor' },
    participant_count: 25,
    scope: 'Treinamento aplicado para a equipe de gestão de pessoas.',
    commercial_terms: 'Pagamento em parcela única após a realização.',
    items: [
      {
        item_id: '123e4567-e89b-12d3-a456-426614174002',
        offer_id: '123e4567-e89b-12d3-a456-426614174003',
        offer_name: 'Auditoria da Folha de Pagamento',
        offer_type: 'in_company',
        description: 'Treinamento corporativo',
        quantity: 1,
        unit_value: 12500,
        total_value: 12500,
        delivery: {
          delivery_id: '123e4567-e89b-12d3-a456-426614174004',
          modality: 'telepresencial',
          start_date: '2026-09-15',
          end_date: '2026-09-16',
          location: 'Plataforma privada',
        },
      },
    ],
    total_value: 12500,
    ...overrides,
  };
}

describe('document proposal schemas', () => {
  it('normalizes issuer tax document and defaults proposal validity', () => {
    const issuer = ConfigureIssuerSchema.parse({
      legal_name: 'RH Cursos Ltda.',
      tax_document: '12.345.678/0001-99',
      email: 'contato@example.com',
    });
    const proposal = GenerateProposalSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      scope: 'Escopo válido',
      commercial_terms: 'Condições válidas',
    });
    expect(issuer.tax_document).toBe('12345678000199');
    expect(proposal.validity_days).toBe(30);
  });

  it('rejects empty content, invalid identifiers and excessive validity', () => {
    expect(() => GenerateProposalSchema.parse({
      venda_id: 'not-a-uuid',
      scope: '',
      commercial_terms: '',
      validity_days: 366,
    })).toThrow();
    expect(() => GenerateProposalSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      scope: 'Escopo válido',
      commercial_terms: 'Condições válidas',
      issue_date: '2026-02-30',
    })).toThrow('invalid_date');
  });
});

describe('proposal PDF', () => {
  it('creates a deterministic valid PDF without participant names', () => {
    const first = generateProposalPdf(sampleSnapshot());
    const second = generateProposalPdf(sampleSnapshot());
    expect(first.subarray(0, 8).toString()).toBe('%PDF-1.7');
    expect(first.subarray(-6).toString()).toContain('%%EOF');
    expect(first.equals(second)).toBe(true);
    expect(createHash('sha256').update(first).digest('hex')).toHaveLength(64);
    expect(first.toString('latin1')).toContain('PROP-2026-000001-R01');
    expect(first.toString('latin1')).toContain('Treinamento corporativo');
    expect(first.toString('latin1')).toContain('12.500,00');
    expect(first.toString('latin1')).not.toContain('Nome de participante');
  });

  it('paginates long scope instead of clipping it', () => {
    const pdf = generateProposalPdf(sampleSnapshot({
      scope: Array.from({ length: 120 }, (_, index) => `atividade ${index + 1}`).join(' '),
      commercial_terms: Array.from({ length: 80 }, (_, index) => `condição ${index + 1}`).join(' '),
    }));
    expect(pdf.toString('latin1')).toContain('/Count 2');
    expect(pdf.byteLength).toBeGreaterThan(5000);
  });
});

describe('documents CLI', () => {
  it('parses equals syntax and rejects unknown flags', async () => {
    expect(parseDocumentsCliArgs(['propostas-listar', '--limite=20'])).toEqual({
      command: 'propostas-listar',
      flags: { limite: '20' },
    });

    await expect(runDocumentsCli(['propostas-listar', '--segredo', 'x'], {
      client: {} as never,
      operations: {} as never,
    })).rejects.toThrow('opcao_desconhecida:segredo');
  });

  it('sanitizes proposal output and requires an explicit review hash', async () => {
    const write = vi.fn();
    const releaseProposal = vi.fn(async () => ({
      id: '123e4567-e89b-12d3-a456-426614174000',
      status: 'released',
      public_identifier: 'PROP-2026-000001-R01',
      scope: 'sensitive scope',
      commercial_terms: 'sensitive terms',
      payload_snapshot: { client: 'sensitive' },
      storage_path: 'private/path.pdf',
    }));
    await runDocumentsCli([
      'proposta-liberar',
      '--id', '123e4567-e89b-12d3-a456-426614174000',
      '--sha256', 'a'.repeat(64),
    ], {
      client: {} as never,
      write,
      operations: {
        configureIssuer: vi.fn(),
        generateProposal: vi.fn(),
        listProposals: vi.fn(),
        releaseProposal: releaseProposal as never,
        downloadProposal: vi.fn(),
      },
    });
    expect(releaseProposal).toHaveBeenCalledWith(expect.objectContaining({ expected_sha256: 'a'.repeat(64) }), expect.anything());
    const output = write.mock.calls[0]?.[0] as string;
    expect(output).toContain('released');
    expect(output).not.toContain('sensitive');
    expect(output).not.toContain('private/path.pdf');
  });
});
