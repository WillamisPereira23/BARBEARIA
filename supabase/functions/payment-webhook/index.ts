// Supabase Edge Function (Deno) - recebe webhooks de pagamento e atualiza o Clube VIP.
// Deploy:  supabase functions deploy payment-webhook --no-verify-jwt
// Secrets: supabase secrets set WEBHOOK_SECRET=... MP_ACCESS_TOKEN=... ASAAS_TOKEN=...
//
// URL a cadastrar no gateway:
//   https://<projeto>.supabase.co/functions/v1/payment-webhook?provider=asaas&secret=<WEBHOOK_SECRET>
//
// Convenção: ao criar a cobrança/assinatura no gateway, envie o id da `user_subscriptions`
// como referência externa (Asaas: externalReference | Mercado Pago: external_reference |
// Stripe: metadata.subscription_id).

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

type Normalized = { subscriptionId: string; event: 'paid' | 'overdue' | 'canceled' | 'ignored'; invoiceId?: string; amount?: number; method?: string };

async function normalize(provider: string, body: any): Promise<Normalized | null> {
  switch (provider) {
    case 'asaas': {
      const p = body.payment ?? {};
      const map: Record<string, Normalized['event']> = {
        PAYMENT_CONFIRMED: 'paid', PAYMENT_RECEIVED: 'paid', PAYMENT_OVERDUE: 'overdue',
        PAYMENT_DELETED: 'canceled', SUBSCRIPTION_DELETED: 'canceled',
      };
      return { subscriptionId: p.externalReference ?? body.subscription?.externalReference, event: map[body.event] ?? 'ignored', invoiceId: p.id, amount: p.value, method: p.billingType?.toLowerCase() };
    }
    case 'mercadopago': {
      // MP envia só o id; buscamos o pagamento para ler status e referência
      if (body.type !== 'payment' || !body.data?.id) return null;
      const res = await fetch(`https://api.mercadopago.com/v1/payments/${body.data.id}`, {
        headers: { Authorization: `Bearer ${Deno.env.get('MP_ACCESS_TOKEN')}` },
      });
      const pay = await res.json();
      const event = pay.status === 'approved' ? 'paid' : pay.status === 'rejected' ? 'overdue' : pay.status === 'cancelled' ? 'canceled' : 'ignored';
      return { subscriptionId: pay.external_reference, event, invoiceId: String(pay.id), amount: pay.transaction_amount, method: pay.payment_type_id };
    }
    case 'stripe': {
      // Em produção valide a assinatura com stripe.webhooks.constructEvent (header stripe-signature)
      const obj = body.data?.object ?? {};
      const subId = obj.metadata?.subscription_id ?? obj.subscription_details?.metadata?.subscription_id;
      const map: Record<string, Normalized['event']> = {
        'invoice.paid': 'paid', 'invoice.payment_failed': 'overdue', 'customer.subscription.deleted': 'canceled',
      };
      return { subscriptionId: subId, event: map[body.type] ?? 'ignored', invoiceId: obj.id, amount: (obj.amount_paid ?? 0) / 100, method: 'cartao' };
    }
  }
  return null;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (url.searchParams.get('secret') !== Deno.env.get('WEBHOOK_SECRET')) {
    return new Response('unauthorized', { status: 401 });
  }
  const provider = url.searchParams.get('provider') ?? 'asaas';
  const body = await req.json().catch(() => ({}));
  const n = await normalize(provider, body);
  if (!n || !n.subscriptionId || n.event === 'ignored') return Response.json({ ok: true, ignored: true });

  // Idempotência: fatura já processada
  if (n.invoiceId) {
    const { data: existing } = await supabase.from('subscription_invoices').select('id,status').eq('gateway_invoice_id', n.invoiceId).maybeSingle();
    if (existing?.status === 'paga' && n.event === 'paid') return Response.json({ ok: true, duplicate: true });
  }

  if (n.event === 'paid') {
    const { error } = await supabase.rpc('activate_subscription', { p_subscription_id: n.subscriptionId, p_payment_method: n.method ?? 'pix' });
    if (error) return Response.json({ error: error.message }, { status: 400 });
    if (n.invoiceId) {
      await supabase.from('subscription_invoices').update({ gateway_invoice_id: n.invoiceId })
        .eq('subscription_id', n.subscriptionId).is('gateway_invoice_id', null).eq('status', 'paga');
    }
    await supabase.from('user_subscriptions').update({ gateway: provider }).eq('id', n.subscriptionId);
  } else if (n.event === 'overdue') {
    await supabase.from('user_subscriptions').update({ status: 'inadimplente' }).eq('id', n.subscriptionId);
  } else if (n.event === 'canceled') {
    await supabase.from('user_subscriptions').update({ status: 'cancelada', canceled_at: new Date().toISOString() }).eq('id', n.subscriptionId);
  }
  return Response.json({ ok: true });
});
