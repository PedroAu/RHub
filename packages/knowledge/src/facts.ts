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
  /** Character range in the normalized extraction output, when known. */
  locator?: { charStart: number; charEnd: number };
}

function digest(value: string): string { return createHash('sha256').update(value).digest('hex'); }
function numberValue(value: string): number | undefined {
  const normalized = value.trim().replace(/[^0-9,.-]/g, '');
  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');
  const decimal = lastComma > lastDot ? ',' : '.';
  const hasBothSeparators = lastComma >= 0 && lastDot >= 0;
  const normalizedNumber = hasBothSeparators
    ? decimal === ',' ? normalized.replace(/\./g, '').replace(',', '.') : normalized.replace(/,/g, '')
    : decimal === ',' ? normalized.replace(',', '.') : normalized;
  const parsed = Number(normalizedNumber);
  return Number.isFinite(parsed) ? parsed : undefined;
}
function xmlValue(xml: string, tag: string): string | undefined {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]+)</${tag}>`, 'i'));
  return match?.[1]?.trim();
}

function xmlBlockValue(xml: string, block: string, tag: string): string | undefined {
  const blockMatch = xml.match(new RegExp(`<${block}(?:\\s[^>]*)?>([\\s\\S]*?)</${block}>`, 'i'));
  return blockMatch ? xmlValue(blockMatch[1], tag) : undefined;
}

export function extractFacts(text: string, fileName = '', categoryCode?: string): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const lower = text.toLowerCase();
  const isXml = fileName.toLowerCase().endsWith('.xml') || lower.includes('<nfeproc') || lower.includes('<infnfe');
  if (isXml && categoryCode === 'nfe_xml') {
    const mappings: Array<[string, string, 'text' | 'numeric' | 'date', string?]> = [
      ['invoice_number', 'nNF', 'text'], ['issuer', 'xNome', 'text'], ['recipient', 'xNome', 'text'],
      ['gross_amount', 'vProd', 'numeric', 'BRL'], ['tax_amount', 'vICMS', 'numeric', 'BRL'], ['net_amount', 'vNF', 'numeric', 'BRL'],
      ['service_code', 'cProd', 'text'], ['issue_date', 'dhEmi', 'date'],
    ];
    for (const [code, tag, valueKind, unit] of mappings) {
      const raw = code === 'issuer' ? xmlBlockValue(text, 'emit', tag)
        : code === 'recipient' ? xmlBlockValue(text, 'dest', tag)
          : xmlValue(text, tag);
      if (!raw) continue;
      const base: ExtractedFact = { code, valueKind, confidence: 0.85, unit, currency: unit === 'BRL' ? 'BRL' : undefined };
      if (valueKind === 'numeric') base.numericValue = numberValue(raw);
      else if (valueKind === 'date') base.dateValue = raw.slice(0, 10);
      else base.textValue = raw;
      if (base.numericValue !== undefined || base.dateValue || base.textValue) {
        const block = code === 'issuer' ? text.match(/<emit(?:\s[^>]*)?>[\s\S]*?<\/emit>/i)
          : code === 'recipient' ? text.match(/<dest(?:\s[^>]*)?>[\s\S]*?<\/dest>/i) : null;
        const occurrence = raw ? (block ? block.index! + block[0].indexOf(raw) : text.indexOf(raw)) : -1;
        if (occurrence >= 0) base.locator = { charStart: occurrence, charEnd: occurrence + raw.length };
        facts.push(base);
      }
    }
  }
  const money = text.match(/(?:R\$\s*|valor\s+(?:total|líquido|bruto)\s*[:=]?\s*)([\d.]+,\d{2})/i);
  const moneyCode = categoryCode === 'boletos' ? 'amount'
    : categoryCode === 'propostas_pdf' ? 'proposed_amount'
      : categoryCode === 'contratos' ? 'contract_amount'
        : categoryCode === 'nota_empenho' ? 'committed_amount'
          : categoryCode === 'relatorios_financeiros' ? 'revenue' : null;
  if (money && moneyCode && numberValue(money[1]) !== undefined) {
    const occurrence = money.index ?? -1;
    facts.push({ code: moneyCode, valueKind: 'numeric', numericValue: numberValue(money[1]), unit: 'BRL', currency: 'BRL', confidence: 0.65,
      locator: occurrence >= 0 ? { charStart: occurrence, charEnd: occurrence + money[0].length } : undefined });
  }
  const date = !isXml ? text.match(/\b(\d{2})[\/-](\d{2})[\/-](\d{4})\b/) : null;
  const dateCode = categoryCode === 'nfe_xml' ? 'issue_date'
    : categoryCode === 'boletos' ? 'due_date'
      : categoryCode === 'propostas_pdf' ? 'proposal_date'
        : categoryCode === 'contratos' ? 'start_date'
          : categoryCode === 'inscricoes' ? 'enrollment_date'
            : categoryCode === 'avaliacoes' ? 'evaluation_date'
              : categoryCode === 'lista_presenca' ? 'session_date'
                : categoryCode === 'cursos' ? 'scheduled_date' : null;
  if (date && dateCode) {
    const occurrence = date.index ?? -1;
    facts.push({ code: dateCode, valueKind: 'date', dateValue: `${date[3]}-${date[2]}-${date[1]}`, confidence: 0.6,
      locator: occurrence >= 0 ? { charStart: occurrence, charEnd: occurrence + date[0].length } : undefined });
  }
  return facts;
}

export function factDedupeKey(fact: ExtractedFact, sourceVersionId: string, locatorDigest: string): string {
  return digest(JSON.stringify({ sourceVersionId, locatorDigest, fact }));
}
