import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Scissors } from 'lucide-react';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { CATEGORY_LABEL, duration, money } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Service, ServiceCategory } from '@/types/database';

const ORDER: ServiceCategory[] = ['cabelo', 'barba', 'combo', 'tratamento'];

export function ServicesSection({ services, loading }: { services?: Service[]; loading: boolean }) {
  const categories = useMemo(() => ORDER.filter((c) => services?.some((s) => s.category === c)), [services]);
  const [active, setActive] = useState<ServiceCategory | 'todos'>('todos');
  const list = (services ?? []).filter((s) => active === 'todos' || s.category === active);

  return (
    <section id="servicos" className="container-app scroll-mt-20 py-20">
      <p className="eyebrow">Catálogo</p>
      <h2 className="section-title mt-2">Serviços</h2>
      <p className="mt-3 max-w-xl text-zinc-400">Preços transparentes e tempo estimado para você planejar o seu dia.</p>

      <div className="scrollbar-thin mt-8 flex gap-2 overflow-x-auto pb-2">
        {(['todos', ...categories] as const).map((c) => (
          <button
            key={c}
            onClick={() => setActive(c)}
            className={cn(
              'shrink-0 rounded-full border px-4 py-2 text-sm transition',
              active === c ? 'border-gold bg-gold text-ink font-semibold' : 'border-white/10 text-zinc-300 hover:border-gold/40',
            )}
          >
            {c === 'todos' ? 'Todos' : CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />)
          : list.map((s) => (
              <Link
                to={`/agendar?servico=${s.id}`}
                key={s.id}
                className="card group flex items-start justify-between gap-4 p-5 transition hover:border-gold/30 hover:bg-ink-600"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-gold/80">{CATEGORY_LABEL[s.category]}</p>
                  <h3 className="mt-1 font-semibold text-zinc-50">{s.name}</h3>
                  {s.description && <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{s.description}</p>}
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <Clock className="h-3.5 w-3.5" /> {duration(s.duration_min)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold tabular-nums text-gold">{money(s.price)}</p>
                  <span className="mt-3 inline-block text-xs text-zinc-500 transition group-hover:text-gold">Agendar →</span>
                </div>
              </Link>
            ))}
      </div>
      {!loading && list.length === 0 && <EmptyState icon={Scissors} title="Nenhum serviço cadastrado" description="Os serviços aparecerão aqui assim que forem cadastrados no painel." />}
    </section>
  );
}
