# Barbearia Premium — SaaS de agendamento e gestão

React + Vite + TypeScript + Tailwind (frontend estático para a **Hostinger**) · **100% Supabase** (Postgres, Auth, Storage, RLS, Realtime).

> Documentação completa (banco, regras de negócio, histórico de alterações e guia de ajustes): [docs/DOCUMENTACAO.md](docs/DOCUMENTACAO.md)

## Estrutura

```
BARBEARIA/
├─ public/.htaccess              # rewrite SPA + cache + HTTPS (vai junto no dist/)
├─ supabase/
│  ├─ schema.sql                 # tabelas, índices, RLS, triggers, RPCs, buckets do Storage e dados iniciais
│  └─ functions/payment-webhook/ # Edge Function p/ Asaas, Mercado Pago e Stripe
└─ src/
   ├─ contexts/AuthContext.tsx   # sessão + perfil + papel
   ├─ hooks/                     # useAuth, useAppointments, useVipClub, useStorage, useShopData, useQuery
   ├─ lib/                       # supabase, slots (disponibilidade), whatsapp, format
   ├─ components/                # ui/, layout/, landing/, booking/, charts/
   └─ pages/                     # public/, client/, barber/, admin/
```

## 1. Supabase

1. Crie um projeto em https://supabase.com.
2. **SQL Editor** → cole e execute `supabase/schema.sql` inteiro (pode reexecutar sem perder dados). Ele também cria os buckets `avatars`, `gallery` e `catalog` do Storage com suas políticas.
3. **Authentication → URL Configuration**: em *Site URL* coloque `https://seudominio.com.br`; em *Redirect URLs* adicione `https://seudominio.com.br/**` e `http://localhost:5173/**`.
4. **Google OAuth (opcional)**: em *Authentication → Providers → Google*, informe o Client ID/Secret do Google Cloud. A URL de callback do Google é `https://<projeto>.supabase.co/auth/v1/callback`.
5. Cadastre-se no app e torne-se administrador:
   ```sql
   update public.profiles set role = 'admin' where email = 'seu@email.com';
   ```
6. Barbeiros: cada um cria a conta no site; o admin promove em **Admin → Equipe → Adicionar profissional**. Uma jornada padrão (seg–sáb 9h–19h, almoço 12h–13h) é criada automaticamente.

> O admin também é tratado como profissional (pode atender). Se o dono não atende, marque todos os dias como folga em **Equipe → Jornada**.

## 2. Frontend

Crie o arquivo `.env` na raiz do projeto com os dados de *Project Settings → API* do Supabase:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-key-publica
```

```bash
npm install
npm run dev               # http://localhost:5173
npm run build             # gera dist/
```

## 3. Deploy na Hostinger

1. `npm run build`.
2. Envie **o conteúdo** de `dist/` (inclusive o `.htaccess` oculto) para `public_html/`.

O `.htaccess` redireciona todas as rotas para o `index.html` (F5 em `/admin/agenda` funciona).

## Imagens (Supabase Storage)

| Bucket | Uso | Upload |
|---|---|---|
| `avatars` | fotos dos profissionais | barbeiro / admin |
| `gallery` | lookbook da landing page | barbeiro / admin |
| `catalog` | serviços, produtos e banner do site | barbeiro / admin |

- Leitura pública (as URLs públicas ficam salvas nas tabelas do Postgres).
- Cada profissional grava só na própria pasta (`{uid}/...`); barbeiro remove o que enviou e admin remove qualquer arquivo.
- Limite de 5 MB e somente JPG/PNG/WEBP, aplicado pelo próprio bucket.
- O hook `useStorage` redimensiona para no máximo 1920px e converte para WebP antes de enviar.
- Clientes não enviam foto (regra do enunciado); o avatar do Google é usado quando houver login social.

## 4. Pagamentos do Clube VIP (opcional)

Fluxo atual: o cliente solicita o plano (fica `pendente`) e é levado ao WhatsApp; o admin confirma o pagamento em **Admin → Clube VIP → Confirmar pgto**, o que ativa o ciclo, quita a fatura e lança a entrada no caixa.

Para automatizar com um gateway:
```bash
supabase functions deploy payment-webhook --no-verify-jwt
supabase secrets set WEBHOOK_SECRET=um-segredo-longo MP_ACCESS_TOKEN=...
```
Webhook: `https://<projeto>.supabase.co/functions/v1/payment-webhook?provider=asaas|mercadopago|stripe&secret=...`.
Envie o `id` da `user_subscriptions` como referência externa da cobrança. Para Stripe, adicione a validação da assinatura `stripe-signature` antes de ir para produção.

## Regras de negócio (no banco)

| Regra | Onde |
|---|---|
| Sem sobreposição de horários por barbeiro | `exclude using gist` em `appointments` + `is_barber_available()` |
| Horário da loja, jornada, almoço, bloqueios, antecedência mínima, janela de dias | `create_booking()` (o servidor revalida tudo o que a tela calcula em `src/lib/slots.ts`) |
| "Sem preferência": profissional com menos atendimentos no dia | `create_booking()` |
| VIP: dias permitidos, créditos/mês, serviços cobertos a R$ 0, +dias de agenda, prioridade | `create_booking()` |
| VIP: desconto automático em produtos | `add_appointment_item()` / `sell_products()` |
| Fidelidade: +1 selo por atendimento concluído; a cada N, 1 recompensa | trigger `on_appointment_status_change` |
| Cancelamento devolve crédito VIP e recompensa | mesmo trigger |
| Conclusão lança entradas (serviços/produtos) no caixa | mesmo trigger |
| Baixa e devolução de estoque | `add_appointment_item()`, `remove_appointment_item()`, `sell_products()` |
| Cliente não altera papel, comissão nem fidelidade | trigger `protect_profile_fields` |
| Clientes veem só os próprios dados; barbeiro vê a própria agenda; admin vê tudo | políticas RLS |

Agenda e painéis atualizam em tempo real via Supabase Realtime (tabela `appointments`).
