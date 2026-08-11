import type { SupabaseClient } from '@supabase/supabase-js';
import {
  configureIssuer,
  downloadProposal,
  generateProposal,
  listProposals,
  releaseProposal,
} from './documentos.service.ts';

const USAGE = `Uso: npm run epic5:documentos -- <comando> [opções]

Comandos:
  emissor-configurar --razao-social <texto> --documento <CNPJ/CPF> --email <email> [--telefone <texto>] [--logradouro <texto>] [--numero <texto>] [--complemento <texto>] [--bairro <texto>] [--cidade <texto>] [--estado <UF>] [--cep <texto>]
  proposta-gerar --venda-id <uuid> --escopo <texto> --condicoes <texto> [--data-emissao <YYYY-MM-DD>] [--validade-dias <1-365>]
  propostas-listar [--venda-id <uuid>] [--limite <1-100>]
  proposta-liberar --id <uuid> --sha256 <hash>
  proposta-baixar --id <uuid> --saida <arquivo.pdf>`;

type Flags = Record<string, string>;

const COMMAND_OPTIONS: Record<string, ReadonlySet<string>> = {
  'emissor-configurar': new Set(['razao-social', 'documento', 'email', 'telefone', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'estado', 'cep']),
  'proposta-gerar': new Set(['venda-id', 'escopo', 'condicoes', 'data-emissao', 'validade-dias']),
  'propostas-listar': new Set(['venda-id', 'limite']),
  'proposta-liberar': new Set(['id', 'sha256']),
  'proposta-baixar': new Set(['id', 'saida']),
};

export function parseDocumentsCliArgs(argv: string[]) {
  const [command, ...tokens] = argv;
  const flags: Flags = {};
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token?.startsWith('--')) throw new Error(`argumento_invalido:${token ?? ''}`);
    const separator = token.indexOf('=');
    if (separator > 2) {
      flags[token.slice(2, separator)] = token.slice(separator + 1);
      continue;
    }
    const value = tokens[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`valor_ausente:${token.slice(2)}`);
    flags[token.slice(2)] = value;
    index += 1;
  }
  return { command, flags };
}

function required(flags: Flags, name: string) {
  const value = flags[name]?.trim();
  if (!value) throw new Error(`opcao_obrigatoria:${name}`);
  return value;
}

function numberFlag(flags: Flags, name: string, fallback?: number) {
  if (flags[name] === undefined && fallback !== undefined) return fallback;
  const value = Number(required(flags, name));
  if (!Number.isFinite(value)) throw new Error(`numero_invalido:${name}`);
  return value;
}

function cleanAddress(flags: Flags) {
  return Object.fromEntries(
    ['logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'estado', 'cep']
      .map((key) => [key, flags[key]?.trim()])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

function publicProposal(value: Record<string, unknown>) {
  const {
    payload_snapshot: _payload,
    scope: _scope,
    commercial_terms: _terms,
    storage_path: _storage,
    ...safe
  } = value;
  return safe;
}

export type DocumentsCliOperations = {
  configureIssuer: typeof configureIssuer;
  generateProposal: typeof generateProposal;
  listProposals: typeof listProposals;
  releaseProposal: typeof releaseProposal;
  downloadProposal: typeof downloadProposal;
};

const defaultOperations: DocumentsCliOperations = {
  configureIssuer,
  generateProposal,
  listProposals,
  releaseProposal,
  downloadProposal,
};

export async function runDocumentsCli(
  argv: string[],
  options: {
    client: SupabaseClient;
    write?: (value: string) => void;
    writeBinary?: (path: string, value: Uint8Array) => Promise<void>;
    operations?: DocumentsCliOperations;
  },
) {
  const { command, flags } = parseDocumentsCliArgs(argv);
  const allowed = command ? COMMAND_OPTIONS[command] : undefined;
  if (allowed) {
    const unsupported = Object.keys(flags).find((flag) => !allowed.has(flag));
    if (unsupported) throw new Error(`opcao_desconhecida:${unsupported}`);
  }
  const write = options.write ?? ((value: string) => process.stdout.write(value));
  const operations = options.operations ?? defaultOperations;
  const serviceOptions = { client: options.client };
  let result: unknown;

  switch (command) {
    case 'emissor-configurar':
      result = await operations.configureIssuer({
        legal_name: required(flags, 'razao-social'),
        tax_document: required(flags, 'documento'),
        email: required(flags, 'email'),
        phone: flags.telefone,
        address: cleanAddress(flags),
      }, serviceOptions);
      result = { configured: true, legal_name: (result as { legal_name: string }).legal_name };
      break;
    case 'proposta-gerar':
      result = await operations.generateProposal({
        venda_id: required(flags, 'venda-id'),
        scope: required(flags, 'escopo'),
        commercial_terms: required(flags, 'condicoes'),
        issue_date: flags['data-emissao'],
        validity_days: numberFlag(flags, 'validade-dias', 30),
      }, serviceOptions);
      result = publicProposal(result as unknown as Record<string, unknown>);
      break;
    case 'propostas-listar':
      result = await operations.listProposals({
        venda_id: flags['venda-id'],
        limit: numberFlag(flags, 'limite', 50),
      }, serviceOptions);
      break;
    case 'proposta-liberar':
      result = await operations.releaseProposal({
        proposal_id: required(flags, 'id'),
        expected_sha256: required(flags, 'sha256'),
      }, serviceOptions);
      result = publicProposal(result as unknown as Record<string, unknown>);
      break;
    case 'proposta-baixar': {
      if (!options.writeBinary) throw new Error('download_writer_unavailable');
      const outputPath = required(flags, 'saida');
      const bytes = await operations.downloadProposal(required(flags, 'id'), serviceOptions);
      await options.writeBinary(outputPath, bytes);
      result = { downloaded: true, output_path: outputPath, bytes: bytes.byteLength };
      break;
    }
    default:
      throw new Error(`comando_invalido:${command ?? ''}\n${USAGE}`);
  }

  write(`${JSON.stringify(result, null, 2)}\n`);
  return result;
}

export { USAGE as DOCUMENTS_CLI_USAGE };
