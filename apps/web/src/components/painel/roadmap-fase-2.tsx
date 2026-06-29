'use client';

import Link from 'next/link';
import {
  ROADMAP_STATUS_LABELS,
  type RoadmapItem,
} from '@/lib/roadmap-fase-2';

export function RoadmapFase2({ itens }: { itens: RoadmapItem[] }) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      {itens.map((item) => {
        const status = ROADMAP_STATUS_LABELS[item.status];

        return (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Story {item.id}
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">{item.title}</h2>
              </div>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
              >
                {status.label}
              </span>
            </div>

            <p className="mt-4 text-sm text-slate-600">{item.objetivo}</p>
            <p className="mt-3 text-sm leading-6 text-slate-700">{item.descricao}</p>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Condicao de desbloqueio
              </p>
              <p className="mt-2 text-sm text-slate-700">{item.desbloqueio}</p>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Dependencias
              </p>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {item.dependencias.map((dependencia) => (
                  <li key={dependencia}>• {dependencia}</li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Riscos e premissas
              </p>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {item.riscos.map((risco) => (
                  <li key={risco}>• {risco}</li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-200 pt-4">
              <p className="text-sm text-slate-500">{item.referencia}</p>
              <Link
                href={`/painel/roadmap?story=${item.id}`}
                className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
              >
                Link direto
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
