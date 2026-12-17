import { Link } from 'react-router-dom';
import { Gift, Scissors } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { useAuth } from '@/hooks/useAuth';
import { useShopSettings } from '@/hooks/useShopData';
import { cn } from '@/lib/cn';

export default function ClientLoyalty() {
  const { profile } = useAuth();
  const { data: settings, loading } = useShopSettings();
  const goal = settings?.loyalty_goal ?? 10;
  const stamps = profile?.loyalty_stamps ?? 0;
  const rewards = profile?.loyalty_rewards ?? 0;

  return (
    <>
      <PageHeader title="Cartão fidelidade" description={`A cada ${goal} atendimentos concluídos você ganha ${settings?.loyalty_reward ?? 'uma recompensa'}.`} />

      {loading ? (
        <Skeleton className="h-72" />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          {/* Cartão digital */}
          <div className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-ink-600 via-ink-700 to-ink-900 p-6 shadow-gold sm:p-8">
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold/10 blur-3xl" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="eyebrow">Fidelidade</p>
                <p className="mt-1 font-display text-2xl font-bold">{settings?.name}</p>
              </div>
              <Scissors className="h-8 w-8 text-gold" />
            </div>
            <div className="relative mt-8 grid grid-cols-5 gap-3">
              {Array.from({ length: goal }).map((_, i) => {
                const filled = i < stamps;
                const last = i === goal - 1;
                return (
                  <div
                    key={i}
                    className={cn(
                      'grid aspect-square place-items-center rounded-full border-2 transition',
                      filled ? 'border-gold bg-gold text-ink' : 'border-dashed border-white/15 text-zinc-600',
                      last && !filled && 'border-gold/40 text-gold/60',
                    )}
                    aria-label={filled ? 'Selo conquistado' : 'Selo pendente'}
                  >
                    {last ? <Gift className="h-5 w-5" /> : <Scissors className="h-4 w-4" />}
                  </div>
                );
              })}
            </div>
            <p className="relative mt-6 text-sm text-zinc-300">
              <strong className="text-gold">{stamps}</strong> de {goal} selos · faltam {Math.max(goal - stamps, 0)} para a próxima recompensa
            </p>
            <p className="relative mt-1 text-xs text-zinc-500">{profile?.full_name}</p>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <Gift className="h-8 w-8 text-gold" />
              <h3 className="mt-3 text-lg font-semibold">Recompensas disponíveis</h3>
              <p className="mt-1 text-5xl font-bold tabular-nums text-gold">{rewards}</p>
              <p className="mt-2 text-sm text-zinc-400">Use no passo de confirmação do agendamento: o serviço mais caro sai grátis.</p>
            </div>
            <Link to="/agendar" className="mt-6">
              <Button className="w-full" disabled={rewards === 0}>
                {rewards ? 'Resgatar no próximo agendamento' : 'Continue acumulando'}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
