import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HistoricoPropostas } from './historico-propostas';

describe('HistoricoPropostas', () => {
  it('renders review status, validity and authorized download', () => {
    const html = renderToStaticMarkup(<HistoricoPropostas proposals={[{
      id: '123e4567-e89b-12d3-a456-426614174000',
      venda_id: '123e4567-e89b-12d3-a456-426614174001',
      public_identifier: 'PROP-2026-000001-R01',
      revision: 1,
      status: 'released',
      issue_date: '2026-08-10',
      valid_until: '2026-09-09',
      template_version_id: '123e4567-e89b-12d3-a456-426614174002',
      pdf_sha256: 'a'.repeat(64),
      pdf_size: 5000,
      created_at: '2026-08-10T12:00:00.000Z',
      finalized_at: '2026-08-10T12:01:00.000Z',
      released_at: '2026-08-10T12:02:00.000Z',
      download_url: 'https://signed.example/proposal.pdf',
    }]} />);

    expect(html).toContain('PROP-2026-000001-R01');
    expect(html).toContain('Liberada');
    expect(html).toContain('09/09/2026');
    expect(html).toContain('https://signed.example/proposal.pdf');
    expect(html).toContain('rel="noreferrer"');
  });

  it('explains the CLI-first empty state', () => {
    const html = renderToStaticMarkup(<HistoricoPropostas proposals={[]} />);
    expect(html).toContain('Use o CLI');
  });
});
