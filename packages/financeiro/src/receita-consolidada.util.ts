import type { ReceitaConsolidada } from './financeiro.service';

export type PeriodoAgregacao = 'mensal' | 'trimestral' | 'anual';

/**
 * Agrega receita consolidada (mensal, na origem) por trimestre ou ano.
 * Função pura — sem I/O. `periodo: 'mensal'` retorna a entrada inalterada.
 */
export function aggregateReceita(
  receitas: ReceitaConsolidada[],
  periodo: PeriodoAgregacao
): ReceitaConsolidada[] {
  if (periodo === 'mensal') {
    return receitas;
  }

  const grouped = new Map<string, ReceitaConsolidada>();

  receitas.forEach((receita) => {
    const date = new Date(receita.competencia);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const quarter = Math.floor(month / 3) + 1;
    const key = periodo === 'anual' ? String(year) : `${year}-T${quarter}`;
    const competencia = periodo === 'anual' ? `${year}` : `${year}-T${quarter}`;
    const current =
      grouped.get(key) ??
      {
        competencia,
        receita_paga: 0,
        receita_liquidada: 0,
        receita_pendente: 0,
        receita_total_prevista: 0,
      };

    current.receita_paga += receita.receita_paga;
    current.receita_liquidada += receita.receita_liquidada;
    current.receita_pendente += receita.receita_pendente;
    current.receita_total_prevista += receita.receita_total_prevista;
    grouped.set(key, current);
  });

  return Array.from(grouped.values()).sort((a, b) => b.competencia.localeCompare(a.competencia));
}
