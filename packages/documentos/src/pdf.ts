import type { ProposalItemSnapshot, ProposalSnapshot } from './types.ts';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function pdfText(value: string) {
  return value
    .normalize('NFC')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?')
    .replace(/([\\()])/g, '\\$1');
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function humanize(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function addressLine(address: Record<string, unknown>) {
  const text = [
    address.logradouro,
    address.numero,
    address.complemento,
    address.bairro,
    address.cidade,
    address.estado,
    address.cep,
  ]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .join(', ');
  return text || 'Endereço cadastral não informado';
}

function wrapText(value: string, width: number, fontSize: number) {
  const maxChars = Math.max(12, Math.floor(width / (fontSize * 0.52)));
  const paragraphs = value.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      if (word.length > maxChars) {
        if (current) lines.push(current);
        for (let index = 0; index < word.length; index += maxChars) {
          lines.push(word.slice(index, index + maxChars));
        }
        current = '';
      } else if (!current || `${current} ${word}`.length <= maxChars) {
        current = current ? `${current} ${word}` : word;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

type Page = { commands: string[]; number: number };

class PdfLayout {
  pages: Page[] = [];
  page!: Page;
  y = 0;
  private readonly snapshot: ProposalSnapshot;

  constructor(snapshot: ProposalSnapshot) {
    this.snapshot = snapshot;
    this.newPage();
  }

  private command(value: string) {
    this.page.commands.push(value);
  }

  private newPage() {
    this.page = { commands: [], number: this.pages.length + 1 };
    this.pages.push(this.page);
    this.y = PAGE_HEIGHT - MARGIN;
    this.rect(0, PAGE_HEIGHT - 14, PAGE_WIDTH, 14, '0.02 0.45 0.32');
    this.text('RH CURSOS', MARGIN, this.y - 8, 10, true, '0.02 0.38 0.28');
    this.text(this.snapshot.identifier, PAGE_WIDTH - MARGIN - 165, this.y - 8, 9, false, '0.25 0.31 0.38');
    this.y -= 34;
  }

  private ensure(height: number) {
    if (this.y - height < 58) this.newPage();
  }

  private text(value: string, x: number, y: number, size = 10, bold = false, color = '0.10 0.15 0.20') {
    this.command(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfText(value)}) Tj ET`);
  }

  private rect(x: number, y: number, width: number, height: number, color: string) {
    this.command(`q ${color} rg ${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f Q`);
  }

  private line(x1: number, y1: number, x2: number, y2: number, color = '0.82 0.85 0.88') {
    this.command(`q ${color} RG 0.6 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
  }

  title(value: string, subtitle?: string) {
    this.ensure(70);
    this.text(value, MARGIN, this.y, 23, true, '0.04 0.34 0.25');
    this.y -= 22;
    if (subtitle) {
      this.text(subtitle, MARGIN, this.y, 10, false, '0.35 0.40 0.46');
      this.y -= 18;
    }
    this.line(MARGIN, this.y, PAGE_WIDTH - MARGIN, this.y, '0.08 0.55 0.38');
    this.y -= 18;
  }

  section(title: string) {
    this.ensure(38);
    this.rect(MARGIN, this.y - 4, CONTENT_WIDTH, 24, '0.93 0.97 0.95');
    this.text(title.toUpperCase(), MARGIN + 10, this.y + 3, 10, true, '0.04 0.34 0.25');
    this.y -= 30;
  }

  field(label: string, value: string, options: { boldValue?: boolean } = {}) {
    const lines = wrapText(value, CONTENT_WIDTH - 118, 10);
    this.ensure(Math.max(20, lines.length * 14 + 4));
    this.text(label, MARGIN, this.y, 9, true, '0.35 0.40 0.46');
    lines.forEach((line, index) => {
      this.text(line, MARGIN + 118, this.y - index * 14, 10, options.boldValue ?? false);
    });
    this.y -= Math.max(20, lines.length * 14 + 4);
  }

  paragraph(value: string) {
    const lines = wrapText(value, CONTENT_WIDTH, 10);
    for (const line of lines) {
      this.ensure(16);
      this.text(line, MARGIN, this.y, 10);
      this.y -= 14;
    }
    this.y -= 6;
  }

  items(items: ProposalItemSnapshot[]) {
    this.ensure(30);
    this.text('SERVIÇO', MARGIN, this.y, 8, true, '0.35 0.40 0.46');
    this.text('QTD.', 345, this.y, 8, true, '0.35 0.40 0.46');
    this.text('UNITÁRIO', 382, this.y, 8, true, '0.35 0.40 0.46');
    this.text('TOTAL', 478, this.y, 8, true, '0.35 0.40 0.46');
    this.y -= 10;
    this.line(MARGIN, this.y, PAGE_WIDTH - MARGIN, this.y);
    this.y -= 14;

    for (const item of items) {
      const delivery = item.delivery
        ? [
            humanize(item.delivery.modality),
            item.delivery.start_date ? formatDate(item.delivery.start_date) : null,
            item.delivery.end_date && item.delivery.end_date !== item.delivery.start_date
              ? `a ${formatDate(item.delivery.end_date)}`
              : null,
            item.delivery.location,
          ].filter(Boolean).join(' · ')
        : 'Entrega a definir';
      const nameLines = wrapText(`${item.offer_name} (${humanize(item.offer_type)})`, 275, 10);
      const descriptionLines = item.description ? wrapText(item.description, 275, 8) : [];
      const detailLines = wrapText(delivery, 275, 8);
      const rowHeight = Math.max(42, nameLines.length * 13 + (descriptionLines.length + detailLines.length) * 11 + 8);
      this.ensure(rowHeight + 8);
      nameLines.forEach((line, index) => this.text(line, MARGIN, this.y - index * 13, 10, true));
      descriptionLines.forEach((line, index) => this.text(line, MARGIN, this.y - nameLines.length * 13 - index * 11, 8, false, '0.22 0.28 0.34'));
      detailLines.forEach((line, index) => this.text(line, MARGIN, this.y - nameLines.length * 13 - descriptionLines.length * 11 - index * 11, 8, false, '0.35 0.40 0.46'));
      this.text(String(item.quantity), 350, this.y, 9);
      this.text(formatCurrency(item.unit_value), 382, this.y, 8);
      this.text(formatCurrency(item.total_value), 478, this.y, 8, true);
      this.y -= rowHeight;
      this.line(MARGIN, this.y + 5, PAGE_WIDTH - MARGIN, this.y + 5);
    }
  }

  total(value: number) {
    this.ensure(42);
    this.rect(350, this.y - 5, PAGE_WIDTH - MARGIN - 350, 30, '0.04 0.34 0.25');
    this.text('VALOR TOTAL', 363, this.y + 5, 9, true, '1 1 1');
    this.text(formatCurrency(value), 455, this.y + 5, 11, true, '1 1 1');
    this.y -= 45;
  }

  finish() {
    for (const page of this.pages) {
      page.commands.push(`q 0.82 0.85 0.88 RG 0.5 w ${MARGIN} 46 m ${PAGE_WIDTH - MARGIN} 46 l S Q`);
      page.commands.push(`BT /F1 8 Tf 0.38 0.43 0.49 rg 1 0 0 1 ${MARGIN} 30 Tm (${pdfText(this.snapshot.issuer.legal_name)}) Tj ET`);
      page.commands.push(`BT /F1 8 Tf 0.38 0.43 0.49 rg 1 0 0 1 ${PAGE_WIDTH - MARGIN - 90} 30 Tm (Página ${page.number} de ${this.pages.length}) Tj ET`);
    }
    return this.pages;
  }
}

function buildPdf(pages: Page[]) {
  const objects: Buffer[] = [];
  const addObject = (body: string | Buffer) => {
    const id = objects.length + 1;
    const content = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1');
    objects.push(Buffer.concat([Buffer.from(`${id} 0 obj\n`, 'ascii'), content, Buffer.from('\nendobj\n', 'ascii')]));
    return id;
  };

  const catalogId = addObject('');
  const pagesId = addObject('');
  const regularFontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const boldFontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pageIds: number[] = [];

  for (const page of pages) {
    const stream = Buffer.from(`${page.commands.join('\n')}\n`, 'latin1');
    const streamId = addObject(Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} >>\nstream\n`, 'ascii'),
      stream,
      Buffer.from('endstream', 'ascii'),
    ]));
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${streamId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = Buffer.from(`${catalogId} 0 obj\n<< /Type /Catalog /Pages ${pagesId} 0 R >>\nendobj\n`, 'ascii');
  objects[pagesId - 1] = Buffer.from(`${pagesId} 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`, 'ascii');

  const header = Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'binary');
  const chunks: Uint8Array[] = [header];
  const offsets = [0];
  let offset = header.length;
  for (const object of objects) {
    offsets.push(offset);
    chunks.push(object);
    offset += object.length;
  }
  const xrefOffset = offset;
  const xref = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((value) => `${String(value).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  ].join('');
  chunks.push(Buffer.from(xref, 'ascii'));
  return Buffer.concat(chunks);
}

export function generateProposalPdf(snapshot: ProposalSnapshot) {
  const layout = new PdfLayout(snapshot);
  layout.title('PROPOSTA COMERCIAL', `Revisão ${String(snapshot.revision).padStart(2, '0')} · Template v${snapshot.template.version}`);

  layout.section('Identificação');
  layout.field('Proposta', snapshot.identifier, { boldValue: true });
  layout.field('Emissão', formatDate(snapshot.issue_date));
  layout.field('Validade', formatDate(snapshot.valid_until));

  layout.section('Emissor');
  layout.field('Razão social', snapshot.issuer.legal_name, { boldValue: true });
  layout.field('CNPJ/CPF', snapshot.issuer.tax_document);
  layout.field('Contato', [snapshot.issuer.email, snapshot.issuer.phone].filter(Boolean).join(' · '));
  layout.field('Endereço', addressLine(snapshot.issuer.address));

  layout.section('Cliente');
  layout.field('Cliente', snapshot.client.name, { boldValue: true });
  layout.field('CNPJ/CPF', snapshot.client.tax_document);
  layout.field('Responsável', [snapshot.contact.name, snapshot.contact.role, snapshot.contact.email].filter(Boolean).join(' · '));
  layout.field('Participantes', String(snapshot.participant_count));
  layout.field('Endereço', addressLine(snapshot.client.address));

  layout.section('Escopo');
  layout.paragraph(snapshot.scope);

  layout.section('Serviços e investimento');
  layout.items(snapshot.items);
  layout.total(snapshot.total_value);

  layout.section('Condições comerciais');
  layout.paragraph(snapshot.commercial_terms);

  return buildPdf(layout.finish());
}
