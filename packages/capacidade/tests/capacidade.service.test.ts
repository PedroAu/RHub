import { describe, expect, it, vi } from 'vitest';
import {
  AreaCapacidadeSchema,
  ColaboradorCapacidadeSchema,
  CriarColaboradorCapacidadeSchema,
  RelatorioCapacidadeSchema,
  calcularMetricasCapacidade,
  deveAvaliarContratacao,
  parseCapacityCliArgs,
  runCapacityCli,
  type CapacityCliOperations,
} from '../src';

describe('Story 5.2 — contratos e fórmulas de capacidade', () => {
  it('mantém a taxonomia de áreas fechada', () => {
    expect(AreaCapacidadeSchema.options).toEqual([
      'comercial',
      'marketing',
      'operacional',
      'financeira',
    ]);
    expect(() => AreaCapacidadeSchema.parse('rh')).toThrow();
  });

  it('rejeita datas inexistentes mesmo quando o formato é ISO', () => {
    expect(() => CriarColaboradorCapacidadeSchema.parse({
      nome: 'Pessoa teste',
      area: 'comercial',
      jornada_semanal_horas: 40,
      vigencia_inicio: '2035-02-31',
    })).toThrow('Use uma data válida');
  });

  it('normaliza numerics do PostgREST e rejeita valores não finitos', () => {
    const collaborator = ColaboradorCapacidadeSchema.parse({
      id: '00000000-0000-4000-8000-000000000001',
      nome: 'Pessoa teste',
      area: 'financeira',
      jornada_semanal_horas: '40.00',
      vigencia_inicio: '2035-01-01',
      vigencia_fim: null,
      ativo: true,
      created_at: '2035-01-01T00:00:00Z',
      updated_at: '2035-01-01T00:00:00Z',
    });
    expect(collaborator.jornada_semanal_horas).toBe(40);

    expect(() => RelatorioCapacidadeSchema.parse({
      area: 'financeira',
      colaboradores_ativos: 1,
      capacidade_disponivel: 'valor-invalido',
      carga_prevista: 0,
      horas_reais: 0,
      capacidade_produtiva_alvo: 0,
      ocupacao_percentual: null,
      lacuna_horas: 0,
      equivalente_pessoa: null,
      faixa: 'indisponivel',
      meses_sobrecarga_consecutivos: 0,
      avaliar_contratacao: false,
    })).toThrow();
  });

  it.each([
    [128, 'dentro_meta'],
    [128.01, 'atencao'],
    [144, 'atencao'],
    [144.01, 'sobrecarga'],
  ] as const)('classifica carga %s sobre capacidade 160 como %s', (carga, faixa) => {
    const result = calcularMetricasCapacidade({
      capacidadeDisponivel: 160,
      cargaPrevista: carga,
      colaboradoresAtivos: 1,
    });

    expect(result.faixa).toBe(faixa);
  });

  it('calcula alvo, lacuna e equivalente de pessoa', () => {
    const result = calcularMetricasCapacidade({
      capacidadeDisponivel: 320,
      cargaPrevista: 300,
      colaboradoresAtivos: 2,
    });

    expect(result.capacidadeProdutivaAlvo).toBe(256);
    expect(result.ocupacaoPercentual).toBe(93.75);
    expect(result.lacunaHoras).toBe(44);
    expect(result.equivalentePessoa).toBe(0.275);
    expect(result.faixa).toBe('sobrecarga');
  });

  it('torna divisões indisponíveis quando não há capacidade', () => {
    const result = calcularMetricasCapacidade({
      capacidadeDisponivel: 0,
      cargaPrevista: 30,
      colaboradoresAtivos: 0,
    });

    expect(result.ocupacaoPercentual).toBeNull();
    expect(result.equivalentePessoa).toBeNull();
    expect(result.faixa).toBe('indisponivel');
    expect(result.lacunaHoras).toBe(30);
  });

  it('só sinaliza contratação após três meses consecutivos acima de 90% com lacuna', () => {
    expect(deveAvaliarContratacao([
      { ocupacaoPercentual: 91, lacunaHoras: 10 },
      { ocupacaoPercentual: 95, lacunaHoras: 12 },
      { ocupacaoPercentual: 92, lacunaHoras: 8 },
    ])).toBe(true);

    expect(deveAvaliarContratacao([
      { ocupacaoPercentual: 91, lacunaHoras: 10 },
      { ocupacaoPercentual: 89, lacunaHoras: 12 },
      { ocupacaoPercentual: 92, lacunaHoras: 8 },
    ])).toBe(false);
  });
});

describe('Story 5.2 — CLI First', () => {
  it('aceita opções separadas e no formato --chave=valor', () => {
    expect(parseCapacityCliArgs([
      'relatorio',
      '--inicio=2026-08-01',
      '--fim',
      '2026-08-31',
    ])).toEqual({
      command: 'relatorio',
      flags: { inicio: '2026-08-01', fim: '2026-08-31' },
    });
  });

  it('gera relatório por CLI sem depender da interface web', async () => {
    const gerarRelatorio = vi.fn().mockResolvedValue([{ area: 'comercial' }]);
    const operations = {
      criarColaborador: vi.fn(),
      listarColaboradores: vi.fn(),
      criarIndisponibilidade: vi.fn(),
      criarTipo: vi.fn(),
      listarTipos: vi.fn(),
      criarCarga: vi.fn(),
      listarCargas: vi.fn(),
      gerarRelatorio,
    } as unknown as CapacityCliOperations;
    const output: string[] = [];

    await runCapacityCli(
      ['relatorio', '--inicio', '2026-08-01', '--fim', '2026-08-31'],
      {
        client: {} as never,
        operations,
        write: (value) => output.push(value),
      },
    );

    expect(gerarRelatorio).toHaveBeenCalledWith(
      '2026-08-01',
      '2026-08-31',
      { client: {} },
    );
    expect(output.join('')).toContain('comercial');
  });

  it('rejeita opções que o comando não suporta', async () => {
    await expect(runCapacityCli(
      ['colaboradores-listar', '--area', 'comercial'],
      { client: {} as never },
    )).rejects.toThrow('opcao_desconhecida:area');
  });
});
