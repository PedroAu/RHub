import { describe, expect, it } from 'vitest';
import {
  anexarDocumentoVenda,
  AnexarDocumentoVendaSchema,
  criarUrlDownloadDocumento,
  DocumentoCompensationError,
} from '../src/documento.service';

function createMockSupabase({
  metadataError = null,
  compensationError = null,
  uploadError = null,
}: {
  metadataError?: Error | null;
  compensationError?: Error | null;
  uploadError?: Error | null;
} = {}) {
  const documentos = new Map<string, Record<string, unknown>>();
  const removedPaths: string[] = [];
  let metadataInsertCount = 0;

  return {
    removedPaths,
    get metadataInsertCount() {
      return metadataInsertCount;
    },
    storage: {
      from(bucket: string) {
        expect(bucket).toBe('documentos-privados');

        return {
          upload: async (path: string, fileBuffer: Buffer, options: Record<string, unknown>) => {
            expect(path).toContain('123e4567-e89b-12d3-a456-426614174000/');
            expect(fileBuffer.byteLength).toBeGreaterThan(0);
            expect(options.contentType).toBe('application/pdf');
            return { error: uploadError };
          },
          createSignedUrl: async (path: string, expiresIn: number) => {
            expect(path).toBe('123e4567-e89b-12d3-a456-426614174000/teste.pdf');
            expect(expiresIn).toBe(600);
            return { data: { signedUrl: 'https://signed.example/doc.pdf' }, error: null };
          },
          remove: async (paths: string[]) => {
            removedPaths.push(...paths);
            return { error: compensationError };
          },
        };
      },
    },
    from(table: string) {
      if (table !== 'documento') {
        throw new Error(`Unsupported table: ${table}`);
      }

      return {
        insert(payload: Record<string, unknown>[] | Record<string, unknown>) {
          metadataInsertCount += 1;
          const row = (Array.isArray(payload) ? payload[0] : payload) as Record<string, unknown>;
          const created = {
            id: 'doc-1',
            uploaded_at: '2026-06-29T00:00:00.000Z',
            ...row,
          };
          documentos.set('doc-1', created);

          return {
            select() {
              return {
                single: async () => ({
                  data: metadataError ? null : created,
                  error: metadataError,
                }),
              };
            },
          };
        },
        select() {
          return {
            eq(_column: string, value: string) {
              return {
                single: async () => ({
                  data: value === 'doc-1' ? { storage_path: '123e4567-e89b-12d3-a456-426614174000/teste.pdf' } : null,
                  error: null,
                }),
              };
            },
          };
        },
      };
    },
  };
}

describe('documento service schemas', () => {
  it('valida o contrato de anexo da venda', () => {
    const parsed = AnexarDocumentoVendaSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      tipo: 'contrato',
    });

    expect(parsed.tipo).toBe('contrato');
  });

  it('rejeita tipos fora do PRD', () => {
    expect(() =>
      AnexarDocumentoVendaSchema.parse({
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        tipo: 'outro',
      })
    ).toThrow();
  });
});

describe('documento service behavior', () => {
  it('faz upload, registra metadados e gera download assinado', async () => {
    const client = createMockSupabase();
    const file = new File([new Uint8Array([1, 2, 3])], 'Teste.pdf', {
      type: 'application/pdf',
    });

    const documento = await anexarDocumentoVenda(
      {
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        tipo: 'nf',
      },
      file,
      { client: client as never }
    );

    expect(documento.venda_id).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(documento.tipo).toBe('nf');
    expect(documento.file_type).toBe('application/pdf');
    expect(documento.storage_path).toContain('teste.pdf');

    const url = await criarUrlDownloadDocumento('doc-1', { client: client as never });
    expect(url).toBe('https://signed.example/doc.pdf');
  });

  it('remove o arquivo enviado quando o registro de metadados falha', async () => {
    const metadataError = new Error('metadata_insert_failed');
    const client = createMockSupabase({ metadataError });
    const file = new File([new Uint8Array([1, 2, 3])], 'Contrato.pdf', {
      type: 'application/pdf',
    });

    await expect(
      anexarDocumentoVenda(
        {
          venda_id: '123e4567-e89b-12d3-a456-426614174000',
          tipo: 'contrato',
        },
        file,
        { client: client as never }
      )
    ).rejects.toBe(metadataError);

    expect(client.removedPaths).toHaveLength(1);
    expect(client.removedPaths[0]).toContain(
      '123e4567-e89b-12d3-a456-426614174000/'
    );
    expect(client.removedPaths[0]).toContain('contrato.pdf');
  });

  it('não cria metadados quando o upload falha', async () => {
    const uploadError = new Error('storage_upload_failed');
    const client = createMockSupabase({ uploadError });
    const file = new File([new Uint8Array([1])], 'Empenho.pdf', {
      type: 'application/pdf',
    });

    await expect(
      anexarDocumentoVenda(
        {
          venda_id: '123e4567-e89b-12d3-a456-426614174000',
          tipo: 'empenho',
        },
        file,
        { client: client as never }
      )
    ).rejects.toBe(uploadError);

    expect(client.metadataInsertCount).toBe(0);
    expect(client.removedPaths).toEqual([]);
  });

  it('expõe falha composta quando a compensação do storage também falha', async () => {
    const client = createMockSupabase({
      metadataError: new Error('metadata_insert_failed'),
      compensationError: new Error('storage_cleanup_failed'),
    });
    const file = new File([new Uint8Array([1])], 'NF.pdf', {
      type: 'application/pdf',
    });

    await expect(
      anexarDocumentoVenda(
        {
          venda_id: '123e4567-e89b-12d3-a456-426614174000',
          tipo: 'nf',
        },
        file,
        { client: client as never }
      )
    ).rejects.toBeInstanceOf(DocumentoCompensationError);
  });
});
