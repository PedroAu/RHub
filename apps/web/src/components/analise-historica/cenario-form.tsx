'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type IndicatorOption = { code: string; label: string; value: number | null };

export function CenarioForm({ indicators }: { indicators: IndicatorOption[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(formData: FormData) {
    setSaving(true);
    setMessage(null);
    const selected = indicators.find((item) => item.code === formData.get('indicatorCode'));
    const response = await fetch('/api/knowledge/analysis/scenarios', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: formData.get('name'),
        indicatorCode: formData.get('indicatorCode'),
        baselineValue: Number(formData.get('baselineValue') ?? selected?.value ?? 0),
        multiplier: Number(formData.get('multiplier') ?? 1),
        additive: Number(formData.get('additive') ?? 0),
        confidence: Number(formData.get('confidence') ?? 0.5),
      }),
    });
    setSaving(false);
    if (!response.ok) {
      setMessage('Não foi possível registrar o cenário.');
      return;
    }
    setMessage('Cenário registrado.');
    router.refresh();
  }

  return (
    <form action={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="lg:col-span-2"><label htmlFor="cenario-name" className="text-xs font-semibold text-slate-600">Nome</label><input id="cenario-name" name="name" required maxLength={160} className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" placeholder="Crescimento conservador" /></div>
      <div><label htmlFor="cenario-indicator" className="text-xs font-semibold text-slate-600">Indicador</label><select id="cenario-indicator" name="indicatorCode" required className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm">{indicators.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></div>
      <div><label htmlFor="cenario-multiplier" className="text-xs font-semibold text-slate-600">Multiplicador</label><input id="cenario-multiplier" name="multiplier" type="number" min="0" step="0.01" defaultValue="1" className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" /></div>
      <div><label htmlFor="cenario-additive" className="text-xs font-semibold text-slate-600">Ajuste absoluto</label><input id="cenario-additive" name="additive" type="number" step="0.01" defaultValue="0" className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" /></div>
      <div><label htmlFor="cenario-baseline" className="text-xs font-semibold text-slate-600">Baseline</label><input id="cenario-baseline" name="baselineValue" type="number" step="0.01" required className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" /></div>
      <div><label htmlFor="cenario-confidence" className="text-xs font-semibold text-slate-600">Confiança (0–1)</label><input id="cenario-confidence" name="confidence" type="number" min="0" max="1" step="0.01" defaultValue="0.5" className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" /></div>
      <div className="flex items-end"><button type="submit" disabled={saving} className="rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{saving ? 'Registrando…' : 'Registrar cenário'}</button></div>
      {message ? <p className="text-sm text-slate-600 sm:col-span-2 lg:col-span-5" role="status">{message}</p> : null}
    </form>
  );
}
