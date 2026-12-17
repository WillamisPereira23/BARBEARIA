import { supabase } from '@/lib/supabase';
import type { SubscriptionInvoice, UserSubscription } from '@/types/database';
import { useAuth } from './useAuth';
import { unwrap, useQuery } from './useQuery';

/** Assinatura e faturas do cliente logado + ações do Clube VIP */
export function useVipClub() {
  const { user } = useAuth();

  const subscription = useQuery(
    async () => {
      const res = await supabase
        .from('user_subscriptions')
        .select('*, plan:vip_plans(*)')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return unwrap<UserSubscription | null>(res);
    },
    [user?.id],
    { enabled: !!user },
  );

  const invoices = useQuery(
    async () => {
      if (!subscription.data) return [] as SubscriptionInvoice[];
      return unwrap<SubscriptionInvoice[]>(
        await supabase.from('subscription_invoices').select('*').eq('subscription_id', subscription.data.id).order('created_at', { ascending: false }),
      );
    },
    [subscription.data?.id],
    { enabled: !!user },
  );

  const sub = subscription.data;
  const isActive = !!sub && sub.status === 'ativa' && new Date(sub.current_period_end) > new Date();
  const credits = sub?.plan?.monthly_credits ?? null;

  return {
    subscription: sub,
    invoices: invoices.data ?? [],
    loading: subscription.loading || invoices.loading,
    isActive,
    creditsLeft: credits === null ? Infinity : Math.max(credits - (sub?.credits_used ?? 0), 0),
    async subscribe(planId: string) {
      const { error } = await supabase.rpc('request_subscription', { p_plan_id: planId });
      if (error) throw error;
      await subscription.refetch();
    },
    async cancel() {
      if (!sub) return;
      // cancelamento pelo cliente é feito pelo admin/gateway; aqui geramos a solicitação via WhatsApp na UI
      throw new Error('Solicite o cancelamento pelo WhatsApp da barbearia.');
    },
    refetch: async () => {
      await subscription.refetch();
      await invoices.refetch();
    },
  };
}
