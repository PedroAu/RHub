import { createClient } from '@supabase/supabase-js';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import {
  buscarCliente,
  criarCliente,
  editarCliente,
  listarClientes,
  removerCliente,
} from '@rhub/vendas';

const RUN_SUPABASE_INTEGRATION = process.env.RUN_SUPABASE_INTEGRATION === '1';
const describeIf = RUN_SUPABASE_INTEGRATION ? describe : describe.skip;

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;

if (
  RUN_SUPABASE_INTEGRATION &&
  (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE)
) {
  throw new Error(
    'cliente integration requires SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.'
  );
}

describeIf('cliente integration', () => {
  let anonClient: ReturnType<typeof createClient>;
  let serviceClient: ReturnType<typeof createClient>;
  let gestorClient: ReturnType<typeof createClient>;
  let testUserId: string | undefined;
  const testUserPassword = 'TestPassword123!';
  const createdIds = new Set<string>();

  beforeAll(async () => {
    anonClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    serviceClient = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE!);
    gestorClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

    const email = `cliente-story-2-1-${Date.now()}@example.com`;
    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password: testUserPassword,
      email_confirm: true,
    });

    if (error) {
      throw error;
    }

    testUserId = data.user.id;

    const { error: signInError } = await gestorClient.auth.signInWithPassword({
      email,
      password: testUserPassword,
    });

    if (signInError) {
      throw signInError;
    }
  });

  afterAll(async () => {
    for (const clienteId of createdIds) {
      const { error } = await serviceClient.rpc('purge_cliente', {
        p_cliente_id: clienteId,
      });
      if (error) throw error;
    }

    if (testUserId) {
      await serviceClient.auth.admin.deleteUser(testUserId);
    }
  });

  it('create -> buscar -> editar -> remover cliente sem vendas vinculadas', async () => {
    const created = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        documento: '12.345.678/0001-99',
        razao_social_ou_nome: 'Cliente Integração LTDA',
        inscricao_estadual: '123456',
        natureza: 'publico',
        email: 'financeiro@cliente-integracao.com',
        telefone: '(61) 99999-0000',
        endereco: {
          cidade: 'Brasília',
          estado: 'DF',
        },
      },
      { client: gestorClient }
    );

    createdIds.add(created.id);

    expect(created.documento).toBe('12345678000199');

    const found = await buscarCliente(created.id, { client: gestorClient });
    expect(found?.razao_social_ou_nome).toBe('Cliente Integração LTDA');

    const listed = await listarClientes({ busca: '12.345.678/0001-99' }, { client: gestorClient });
    expect(listed.some((cliente) => cliente.id === created.id)).toBe(true);

    const updated = await editarCliente(
      created.id,
      {
        natureza: 'privado',
        telefone: '(61) 98888-1111',
      },
      { client: gestorClient }
    );

    expect(updated.natureza).toBe('privado');
    expect(updated.telefone).toBe('(61) 98888-1111');

    await removerCliente(created.id, { client: gestorClient });
    createdIds.delete(created.id);

    const afterDelete = await buscarCliente(created.id, { client: gestorClient });
    expect(afterDelete).toBeNull();
  });

  it('bloqueia remoção quando existe venda vinculada', async () => {
    const created = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        // Documento único por execução evita colisão em execuções concorrentes.
        documento: String(Date.now() * 1000 + Math.floor(Math.random() * 1000)).slice(-14).padStart(14, '0'),
        razao_social_ou_nome: 'Cliente com Venda',
        natureza: 'publico',
        endereco: {
          cidade: 'Brasília',
        },
      },
      { client: gestorClient }
    );

    createdIds.add(created.id);

    const { error: vendaError } = await serviceClient.from('venda').insert([
      {
        cliente_id: created.id,
      },
    ]);

    expect(vendaError).toBeNull();

    await expect(removerCliente(created.id, { client: gestorClient })).rejects.toThrow(
      'vendas vinculadas'
    );
  });

  it('nega leitura e escrita de public.cliente para anon', async () => {
    const { data, error } = await anonClient.from('cliente').select('*');
    expect(!data || data.length === 0 || error).toBeTruthy();

    const insertAttempt = await anonClient.from('cliente').insert([
      {
        tipo_pessoa: 'PJ',
        documento: '98765432000110',
        razao_social_ou_nome: 'Anon Não Pode',
        natureza: 'privado',
        endereco: {},
      },
    ]);

    expect(insertAttempt.error).toBeTruthy();
  });
});
