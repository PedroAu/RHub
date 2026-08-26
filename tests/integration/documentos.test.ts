import { createHash, randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  configureIssuer,
  createProposalDownloadUrl,
  downloadProposal,
  generateProposal,
  listProposals,
  releaseProposal,
} from '@rhub/documentos';

const RUN = process.env.RUN_SUPABASE_INTEGRATION === '1';
const describeIf = RUN ? describe : describe.skip;
const URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;

if (RUN && (!URL || !ANON || !SERVICE)) throw new Error('Documents integration requires Supabase URL, anon key and service role.');

describeIf('Story 5.3.1 — proposta comercial, PDF, RLS e imutabilidade', () => {
  let admin: SupabaseClient;
  let manager: SupabaseClient;
  let anon: SupabaseClient;
  let saleId: string;

  beforeAll(async () => {
    admin = createClient(URL!, SERVICE!, { auth: { persistSession: false } });
    anon = createClient(URL!, ANON!, { auth: { persistSession: false } });
    const activeTemplate = await admin.from('document_template_version').select('id').eq('code', 'proposta-comercial-adaptativa').eq('status', 'active').maybeSingle();
    if (activeTemplate.error) throw activeTemplate.error;
    if (!activeTemplate.data) {
      const definition = { schema_version: 1, paper: 'A4', locale: 'pt-BR', sections: ['header', 'client', 'scope', 'items', 'delivery', 'terms', 'validity'] };
      const definitionText = JSON.stringify(definition);
      const template = await admin.from('document_template_version').insert({ code: 'proposta-comercial-adaptativa', version: Math.floor(Date.now() / 1000), status: 'active', definition, definition_sha256: createHash('sha256').update(definitionText).digest('hex') }).select('id').single();
      if (template.error) throw template.error;
    }
    const email = `documents-${randomUUID()}@example.com`;
    const password = 'DocumentsTest123!';
    const user = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (user.error) throw user.error;
    manager = createClient(URL!, ANON!, { auth: { persistSession: false } });
    const signIn = await manager.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;

    const channelId = randomUUID();
    const offerId = randomUUID();
    const deliveryId = randomUUID();
    const clientId = randomUUID();
    saleId = randomUUID();

    for (const [table, row] of [
      ['canal', { id: channelId, nome: `documentos-${channelId}`, ativo: true }],
      ['oferta', { id: offerId, nome: 'Treinamento de Auditoria', tipo: 'in_company', modelo_preco: 'por_grupo', descricao: 'Treinamento corporativo', ativo: true }],
      ['entrega', { id: deliveryId, oferta_id: offerId, modalidade: 'telepresencial', data_inicio: '2026-09-15', data_fim: '2026-09-16', local: 'Plataforma privada' }],
      ['cliente', { id: clientId, tipo_pessoa: 'PJ', documento: `00${channelId.replaceAll('-', '').slice(0, 12)}`, razao_social_ou_nome: 'Órgão Público de Teste', natureza: 'publico', email: `compras-${channelId}@example.gov.br`, endereco: { cidade: 'Brasília', estado: 'DF' } }],
      ['venda', { id: saleId, cliente_id: clientId, canal_id: channelId, responsavel_nome: 'Gestora de Compras', responsavel_email: 'gestora@example.gov.br', responsavel_cargo: 'Diretora' }],
      ['item_venda', { id: randomUUID(), venda_id: saleId, oferta_id: offerId, entrega_id: deliveryId, valor: 12500, quantidade: 1 }],
      ['participante', { id: randomUUID(), venda_id: saleId, nome: 'Pessoa que não deve aparecer no PDF', email: 'pessoa@example.com' }],
    ] as const) {
      const result = await admin.from(table).insert([row]);
      if (result.error) throw result.error;
    }
  });

  it('nega acesso anônimo e configura o emissor apenas para gestor', async () => {
    const anonymousRead = await anon.from('commercial_proposal').select('*');
    expect(anonymousRead.error !== null || (anonymousRead.data ?? []).length === 0).toBe(true);
    const anonymousWrite = await anon.from('document_issuer_profile').insert([{
      singleton_key: true,
      legal_name: 'Anon',
      tax_document: '12345678901',
      email: 'anon@example.com',
    }]);
    expect(anonymousWrite.error).not.toBeNull();

    const issuer = await configureIssuer({
      legal_name: 'RH Cursos Ltda.',
      tax_document: '12.345.678/0001-99',
      email: 'contato@rhcursos.example',
      phone: '(11) 99999-9999',
      address: { cidade: 'São Paulo', estado: 'SP' },
    }, { client: manager });
    expect(issuer.tax_document).toBe('12345678000199');
    expect(issuer.updated_by).not.toBeNull();

    const directInsert = await manager.from('commercial_proposal').insert([{
      venda_id: saleId,
      template_version_id: randomUUID(),
      public_identifier: 'PROP-2026-999999-R99',
      revision: 99,
      issue_date: '2026-08-10',
      valid_until: '2026-09-09',
      scope: 'Tentativa de contornar o fluxo controlado.',
      commercial_terms: 'Não deve ser aceita.',
      generated_by: randomUUID(),
    }]);
    expect(directInsert.error).not.toBeNull();
  });

  it('gera PDF privado, preserva anexos e libera somente com revisão pelo hash', async () => {
    const beforeDocuments = await admin.from('documento').select('id', { count: 'exact', head: true }).eq('venda_id', saleId);
    const proposal = await generateProposal({
      venda_id: saleId,
      scope: 'Treinamento aplicado para a equipe de gestão de pessoas.',
      commercial_terms: 'Pagamento integral após a realização e aceite administrativo.',
      issue_date: '2026-08-10',
      validity_days: 30,
    }, { client: manager });

    expect(proposal.status).toBe('draft');
    expect(proposal.public_identifier).toMatch(/^PROP-2026-\d{6}-R01$/);
    expect(proposal.pdf_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(proposal.payload_snapshot?.participant_count).toBe(1);
    expect(JSON.stringify(proposal.payload_snapshot)).not.toContain('Pessoa que não deve aparecer');
    expect(proposal.payload_snapshot?.total_value).toBe(12500);

    const signedUrl = await createProposalDownloadUrl(proposal.id, { client: manager });
    expect(signedUrl).toContain('/storage/v1/object/sign/documentos-privados/');
    const pdf = await downloadProposal(proposal.id, { client: manager });
    expect(Buffer.from(pdf).subarray(0, 8).toString()).toBe('%PDF-1.7');

    await expect(releaseProposal({
      proposal_id: proposal.id,
      expected_sha256: '0'.repeat(64),
    }, { client: manager })).rejects.toThrow('proposal_release_conflict');

    const released = await releaseProposal({
      proposal_id: proposal.id,
      expected_sha256: proposal.pdf_sha256!,
    }, { client: manager });
    expect(released.status).toBe('released');
    expect(released.released_by).not.toBeNull();

    const mutation = await manager.from('commercial_proposal').update({ scope: 'Tentativa de alteração' }).eq('id', proposal.id);
    expect(mutation.error).not.toBeNull();
    const deletion = await admin.from('commercial_proposal').delete().eq('id', proposal.id);
    expect(deletion.error).not.toBeNull();

    const afterDocuments = await admin.from('documento').select('id', { count: 'exact', head: true }).eq('venda_id', saleId);
    expect(afterDocuments.count).toBe(beforeDocuments.count);
  }, 20_000);

  it('cria nova revisão e mantém template/eventos append-only', async () => {
    const second = await generateProposal({
      venda_id: saleId,
      scope: 'Nova revisão com escopo ajustado.',
      commercial_terms: 'Condições comerciais revisadas.',
      issue_date: '2026-08-11',
      validity_days: 30,
    }, { client: manager });
    expect(second.revision).toBe(2);
    expect(second.public_identifier).toMatch(/-R02$/);

    const history = await listProposals({ venda_id: saleId }, { client: manager });
    expect(history.map((item) => item.revision)).toEqual([2, 1]);
    expect(history.find((item) => item.revision === 1)?.status).toBe('released');

    const prepared = await manager.rpc('prepare_commercial_proposal', {
      p_venda_id: saleId,
      p_issue_date: '2026-08-12',
      p_valid_until: '2026-09-11',
      p_scope: 'Validação defensiva do contrato de finalização.',
      p_commercial_terms: 'Condições de teste.',
    });
    if (prepared.error) throw prepared.error;
    const preparedRow = prepared.data as {
      id: string;
      public_identifier: string;
      revision: number;
      issue_date: string;
      valid_until: string;
      scope: string;
      commercial_terms: string;
    };
    const invalidFinalize = await manager.rpc('finalize_commercial_proposal', {
      p_proposal_id: preparedRow.id,
      p_payload_snapshot: {
        identifier: preparedRow.public_identifier,
        revision: preparedRow.revision,
        issue_date: preparedRow.issue_date,
        valid_until: preparedRow.valid_until,
        scope: preparedRow.scope,
        commercial_terms: preparedRow.commercial_terms,
      },
      p_storage_path: 'generated/proposals/caminho-forjado.pdf',
      p_pdf_sha256: 'a'.repeat(64),
      p_pdf_size: 100,
    });
    expect(invalidFinalize.error).not.toBeNull();
    const failed = await manager.rpc('fail_commercial_proposal', {
      p_proposal_id: preparedRow.id,
      p_failure_code: 'expected_security_test_failure',
    });
    expect(failed.error).toBeNull();

    const templateRetirement = await admin.from('document_template_version').update({ status: 'retired' }).eq('id', second.template_version_id);
    expect(templateRetirement.error).toBeNull();
    const templateMutation = await admin.from('document_template_version').update({ definition: { adulterated: true } }).eq('id', second.template_version_id);
    expect(templateMutation.error).not.toBeNull();
    const events = await admin.from('commercial_proposal_event').select('id').eq('proposal_id', second.id);
    expect(events.data?.length).toBeGreaterThanOrEqual(2);
    const eventMutation = await admin.from('commercial_proposal_event').update({ occurred_at: new Date().toISOString() }).eq('id', events.data![0].id);
    expect(eventMutation.error).not.toBeNull();
  });

  it('permite expurgo LGPD controlado da venda e do histórico gerado', async () => {
    const proposals = await admin.from('commercial_proposal').select('storage_path').eq('venda_id', saleId);
    if (proposals.error) throw proposals.error;
    const storagePaths = (proposals.data ?? []).map((proposal) => proposal.storage_path).filter((path): path is string => Boolean(path));
    if (storagePaths.length) {
      const storageRemoval = await admin.storage.from('documentos-privados').remove(storagePaths);
      expect(storageRemoval.error).toBeNull();
    }

    const purge = await admin.rpc('purge_venda', { p_venda_id: saleId });
    expect(purge.error).toBeNull();
    const sale = await admin.from('venda').select('id').eq('id', saleId).maybeSingle();
    expect(sale.data).toBeNull();
    const proposalRows = await admin.from('commercial_proposal').select('id').eq('venda_id', saleId);
    expect(proposalRows.data).toEqual([]);
  });
});
