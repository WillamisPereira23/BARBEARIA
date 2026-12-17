import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, Crown, MessageCircle, Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { planRules } from '@/components/landing/VipSection';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/hooks/useAuth';
import { useShopSettings, useVipPlans } from '@/hooks/useShopData';
import { useVipClub } from '@/hooks/useVipClub';
import { fmtDate, money } from '@/lib/format';
import { friendlyError } from '@/lib/supabase';
import { whatsappLink } from '@/lib/whatsapp';
import { cn } from '@/lib/cn';
import type { VipPlan } from '@/types/database';

const subTone = { ativa: 'green', pendente: 'orange', inadimplente: 'red', cancelada: 'gray' } as const;
const invTone = { paga: 'green', pendente: 'orange', falhou: 'red', estornada: 'gray' } as const;

export default function ClientVip() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const vip = useVipClub();
  const plans = useVipPlans();
  const { data: settings } = useShopSettings();
  const [confirming, setConfirming] = useState<VipPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const preselected = params.get('plano');

  const sub = vip.subscription;
  const hasOpenSub = sub && sub.status !== 'cancelada';
  const plan = sub?.plan;

  async function subscribe() {
    if (!confirming) return;
    setLoading(true);
    try {
      await vip.subscribe(confirming.id);
      toast.success('Solicitação enviada! Finalize o pagamento para ativar.');
      const msg = `Olá! Quero assinar o plano *${confirming.name}* (${money(confirming.price)}/mês). Nome: ${profile?.full_name}. Como faço o pagamento?`;
      window.open(whatsappLink(settings?.whatsapp, msg), '_blank');
      setConfirming(null);
      vip.refetch();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader title="Clube VIP" description="Prioridade na agenda, atendimentos inclusos e descontos em produtos." />

      {vip.loading ? (
        <Skeleton className="h-48" />
      ) : hasOpenSub && plan ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="card relative overflow-hidden p-6 lg:col-span-2">
            <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-gold/10 blur-3xl" />
            <div className="flex flex-wrap items-center gap-3">
              <Crown className="h-6 w-6 text-gold" />
              <h2 className="font-display text-2xl font-bold">{plan.name}</h2>
              <Badge tone={subTone[sub.status]}>{sub.status}</Badge>
            </div>
            <p className="mt-1 text-sm text-zinc-400">{planRules(plan)}</p>

            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-zinc-500">Mensalidade</dt>
                <dd className="text-lg font-semibold tabular-nums">{money(plan.price)}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">{sub.status === 'ativa' ? 'Renova em' : 'Vencimento'}</dt>
                <dd className="text-lg font-semibold">{fmtDate(sub.current_period_end, 'dd/MM/yyyy')}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Desconto em produtos</dt>
                <dd className="text-lg font-semibold">{plan.product_discount_pct}%</dd>
              </div>
            </dl>

            <div className="mt-6">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-400">Créditos usados no ciclo</span>
                <span className="font-medium tabular-nums">
                  {sub.credits_used} / {plan.monthly_credits ?? '∞'}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-500">
                <div
                  className="h-full rounded-full bg-gold"
                  style={{ width: plan.monthly_credits ? `${Math.min((sub.credits_used / plan.monthly_credits) * 100, 100)}%` : '100%', opacity: plan.monthly_credits ? 1 : 0.35 }}
                />
              </div>
            </div>

            {sub.status === 'pendente' && (
              <p className="mt-6 rounded-xl border border-orange-500/20 bg-orange-500/10 p-3 text-sm text-orange-300">
                Aguardando confirmação do pagamento. Assim que for aprovado, seus benefícios serão liberados automaticamente.
              </p>
            )}
            {sub.status === 'inadimplente' && (
              <p className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                Há uma fatura em aberto. Regularize para continuar usando os benefícios.
              </p>
            )}

            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {plan.benefits.map((b) => (
                <li key={b} className="flex gap-2 text-sm text-zinc-300">
                  <Check className="h-4 w-4 shrink-0 text-gold" /> {b}
                </li>
              ))}
            </ul>

            <a
              href={whatsappLink(settings?.whatsapp, `Olá! Gostaria de falar sobre minha assinatura ${plan.name}.`)}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-block"
            >
              <Button variant="secondary" size="sm">
                <MessageCircle className="h-4 w-4" /> Alterar ou cancelar plano
              </Button>
            </a>
          </div>

          <div className="card p-5">
            <h3 className="flex items-center gap-2 font-semibold">
              <Receipt className="h-4 w-4 text-gold" /> Faturas
            </h3>
            {vip.invoices.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">Nenhuma fatura ainda.</p>
            ) : (
              <ul className="mt-4 divide-y divide-white/5">
                {vip.invoices.map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium tabular-nums">{money(inv.amount)}</p>
                      <p className="text-xs text-zinc-500">{fmtDate(inv.paid_at ?? inv.due_date, 'dd/MM/yyyy')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {inv.payment_url && inv.status === 'pendente' && (
                        <a href={inv.payment_url} target="_blank" rel="noreferrer" className="text-xs text-gold underline">
                          Pagar
                        </a>
                      )}
                      <Badge tone={invTone[inv.status]}>{inv.status}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="card mb-6 flex items-center gap-4 p-5">
            <Crown className="h-8 w-8 shrink-0 text-gold" />
            <p className="text-sm text-zinc-300">Você ainda não é membro. Escolha um plano e tenha atendimentos inclusos todo mês.</p>
          </div>
          {plans.loading ? (
            <Skeleton className="h-80" />
          ) : !plans.data?.length ? (
            <EmptyState icon={Crown} title="Nenhum plano disponível" />
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {plans.data.map((p) => (
                <div key={p.id} className={cn('card flex flex-col p-6', (preselected === p.id || (!preselected && p.highlight)) && 'border-gold/50 shadow-gold')}>
                  <h3 className="font-display text-xl font-bold">{p.name}</h3>
                  <p className="mt-1 text-sm text-zinc-400">{p.description}</p>
                  <p className="mt-4 text-3xl font-bold tabular-nums">
                    {money(p.price)}
                    <span className="text-sm font-normal text-zinc-400">/mês</span>
                  </p>
                  <p className="mt-1 text-xs text-gold">{planRules(p)}</p>
                  <ul className="mt-5 flex-1 space-y-2 text-sm">
                    {p.benefits.map((b) => (
                      <li key={b} className="flex gap-2 text-zinc-300">
                        <Check className="h-4 w-4 shrink-0 text-gold" /> {b}
                      </li>
                    ))}
                  </ul>
                  <Button className="mt-6 w-full" variant={p.highlight ? 'primary' : 'outline'} onClick={() => setConfirming(p)}>
                    Assinar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Modal
        open={!!confirming}
        onClose={() => setConfirming(null)}
        title={`Assinar ${confirming?.name}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(null)}>Voltar</Button>
            <Button loading={loading} onClick={subscribe}>Confirmar assinatura</Button>
          </>
        }
      >
        <p className="text-sm text-zinc-300">
          Mensalidade de <strong>{money(confirming?.price)}</strong>. Após confirmar, você será direcionado ao WhatsApp para concluir o pagamento (Pix ou cartão).
          Os benefícios são ativados assim que o pagamento for aprovado.
        </p>
      </Modal>
    </>
  );
}
