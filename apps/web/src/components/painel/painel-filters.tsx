'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function PainelFilters({
  periodo,
  diasMin,
  diasMax,
  mostrarRateio,
}: {
  periodo: string;
  diasMin: number;
  diasMax: number;
  mostrarRateio: boolean;
}) {
  const [error, setError] = useState('');

  function validate(event: React.FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const data = new FormData(form);
    const min = Number(data.get('diasMin'));
    const max = Number(data.get('diasMax'));

    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 1 || max < 1 || min > max) {
      event.preventDefault();
      setError('A janela mínima deve ser menor ou igual à janela máxima.');
      return;
    }

    setError('');
  }

  return (
    <form action="/painel" onSubmit={validate} className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600" aria-live="polite">
        <span className="font-semibold uppercase tracking-[0.12em] text-slate-500">Recorte ativo</span>
        <span aria-hidden="true">•</span>
        <span>{periodo === 'mensal' ? 'Mensal' : periodo === 'trimestral' ? 'Trimestral' : 'Anual'}</span>
        <span aria-hidden="true">•</span>
        <span>previsão de {diasMin} a {diasMax} dias</span>
        <span aria-hidden="true">•</span>
        <span>{mostrarRateio ? 'com rateio de overhead' : 'sem rateio de overhead'}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(10rem,1fr)_7rem_7rem_auto_auto] lg:items-end">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
          Período
          <select name="periodo" defaultValue={periodo} className="rhub-control w-full">
            <option value="mensal">Mensal</option>
            <option value="trimestral">Trimestral</option>
            <option value="anual">Anual</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
          Janela mínima
          <input name="diasMin" type="number" min="1" defaultValue={diasMin} className="rhub-control w-full" />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
          Janela máxima
          <input name="diasMax" type="number" min="1" defaultValue={diasMax} className="rhub-control w-full" />
        </label>
        <label className="flex min-h-10 items-center gap-2 text-xs font-medium text-slate-700 sm:col-span-2 lg:col-span-1">
          <input id="painel-rateio" name="rateio" type="checkbox" value="1" defaultChecked={mostrarRateio} className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-ring" />
          <span>Exibir rateio</span>
        </label>
        <div className="flex min-h-10 items-center gap-2 sm:col-span-2 lg:col-span-1">
          <Button type="submit" size="sm">Aplicar</Button>
          <Button asChild type="button" size="sm" variant="outline">
            <Link href="/painel">Limpar</Link>
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="text-sm font-medium text-danger">{error}</p> : null}
    </form>
  );
}
