import { useState } from 'react';
import { Table2, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface Series {
  key: string;
  label: string;
  /** cor validada contra a superfície #181B20 (scripts de validação de paleta) */
  color: string;
}

export interface StackedDatum {
  label: string;
  values: Record<string, number>;
}

interface Props {
  data: StackedDatum[];
  series: Series[];
  format: (v: number) => string;
  height?: number;
}

/**
 * Barras empilhadas acessíveis: legenda, total por barra, tooltip ao passar o mouse/tocar,
 * 2px de respiro entre segmentos e alternância para visão em tabela.
 */
export function StackedBarChart({ data, series, format, height = 240 }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const totals = data.map((d) => series.reduce((n, s) => n + (d.values[s.key] ?? 0), 0));
  const max = Math.max(...totals, 1);
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-xs text-zinc-300">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /> {s.label}
            </li>
          ))}
        </ul>
        <button
          onClick={() => setAsTable(!asTable)}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
        >
          {asTable ? <BarChart3 className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />}
          {asTable ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </div>

      {asTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Período</th>
                {series.map((s) => (
                  <th key={s.key} className="py-2 pr-4 text-right font-medium">{s.label}</th>
                ))}
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 tabular-nums">
              {data.map((d, i) => (
                <tr key={d.label}>
                  <td className="py-2 pr-4 capitalize text-zinc-300">{d.label}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-2 pr-4 text-right text-zinc-400">{format(d.values[s.key] ?? 0)}</td>
                  ))}
                  <td className="py-2 text-right font-semibold text-zinc-100">{format(totals[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative flex gap-2" style={{ height: height + 28 }}>
          {/* eixo Y recessivo */}
          <div className="relative w-14 shrink-0 text-right text-[10px] tabular-nums text-zinc-500" style={{ height }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-1" style={{ bottom: `${(t / top) * 100}%`, transform: 'translateY(50%)' }}>
                {compact(t)}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0 border-t border-white/5" style={{ bottom: 28 + (t / top) * height }} />
            ))}
            <div className="absolute inset-x-0 top-0 flex items-end gap-2 sm:gap-4" style={{ height }}>
              {data.map((d, i) => (
                <div
                  key={d.label}
                  className="group relative flex h-full flex-1 cursor-default flex-col justify-end"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onTouchStart={() => setHover(i)}
                >
                  {totals[i] > 0 && (
                    <span className="mb-1 text-center text-[10px] font-medium tabular-nums text-zinc-400">{compact(totals[i])}</span>
                  )}
                  <div className="mx-auto flex w-full max-w-[44px] flex-col-reverse gap-[2px]" style={{ height: `${(totals[i] / top) * 100}%` }}>
                    {series.map((s, si) => {
                      const v = d.values[s.key] ?? 0;
                      if (!v) return null;
                      const isTop = series.slice(si + 1).every((x) => !(d.values[x.key] ?? 0));
                      return (
                        <div
                          key={s.key}
                          className={cn('w-full transition-opacity', hover !== null && hover !== i && 'opacity-40', isTop && 'rounded-t-[4px]')}
                          style={{ background: s.color, flexGrow: v, flexBasis: 0, minHeight: 2 }}
                        />
                      );
                    })}
                  </div>
                  {hover === i && (
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-44 -translate-x-1/2 rounded-xl border border-white/10 bg-ink-900 p-3 text-xs shadow-xl">
                      <p className="mb-1.5 font-semibold capitalize text-zinc-100">{d.label}</p>
                      {series.map((s) => (
                        <p key={s.key} className="flex items-center justify-between gap-2 text-zinc-400">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} /> {s.label}
                          </span>
                          <span className="tabular-nums text-zinc-200">{format(d.values[s.key] ?? 0)}</span>
                        </p>
                      ))}
                      <p className="mt-1.5 flex justify-between border-t border-white/10 pt-1.5 font-semibold text-zinc-100">
                        <span>Total</span>
                        <span className="tabular-nums">{format(totals[i])}</span>
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 flex gap-2 sm:gap-4">
              {data.map((d) => (
                <span key={d.label} className="flex-1 text-center text-[11px] capitalize text-zinc-500">{d.label}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function niceTicks(max: number) {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

function compact(v: number) {
  return v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : String(Math.round(v));
}
