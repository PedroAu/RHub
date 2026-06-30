import { describe, expect, it } from 'vitest';
import {
  anexarDocumentoVenda,
  AnexarDocumentoVendaSchema,
  criarUrlDownloadDocumento,
} from '../src/documento.service';

function createMockSupabase() {
  const documentos = new Map<string, Record<string, unknown>>();

  return {
    storage: {
      from(bucket: string) {
        expect(bucket).toBe('documentos-privados');

        return {
          upload: async (path: string, fileBuffer: Buffer, options: Record<string, unknown>) => {
            expect(path).toContain('123e4567-e89b-12d3-a456-426614174000/');
            expect(fileBuffer.byteLength).toBeGreaterThan(0);
            expect(options.contentType).toBe('application/pdf');
            return { error: null };
          },
          createSignedUrl: async (path: string, expiresIn: number) => {
            expect(path).toBe('123e4567-e89b-12d3-a456-426614174000/teste.pdf');
            expect(expiresIn).toBe(600);
            return { data: { signedUrl: 'https://signed.example/doc.pdf' }, error: null };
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
                single: async () => ({ data: created, error: null }),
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
});
