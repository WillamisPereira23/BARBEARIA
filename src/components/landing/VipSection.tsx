import { Link } from 'react-router-dom';
import { Check, Crown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { money, WEEKDAYS_SHORT } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { VipPlan } from '@/types/database';

export function planRules(p: VipPlan) {
  const days = p.allowed_weekdays.length === 7 ? 'Todos os dias' : p.allowed_weekdays.map((d) => WEEKDAYS_SHORT[d]).join(', ');
  const credits = p.monthly_credits === null ? 'Ilimitado' : `${p.monthly_credits} atendimentos/mês`;
  return `${credits} · ${days}`;
}

export function VipSection({ plans, loading }: { plans?: VipPlan[]; loading: boolean }) {
  if (!loading && !plans?.length) return null;
  return (
    <section id="vip" className="relative scroll-mt-20 overflow-hidden border-t border-white/5 py-20">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,.10),transparent_60%)]" />
      <div className="container-app relative">
        <div className="text-center">
          <p className="eyebrow inline-flex items-center gap-2">
            <Crown className="h-4 w-4" /> Clube VIP
          </p>
          <h2 className="section-title mt-2">Assine e esteja sempre na régua</h2>
          <p className="mx-auto mt-3 max-w-xl text-zinc-400">Planos mensais com prioridade na agenda e descontos exclusivos em produtos.</p>
        </div>

        <div className="mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-3">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-96" />)
            : plans!.map((p) => (
                <div
                  key={p.id}
                  className={cn('card relative flex flex-col p-6', p.highlight && 'border-gold/50 bg-gradient-to-b from-gold/10 to-ink-700 shadow-gold md:-my-3 md:py-9')}
                >
                  {p.highlight && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold px-3 py-1 text-xs font-bold text-ink">Mais escolhido</span>
                  )}
                  <h3 className="font-display text-xl font-bold">{p.name}</h3>
                  <p className="mt-1 text-sm text-zinc-400">{p.description}</p>
                  <p className="mt-5">
                    <span className="text-4xl font-bold tabular-nums">{money(p.price)}</span>
                    <span className="text-sm text-zinc-400">/mês</span>
                  </p>
                  <p className="mt-1 text-xs text-gold">{planRules(p)}</p>
                  <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                    {p.benefits.map((b) => (
                      <li key={b} className="flex gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> <span className="text-zinc-300">{b}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to={`/cliente/vip?plano=${p.id}`} className="mt-7">
                    <Button variant={p.highlight ? 'primary' : 'outline'} className="w-full">
                      Quero assinar
                    </Button>
                  </Link>
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}
