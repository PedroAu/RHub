import type { SupabaseClient } from '@supabase/supabase-js';
import {
  criarColaboradorCapacidade,
  criarIndisponibilidadeCapacidade,
  criarItemCargaCapacidade,
  criarTipoAtividadeCapacidade,
  gerarRelatorioCapacidade,
  listarColaboradoresCapacidade,
  listarItensCargaCapacidade,
  listarTiposAtividadeCapacidade,
} from './capacidade.service.ts';

const USAGE = `Uso: npm run epic5:capacidade -- <comando> [opções]

Comandos:
  colaborador-criar --nome <texto> --area <area> --jornada-semanal <horas> [--inicio-vigencia <YYYY-MM-DD>] [--fim-vigencia <YYYY-MM-DD>]
  colaboradores-listar
  indisponibilidade-criar --colaborador-id <uuid> --data <YYYY-MM-DD> --motivo <motivo> --horas <n>
  tipo-criar --area <area> --nome <texto> --esforco <horas>
  tipos-listar
  carga-criar --tipo-id <uuid> --data <YYYY-MM-DD> --quantidade <n> [--descricao <texto>] [--horas-reais <n>]
  cargas-listar --inicio <YYYY-MM-DD> --fim <YYYY-MM-DD>
  relatorio --inicio <YYYY-MM-DD> --fim <YYYY-MM-DD>`;

type Flags = Record<string, string>;

const COMMAND_OPTIONS: Record<string, ReadonlySet<string>> = {
  'colaborador-criar': new Set(['nome', 'area', 'jornada-semanal', 'inicio-vigencia', 'fim-vigencia']),
  'colaboradores-listar': new Set(),
  'indisponibilidade-criar': new Set(['colaborador-id', 'data', 'motivo', 'horas', 'observacao']),
  'tipo-criar': new Set(['area', 'nome', 'esforco']),
  'tipos-listar': new Set(),
  'carga-criar': new Set(['tipo-id', 'data', 'quantidade', 'descricao', 'horas-reais']),
  'cargas-listar': new Set(['inicio', 'fim']),
  relatorio: new Set(['inicio', 'fim']),
};

export type CapacityCliOperations = {
  criarColaborador: typeof criarColaboradorCapacidade;
  listarColaboradores: typeof listarColaboradoresCapacidade;
  criarIndisponibilidade: typeof criarIndisponibilidadeCapacidade;
  criarTipo: typeof criarTipoAtividadeCapacidade;
  listarTipos: typeof listarTiposAtividadeCapacidade;
  criarCarga: typeof criarItemCargaCapacidade;
  listarCargas: typeof listarItensCargaCapacidade;
  gerarRelatorio: typeof gerarRelatorioCapacidade;
};

const defaultOperations: CapacityCliOperations = {
  criarColaborador: criarColaboradorCapacidade,
  listarColaboradores: listarColaboradoresCapacidade,
  criarIndisponibilidade: criarIndisponibilidadeCapacidade,
  criarTipo: criarTipoAtividadeCapacidade,
  listarTipos: listarTiposAtividadeCapacidade,
  criarCarga: criarItemCargaCapacidade,
  listarCargas: listarItensCargaCapacidade,
  gerarRelatorio: gerarRelatorioCapacidade,
};

export function parseCapacityCliArgs(argv: string[]) {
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

function requiredNumber(flags: Flags, name: string) {
  const value = Number(required(flags, name));
  if (!Number.isFinite(value)) throw new Error(`numero_invalido:${name}`);
  return value;
}

export async function runCapacityCli(
  argv: string[],
  options: {
    client: SupabaseClient;
    write?: (value: string) => void;
    operations?: CapacityCliOperations;
  },
) {
  const { command, flags } = parseCapacityCliArgs(argv);
  const allowedOptions = command ? COMMAND_OPTIONS[command] : undefined;
  if (allowedOptions) {
    const unsupportedOption = Object.keys(flags).find((flag) => !allowedOptions.has(flag));
    if (unsupportedOption) throw new Error(`opcao_desconhecida:${unsupportedOption}`);
  }
  const write = options.write ?? ((value: string) => process.stdout.write(value));
  const operations = options.operations ?? defaultOperations;
  const serviceOptions = { client: options.client };
  let result: unknown;

  switch (command) {
    case 'colaborador-criar':
      result = await operations.criarColaborador({
        nome: required(flags, 'nome'),
        area: required(flags, 'area') as never,
        jornada_semanal_horas: requiredNumber(flags, 'jornada-semanal'),
        vigencia_inicio: flags['inicio-vigencia'],
        vigencia_fim: flags['fim-vigencia'],
      }, serviceOptions);
      break;
    case 'colaboradores-listar':
      result = await operations.listarColaboradores(serviceOptions);
      break;
    case 'indisponibilidade-criar':
      result = await operations.criarIndisponibilidade({
        colaborador_id: required(flags, 'colaborador-id'),
        data: required(flags, 'data'),
        motivo: required(flags, 'motivo') as never,
        horas: requiredNumber(flags, 'horas'),
        observacao: flags.observacao,
      }, serviceOptions);
      break;
    case 'tipo-criar':
      result = await operations.criarTipo({
        area: required(flags, 'area') as never,
        nome: required(flags, 'nome'),
        esforco_padrao_horas: requiredNumber(flags, 'esforco'),
      }, serviceOptions);
      break;
    case 'tipos-listar':
      result = await operations.listarTipos(serviceOptions);
      break;
    case 'carga-criar':
      result = await operations.criarCarga({
        tipo_atividade_id: required(flags, 'tipo-id'),
        data: required(flags, 'data'),
        descricao: flags.descricao,
        quantidade: requiredNumber(flags, 'quantidade'),
        horas_reais: flags['horas-reais'] === undefined
          ? undefined
          : requiredNumber(flags, 'horas-reais'),
      }, serviceOptions);
      break;
    case 'cargas-listar':
      result = await operations.listarCargas(
        required(flags, 'inicio'),
        required(flags, 'fim'),
        serviceOptions,
      );
      break;
    case 'relatorio':
      result = await operations.gerarRelatorio(
        required(flags, 'inicio'),
        required(flags, 'fim'),
        serviceOptions,
      );
      break;
    default:
      throw new Error(`comando_invalido:${command ?? ''}\n${USAGE}`);
  }

  write(`${JSON.stringify(result, null, 2)}\n`);
  return result;
}

export { USAGE as CAPACITY_CLI_USAGE };
