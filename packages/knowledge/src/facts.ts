import { createHash } from 'node:crypto';

export interface ExtractedFact {
  code: string;
  valueKind: 'numeric' | 'text' | 'date';
  numericValue?: number;
  textValue?: string;
  dateValue?: string;
  unit?: string;
  currency?: string;
  confidence: number;
  entityLabel?: string;
}

function digest(value: string): string { return createHash('sha256').update(value).digest('hex'); }
function numberValue(value: string): number | undefined {
  const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}
function xmlValue(xml: string, tag: string): string | undefined {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]+)</${tag}>`, 'i'));
  return match?.[1]?.trim();
}

export function extractFacts(text: string, fileName = ''): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const lower = text.toLowerCase();
  const isXml = fileName.toLowerCase().endsWith('.xml') || lower.includes('<nfeproc') || lower.includes('<infnfe');
  if (isXml) {
    const mappings: Array<[string, string, 'text' | 'numeric' | 'date', string?]> = [
      ['invoice_number', 'nNF', 'text'], ['issuer', 'xNome', 'text'], ['recipient', 'xNome', 'text'],
      ['gross_amount', 'vProd', 'numeric', 'BRL'], ['tax_amount', 'vICMS', 'numeric', 'BRL'], ['net_amount', 'vNF', 'numeric', 'BRL'],
      ['service_code', 'cProd', 'text'], ['issue_date', 'dhEmi', 'date'],
    ];
    for (const [code, tag, valueKind, unit] of mappings) {
      const raw = xmlValue(text, tag);
      if (!raw) continue;
      const base: ExtractedFact = { code, valueKind, confidence: 0.85, unit, currency: unit === 'BRL' ? 'BRL' : undefined };
      if (valueKind === 'numeric') base.numericValue = numberValue(raw);
      else if (valueKind === 'date') base.dateValue = raw.slice(0, 10);
      else base.textValue = raw;
      if (base.numericValue !== undefined || base.dateValue || base.textValue) facts.push(base);
    }
  }
  const money = text.match(/(?:R\$\s*|valor\s+(?:total|líquido|bruto)\s*[:=]?\s*)([\d.]+,\d{2})/i);
  if (money && numberValue(money[1]) !== undefined) facts.push({ code: 'amount', valueKind: 'numeric', numericValue: numberValue(money[1]), unit: 'BRL', currency: 'BRL', confidence: 0.65 });
  const date = text.match(/\b(\d{2})[\/-](\d{2})[\/-](\d{4})\b/);
  if (date) facts.push({ code: 'issue_date', valueKind: 'date', dateValue: `${date[3]}-${date[2]}-${date[1]}`, confidence: 0.6 });
  return facts;
}

export function factDedupeKey(fact: ExtractedFact, sourceVersionId: string, locatorDigest: string): string {
  return digest(JSON.stringify({ sourceVersionId, locatorDigest, fact }));
}
