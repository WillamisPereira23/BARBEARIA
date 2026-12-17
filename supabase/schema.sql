-- =====================================================================
--  BARBEARIA PREMIUM - Schema completo para Supabase (PostgreSQL 15+)
--  Execute inteiro no SQL Editor do Supabase (Project > SQL Editor).
--  Idempotente na medida do possível: pode ser reexecutado em base nova.
-- =====================================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('cliente', 'barbeiro', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.appointment_status as enum ('agendado', 'em_atendimento', 'concluido', 'no_show', 'cancelado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.service_category as enum ('cabelo', 'barba', 'combo', 'tratamento');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.subscription_status as enum ('pendente', 'ativa', 'inadimplente', 'cancelada');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.transaction_type as enum ('entrada', 'saida');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- TABELAS
-- ---------------------------------------------------------------------

-- Perfis (1:1 com auth.users)
create table if not exists public.profiles (
  id                     uuid primary key references auth.users(id) on delete cascade,
  full_name              text not null default '',
  email                  text,
  phone                  text,
  avatar_url             text,
  role                   public.user_role not null default 'cliente',
  specialty              text,
  bio                    text,
  commission_service_pct numeric(5,2) not null default 40 check (commission_service_pct between 0 and 100),
  commission_product_pct numeric(5,2) not null default 10 check (commission_product_pct between 0 and 100),
  is_active              boolean not null default true,
  loyalty_stamps         int not null default 0 check (loyalty_stamps >= 0),
  loyalty_rewards        int not null default 0 check (loyalty_rewards >= 0),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- Configurações da barbearia (linha única id = 1)
create table if not exists public.shop_settings (
  id                   int primary key default 1 check (id = 1),
  name                 text not null default 'Barbearia Premium',
  tagline              text default 'Estilo, precisão e atitude.',
  phone                text,
  whatsapp             text,                     -- somente dígitos com DDI, ex: 5511999999999
  email                text,
  address              text,
  maps_url             text,
  instagram            text,
  hero_image_url       text,
  timezone             text not null default 'America/Sao_Paulo',
  -- {"0":{"open":"09:00","close":"14:00","closed":false}, ... "6":{...}}  (0 = domingo)
  opening_hours        jsonb not null default '{
     "0":{"open":"09:00","close":"14:00","closed":true},
     "1":{"open":"09:00","close":"20:00","closed":false},
     "2":{"open":"09:00","close":"20:00","closed":false},
     "3":{"open":"09:00","close":"20:00","closed":false},
     "4":{"open":"09:00","close":"20:00","closed":false},
     "5":{"open":"09:00","close":"20:00","closed":false},
     "6":{"open":"08:00","close":"18:00","closed":false}}'::jsonb,
  slot_interval_min    int not null default 15 check (slot_interval_min between 5 and 120),
  min_advance_min      int not null default 60,   -- antecedência mínima para agendar
  cancel_advance_min   int not null default 120,  -- antecedência mínima para cancelar
  max_advance_days     int not null default 30,   -- janela de agendamento
  vip_extra_days       int not null default 15,   -- VIP agenda com mais antecedência (prioridade)
  loyalty_goal         int not null default 10,   -- a cada N atendimentos
  loyalty_reward       text not null default '1 corte grátis',
  updated_at           timestamptz not null default now()
);

-- Segredos / chaves de API (somente admin; nunca exposto publicamente)
create table if not exists public.shop_secrets (
  key         text primary key,
  value       text not null,
  updated_at  timestamptz not null default now()
);

-- Serviços e combos
create table if not exists public.services (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text,
  category      public.service_category not null default 'cabelo',
  duration_min  int not null check (duration_min between 5 and 480),
  price         numeric(10,2) not null check (price >= 0),
  image_url     text,
  is_active     boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);

-- Jornada semanal do barbeiro (0 = domingo ... 6 = sábado)
create table if not exists public.barber_schedules (
  id           uuid primary key default gen_random_uuid(),
  barber_id    uuid not null references public.profiles(id) on delete cascade,
  weekday      smallint not null check (weekday between 0 and 6),
  start_time   time not null default '09:00',
  end_time     time not null default '19:00',
  lunch_start  time,
  lunch_end    time,
  is_day_off   boolean not null default false,
  unique (barber_id, weekday),
  check (end_time > start_time),
  check ((lunch_start is null and lunch_end is null) or (lunch_end > lunch_start))
);

-- Bloqueios manuais (folga, imprevisto, almoço extra)
create table if not exists public.schedule_blocks (
  id          uuid primary key default gen_random_uuid(),
  barber_id   uuid not null references public.profiles(id) on delete cascade,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  reason      text,
  created_by  uuid references public.profiles(id) default auth.uid(),
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- Planos do Clube VIP
create table if not exists public.vip_plans (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  description           text,
  price                 numeric(10,2) not null check (price >= 0),
  benefits              text[] not null default '{}',
  included_categories   public.service_category[] not null default '{cabelo}',
  allowed_weekdays      smallint[] not null default '{0,1,2,3,4,5,6}',
  monthly_credits       int,                         -- null = ilimitado
  product_discount_pct  numeric(5,2) not null default 10,
  is_active             boolean not null default true,
  highlight             boolean not null default false,
  sort_order            int not null default 0,
  created_at            timestamptz not null default now()
);

-- Assinaturas
create table if not exists public.user_subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.profiles(id) on delete cascade,
  plan_id                  uuid not null references public.vip_plans(id),
  status                   public.subscription_status not null default 'pendente',
  started_at               timestamptz not null default now(),
  current_period_start     timestamptz not null default now(),
  current_period_end       timestamptz not null default (now() + interval '1 month'),
  credits_used             int not null default 0,
  gateway                  text,                       -- mercadopago | stripe | asaas | manual
  gateway_customer_id      text,
  gateway_subscription_id  text unique,
  canceled_at              timestamptz,
  created_at               timestamptz not null default now()
);
-- Apenas 1 assinatura não-cancelada por cliente
create unique index if not exists uq_user_active_subscription
  on public.user_subscriptions(user_id) where status in ('pendente', 'ativa', 'inadimplente');

-- Faturas das assinaturas (alimentadas por webhooks)
create table if not exists public.subscription_invoices (
  id                  uuid primary key default gen_random_uuid(),
  subscription_id     uuid not null references public.user_subscriptions(id) on delete cascade,
  amount              numeric(10,2) not null,
  status              text not null default 'pendente' check (status in ('pendente', 'paga', 'falhou', 'estornada')),
  due_date            date not null default current_date,
  paid_at             timestamptz,
  payment_url         text,
  gateway_invoice_id  text unique,
  created_at          timestamptz not null default now()
);

-- Produtos / estoque
create table if not exists public.products (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  category     text not null default 'pomada',   -- pomada | oleo | shampoo | bebida | acessorio
  price        numeric(10,2) not null check (price >= 0),
  cost         numeric(10,2) not null default 0,
  stock        int not null default 0 check (stock >= 0),
  min_stock    int not null default 3,
  image_url    text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Agendamentos
create table if not exists public.appointments (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid references public.profiles(id) on delete set null,
  client_name     text not null,
  client_phone    text,
  barber_id       uuid not null references public.profiles(id),
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  status          public.appointment_status not null default 'agendado',
  total_price     numeric(10,2) not null default 0,
  discount        numeric(10,2) not null default 0,
  total_duration  int not null default 0,
  notes           text,
  payment_method  text not null default 'local' check (payment_method in ('local', 'pix', 'cartao', 'dinheiro', 'vip', 'fidelidade')),
  used_vip        boolean not null default false,
  used_loyalty    boolean not null default false,
  is_priority     boolean not null default false,
  subscription_id uuid references public.user_subscriptions(id),
  started_at      timestamptz,
  finished_at     timestamptz,
  canceled_at     timestamptz,
  created_by      uuid references public.profiles(id) default auth.uid(),
  created_at      timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Impede sobreposição de horários do mesmo barbeiro (exceto cancelados/no-show)
  constraint no_overlap exclude using gist (
    barber_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('agendado', 'em_atendimento', 'concluido'))
);

-- Itens do atendimento (serviços + produtos/upsell)
create table if not exists public.appointment_items (
  id                uuid primary key default gen_random_uuid(),
  appointment_id    uuid not null references public.appointments(id) on delete cascade,
  item_type         text not null check (item_type in ('servico', 'produto')),
  service_id        uuid references public.services(id),
  product_id        uuid references public.products(id),
  name              text not null,
  quantity          int not null default 1 check (quantity > 0),
  base_price        numeric(10,2) not null,       -- preço de tabela
  unit_price        numeric(10,2) not null,       -- preço cobrado (com descontos)
  total             numeric(10,2) generated always as (unit_price * quantity) stored,
  commission_pct    numeric(5,2) not null default 0,
  commission_value  numeric(10,2) not null default 0,
  created_at        timestamptz not null default now(),
  check ((item_type = 'servico' and service_id is not null) or (item_type = 'produto' and product_id is not null))
);

-- Fluxo de caixa
create table if not exists public.transactions (
  id               uuid primary key default gen_random_uuid(),
  type             public.transaction_type not null,
  category         text not null,   -- servico | produto | assinatura | aluguel | luz | agua | insumos | comissao | marketing | outros
  amount           numeric(10,2) not null check (amount >= 0),
  description      text,
  payment_method   text,
  appointment_id   uuid references public.appointments(id) on delete set null,
  subscription_id  uuid references public.user_subscriptions(id) on delete set null,
  barber_id        uuid references public.profiles(id) on delete set null,
  occurred_at      timestamptz not null default now(),
  created_by       uuid references public.profiles(id) default auth.uid(),
  created_at       timestamptz not null default now()
);

-- Avaliações
create table if not exists public.reviews (
  id              uuid primary key default gen_random_uuid(),
  appointment_id  uuid not null unique references public.appointments(id) on delete cascade,
  client_id       uuid not null references public.profiles(id) on delete cascade,
  barber_id       uuid not null references public.profiles(id) on delete cascade,
  rating          smallint not null check (rating between 1 and 5),
  comment         text,
  created_at      timestamptz not null default now()
);

-- Galeria (Lookbook) - imagens hospedadas na Hostinger
create table if not exists public.gallery_items (
  id          uuid primary key default gen_random_uuid(),
  image_url   text not null,
  title       text,
  barber_id   uuid references public.profiles(id) on delete set null,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ÍNDICES
-- ---------------------------------------------------------------------
create index if not exists idx_appointments_barber_start on public.appointments (barber_id, starts_at);
create index if not exists idx_appointments_client_start on public.appointments (client_id, starts_at desc);
create index if not exists idx_appointments_start        on public.appointments (starts_at);
create index if not exists idx_appointments_status       on public.appointments (status);
create index if not exists idx_items_appointment         on public.appointment_items (appointment_id);
create index if not exists idx_blocks_barber_range       on public.schedule_blocks (barber_id, starts_at, ends_at);
create index if not exists idx_schedules_barber          on public.barber_schedules (barber_id, weekday);
create index if not exists idx_transactions_occurred     on public.transactions (occurred_at desc);
create index if not exists idx_transactions_type_cat     on public.transactions (type, category);
create index if not exists idx_reviews_barber            on public.reviews (barber_id);
create index if not exists idx_subscriptions_user        on public.user_subscriptions (user_id, status);
create index if not exists idx_profiles_role             on public.profiles (role) where is_active;

-- ---------------------------------------------------------------------
-- FUNÇÕES AUXILIARES DE PAPEL (security definer => sem recursão de RLS)
-- ---------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('barbeiro', 'admin') and is_active)
$$;

-- ---------------------------------------------------------------------
-- TRIGGERS
-- ---------------------------------------------------------------------

-- Cria perfil automaticamente ao cadastrar no Supabase Auth (e-mail ou Google)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'phone',
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Impede que não-admins alterem papel, comissão, status ou fidelidade
-- SECURITY INVOKER de propósito: chamadas diretas do app rodam como "authenticated";
-- funções security definer (RPCs/triggers internos) rodam como owner e podem alterar.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.role := old.role;
    new.commission_service_pct := old.commission_service_pct;
    new.commission_product_pct := old.commission_product_pct;
    new.is_active := old.is_active;
    new.loyalty_stamps := old.loyalty_stamps;
    new.loyalty_rewards := old.loyalty_rewards;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Cria jornada padrão quando alguém vira barbeiro
create or replace function public.ensure_barber_schedule()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role in ('barbeiro', 'admin') and (tg_op = 'INSERT' or old.role = 'cliente') then
    insert into public.barber_schedules (barber_id, weekday, start_time, end_time, lunch_start, lunch_end, is_day_off)
    select new.id, d, '09:00', '19:00', '12:00', '13:00', d = 0
    from generate_series(0, 6) d
    on conflict (barber_id, weekday) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists trg_barber_schedule on public.profiles;
create trigger trg_barber_schedule
  after insert or update of role on public.profiles
  for each row execute function public.ensure_barber_schedule();

-- Mudança de status do atendimento: timestamps, caixa e fidelidade
create or replace function public.on_appointment_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_services numeric;
  v_products numeric;
  v_goal int;
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status = 'em_atendimento' then
    new.started_at := coalesce(new.started_at, now());
  elsif new.status = 'cancelado' then
    new.canceled_at := now();
    -- devolve crédito VIP e recompensa de fidelidade
    if old.used_vip and new.subscription_id is not null then
      update public.user_subscriptions set credits_used = greatest(credits_used - 1, 0) where id = new.subscription_id;
    end if;
    if old.used_loyalty and new.client_id is not null then
      update public.profiles set loyalty_rewards = loyalty_rewards + 1 where id = new.client_id;
    end if;
  elsif new.status = 'concluido' then
    new.finished_at := now();

    select coalesce(sum(total) filter (where item_type = 'servico'), 0),
           coalesce(sum(total) filter (where item_type = 'produto'), 0)
      into v_services, v_products
      from public.appointment_items where appointment_id = new.id;

    v_services := greatest(v_services - coalesce(new.discount, 0), 0);

    if v_services > 0 then
      insert into public.transactions (type, category, amount, description, payment_method, appointment_id, barber_id)
      values ('entrada', 'servico', v_services, 'Atendimento - ' || new.client_name, new.payment_method, new.id, new.barber_id);
    end if;
    if v_products > 0 then
      insert into public.transactions (type, category, amount, description, payment_method, appointment_id, barber_id)
      values ('entrada', 'produto', v_products, 'Produtos - ' || new.client_name, new.payment_method, new.id, new.barber_id);
    end if;

    -- Cartão fidelidade: +1 selo por atendimento concluído
    if new.client_id is not null then
      select loyalty_goal into v_goal from public.shop_settings where id = 1;
      v_goal := coalesce(v_goal, 10);
      update public.profiles
         set loyalty_stamps  = case when loyalty_stamps + 1 >= v_goal then 0 else loyalty_stamps + 1 end,
             loyalty_rewards = loyalty_rewards + case when loyalty_stamps + 1 >= v_goal then 1 else 0 end
       where id = new.client_id;
    end if;
  end if;

  return new;
end $$;

drop trigger if exists trg_appointment_status on public.appointments;
create trigger trg_appointment_status
  before update of status on public.appointments
  for each row execute function public.on_appointment_status_change();

-- ---------------------------------------------------------------------
-- VIEWS PÚBLICAS (expõem apenas colunas seguras)
-- ---------------------------------------------------------------------
create or replace view public.public_barbers as
  select p.id, p.full_name, p.avatar_url, p.specialty, p.bio,
         coalesce(round(avg(r.rating)::numeric, 1), 0)::numeric(3,1) as rating,
         count(r.id)::int as reviews_count
    from public.profiles p
    left join public.reviews r on r.barber_id = p.id
   where p.role in ('barbeiro', 'admin') and p.is_active
     and exists (select 1 from public.barber_schedules s where s.barber_id = p.id and not s.is_day_off)
   group by p.id;

grant select on public.public_barbers to anon, authenticated;

-- ---------------------------------------------------------------------
-- RPCs DE NEGÓCIO
-- ---------------------------------------------------------------------

-- Horários ocupados (sem dados pessoais) para cálculo de disponibilidade
create or replace function public.get_busy_slots(p_barber_ids uuid[], p_from timestamptz, p_to timestamptz)
returns table (barber_id uuid, starts_at timestamptz, ends_at timestamptz, kind text)
language sql stable security definer set search_path = public as $$
  select a.barber_id, a.starts_at, a.ends_at, 'appointment'::text
    from public.appointments a
   where a.barber_id = any(p_barber_ids)
     and a.status in ('agendado', 'em_atendimento', 'concluido')
     and a.starts_at < p_to and a.ends_at > p_from
  union all
  select b.barber_id, b.starts_at, b.ends_at, 'block'::text
    from public.schedule_blocks b
   where b.barber_id = any(p_barber_ids)
     and b.starts_at < p_to and b.ends_at > p_from
$$;

grant execute on function public.get_busy_slots(uuid[], timestamptz, timestamptz) to anon, authenticated;

-- Verifica se um barbeiro pode atender no intervalo (jornada + almoço + loja + conflitos)
create or replace function public.is_barber_available(p_barber_id uuid, p_start timestamptz, p_end timestamptz, p_ignore_appointment uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_tz text;
  v_hours jsonb;
  v_local_start timestamp;
  v_local_end timestamp;
  v_wd int;
  v_sched public.barber_schedules;
  v_day jsonb;
begin
  select timezone, opening_hours into v_tz, v_hours from public.shop_settings where id = 1;
  v_local_start := p_start at time zone v_tz;
  v_local_end   := p_end at time zone v_tz;
  if v_local_start::date <> (v_local_end - interval '1 second')::date then return false; end if;
  v_wd := extract(dow from v_local_start)::int;

  v_day := v_hours -> v_wd::text;
  if v_day is null or coalesce((v_day->>'closed')::boolean, false) then return false; end if;
  if v_local_start::time < (v_day->>'open')::time or v_local_end::time > (v_day->>'close')::time then return false; end if;

  select * into v_sched from public.barber_schedules where barber_id = p_barber_id and weekday = v_wd;
  if not found or v_sched.is_day_off then return false; end if;
  if v_local_start::time < v_sched.start_time or v_local_end::time > v_sched.end_time then return false; end if;
  if v_sched.lunch_start is not null and v_local_start::time < v_sched.lunch_end and v_local_end::time > v_sched.lunch_start then
    return false;
  end if;

  if exists (select 1 from public.schedule_blocks b
              where b.barber_id = p_barber_id and b.starts_at < p_end and b.ends_at > p_start) then
    return false;
  end if;

  if exists (select 1 from public.appointments a
              where a.barber_id = p_barber_id
                and a.status in ('agendado', 'em_atendimento', 'concluido')
                and (p_ignore_appointment is null or a.id <> p_ignore_appointment)
                and a.starts_at < p_end and a.ends_at > p_start) then
    return false;
  end if;

  return true;
end $$;

-- Cria o agendamento de forma transacional e validada no servidor
create or replace function public.create_booking(
  p_service_ids  uuid[],
  p_starts_at    timestamptz,
  p_barber_id    uuid default null,
  p_notes        text default null,
  p_use_vip      boolean default false,
  p_use_loyalty  boolean default false,
  p_client_name  text default null,     -- usados por admin/barbeiro em encaixes
  p_client_phone text default null,
  p_client_id    uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid        uuid := auth.uid();
  v_is_staff   boolean := public.is_staff();
  v_client     public.profiles;
  v_settings   public.shop_settings;
  v_duration   int;
  v_total      numeric(10,2) := 0;
  v_discount   numeric(10,2) := 0;
  v_end        timestamptz;
  v_barber     uuid;
  v_sub        record;
  v_vip_ok     boolean := false;
  v_appt_id    uuid;
  v_svc        record;
  v_commission numeric(5,2);
  v_max_price  numeric(10,2) := 0;
  v_tz_wd      int;
  v_payment    text := 'local';
begin
  if v_uid is null then raise exception 'Faça login para agendar.' using errcode = '28000'; end if;
  if p_service_ids is null or array_length(p_service_ids, 1) is null then raise exception 'Selecione ao menos um serviço.'; end if;

  select * into v_settings from public.shop_settings where id = 1;

  -- Cliente do agendamento
  if v_is_staff and (p_client_id is not null or p_client_name is not null) then
    if p_client_id is not null then select * into v_client from public.profiles where id = p_client_id; end if;
  else
    select * into v_client from public.profiles where id = v_uid;
  end if;

  -- Serviços
  select coalesce(sum(duration_min), 0), coalesce(sum(price), 0), coalesce(max(price), 0)
    into v_duration, v_total, v_max_price
    from public.services where id = any(p_service_ids) and is_active;
  if v_duration = 0 or (select count(*) from public.services where id = any(p_service_ids) and is_active) <> array_length(p_service_ids, 1) then
    raise exception 'Serviço inválido ou inativo.';
  end if;
  v_end := p_starts_at + make_interval(mins => v_duration);

  -- Assinatura VIP ativa
  -- sempre executa: sem linhas, os campos de v_sub ficam nulos
  select s.*, p.included_categories, p.allowed_weekdays, p.monthly_credits
    into v_sub
    from public.user_subscriptions s join public.vip_plans p on p.id = s.plan_id
   where s.user_id = v_client.id and s.status = 'ativa' and s.current_period_end > now()
   limit 1;

  -- Janela de agendamento (clientes)
  if not v_is_staff then
    if p_starts_at < now() + make_interval(mins => v_settings.min_advance_min) then
      raise exception 'Agendamentos exigem antecedência mínima de % minutos.', v_settings.min_advance_min;
    end if;
    if p_starts_at > now() + make_interval(days => v_settings.max_advance_days + case when v_sub.id is not null then v_settings.vip_extra_days else 0 end) then
      raise exception 'Data fora da janela de agendamento.';
    end if;
  end if;

  -- Barbeiro: escolhido ou primeiro disponível (menos ocupado no dia)
  if p_barber_id is not null then
    if not public.is_barber_available(p_barber_id, p_starts_at, v_end) then
      raise exception 'Horário indisponível para este profissional (ocupado, bloqueado ou fora da jornada). Escolha outro.' using errcode = 'P0001';
    end if;
    v_barber := p_barber_id;
  else
    select b.id into v_barber
      from public.profiles b
     where b.role in ('barbeiro', 'admin') and b.is_active
       and public.is_barber_available(b.id, p_starts_at, v_end)
     order by (select count(*) from public.appointments a
                where a.barber_id = b.id and a.status <> 'cancelado'
                  and a.starts_at::date = p_starts_at::date) asc
     limit 1;
    if v_barber is null then raise exception 'Nenhum profissional disponível neste horário.'; end if;
  end if;

  -- Uso do Clube VIP
  if p_use_vip then
    if v_sub.id is null then raise exception 'Você não possui assinatura VIP ativa.'; end if;
    v_tz_wd := extract(dow from (p_starts_at at time zone v_settings.timezone))::int;
    if not (v_tz_wd = any(v_sub.allowed_weekdays)) then raise exception 'Seu plano não cobre este dia da semana.'; end if;
    if v_sub.monthly_credits is not null and v_sub.credits_used >= v_sub.monthly_credits then
      raise exception 'Créditos do plano esgotados neste ciclo.';
    end if;
    v_vip_ok := true;
    v_payment := 'vip';
  end if;

  -- Uso da recompensa de fidelidade (serviço mais caro grátis)
  if p_use_loyalty then
    if v_client.id is null or v_client.loyalty_rewards < 1 then raise exception 'Você não possui recompensas de fidelidade.'; end if;
    v_discount := v_max_price;
    update public.profiles set loyalty_rewards = loyalty_rewards - 1 where id = v_client.id;
    if not v_vip_ok then v_payment := 'fidelidade'; end if;
  end if;

  insert into public.appointments (client_id, client_name, client_phone, barber_id, starts_at, ends_at, total_duration,
                                   notes, used_vip, used_loyalty, is_priority, subscription_id, payment_method, discount)
  values (v_client.id,
          coalesce(nullif(p_client_name, ''), v_client.full_name, 'Cliente'),
          coalesce(nullif(p_client_phone, ''), v_client.phone),
          v_barber, p_starts_at, v_end, v_duration, p_notes,
          v_vip_ok, p_use_loyalty, v_sub.id is not null, case when v_vip_ok then v_sub.id end, v_payment, v_discount)
  returning id into v_appt_id;

  select commission_service_pct into v_commission from public.profiles where id = v_barber;

  for v_svc in select * from public.services where id = any(p_service_ids) loop
    insert into public.appointment_items (appointment_id, item_type, service_id, name, quantity, base_price, unit_price, commission_pct, commission_value)
    values (v_appt_id, 'servico', v_svc.id, v_svc.name, 1, v_svc.price,
            case when v_vip_ok and v_svc.category = any(v_sub.included_categories) then 0 else v_svc.price end,
            v_commission, round(v_svc.price * v_commission / 100, 2));
  end loop;

  if v_vip_ok then
    update public.user_subscriptions set credits_used = credits_used + 1 where id = v_sub.id;
  end if;

  update public.appointments
     set total_price = greatest((select coalesce(sum(total), 0) from public.appointment_items where appointment_id = v_appt_id) - v_discount, 0)
   where id = v_appt_id;

  return v_appt_id;
end $$;

grant execute on function public.create_booking(uuid[], timestamptz, uuid, text, boolean, boolean, text, text, uuid) to authenticated;

-- Cliente cancela respeitando a antecedência mínima
create or replace function public.cancel_appointment(p_appointment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_appt public.appointments;
  v_min int;
begin
  select * into v_appt from public.appointments where id = p_appointment_id;
  if not found then raise exception 'Agendamento não encontrado.'; end if;
  if v_appt.status <> 'agendado' then raise exception 'Este agendamento não pode mais ser cancelado.'; end if;

  if public.is_admin() or v_appt.barber_id = auth.uid() then
    null; -- equipe pode cancelar a qualquer momento
  elsif v_appt.client_id = auth.uid() then
    select cancel_advance_min into v_min from public.shop_settings where id = 1;
    if v_appt.starts_at < now() + make_interval(mins => v_min) then
      raise exception 'Cancelamentos exigem % minutos de antecedência. Fale conosco pelo WhatsApp.', v_min;
    end if;
  else
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;

  update public.appointments set status = 'cancelado' where id = p_appointment_id;
end $$;

grant execute on function public.cancel_appointment(uuid) to authenticated;

-- Reagendar (admin/barbeiro)
create or replace function public.reschedule_appointment(p_appointment_id uuid, p_starts_at timestamptz, p_barber_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_appt public.appointments;
  v_barber uuid;
  v_end timestamptz;
begin
  if not public.is_staff() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into v_appt from public.appointments where id = p_appointment_id;
  if not found then raise exception 'Agendamento não encontrado.'; end if;
  if not public.is_admin() and v_appt.barber_id <> auth.uid() then raise exception 'Sem permissão.' using errcode = '42501'; end if;

  v_barber := coalesce(p_barber_id, v_appt.barber_id);
  v_end := p_starts_at + make_interval(mins => v_appt.total_duration);
  if not public.is_barber_available(v_barber, p_starts_at, v_end, p_appointment_id) then
    raise exception 'Horário indisponível para este profissional.';
  end if;
  update public.appointments set starts_at = p_starts_at, ends_at = v_end, barber_id = v_barber where id = p_appointment_id;
end $$;

grant execute on function public.reschedule_appointment(uuid, timestamptz, uuid) to authenticated;

-- Lança item extra na cadeira (upsell) com baixa de estoque e desconto VIP
create or replace function public.add_appointment_item(p_appointment_id uuid, p_product_id uuid default null, p_service_id uuid default null, p_quantity int default 1)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_appt public.appointments;
  v_prod public.products;
  v_svc  public.services;
  v_disc numeric := 0;
  v_pct  numeric(5,2);
  v_id   uuid;
begin
  select * into v_appt from public.appointments where id = p_appointment_id;
  if not found then raise exception 'Agendamento não encontrado.'; end if;
  if not (public.is_admin() or v_appt.barber_id = auth.uid()) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if v_appt.status in ('cancelado', 'no_show', 'concluido') then raise exception 'Atendimento já encerrado.'; end if;
  if p_quantity < 1 then raise exception 'Quantidade inválida.'; end if;

  if p_product_id is not null then
    select * into v_prod from public.products where id = p_product_id and is_active for update;
    if not found then raise exception 'Produto não encontrado.'; end if;
    if v_prod.stock < p_quantity then raise exception 'Estoque insuficiente (% em estoque).', v_prod.stock; end if;

    if v_appt.client_id is not null then
      select p.product_discount_pct into v_disc
        from public.user_subscriptions s join public.vip_plans p on p.id = s.plan_id
       where s.user_id = v_appt.client_id and s.status = 'ativa' and s.current_period_end > now() limit 1;
    end if;
    select commission_product_pct into v_pct from public.profiles where id = v_appt.barber_id;

    update public.products set stock = stock - p_quantity where id = v_prod.id;

    insert into public.appointment_items (appointment_id, item_type, product_id, name, quantity, base_price, unit_price, commission_pct, commission_value)
    values (p_appointment_id, 'produto', v_prod.id, v_prod.name, p_quantity, v_prod.price,
            round(v_prod.price * (1 - coalesce(v_disc, 0) / 100), 2), v_pct,
            round(v_prod.price * (1 - coalesce(v_disc, 0) / 100) * p_quantity * v_pct / 100, 2))
    returning id into v_id;
  elsif p_service_id is not null then
    select * into v_svc from public.services where id = p_service_id and is_active;
    if not found then raise exception 'Serviço não encontrado.'; end if;
    select commission_service_pct into v_pct from public.profiles where id = v_appt.barber_id;
    insert into public.appointment_items (appointment_id, item_type, service_id, name, quantity, base_price, unit_price, commission_pct, commission_value)
    values (p_appointment_id, 'servico', v_svc.id, v_svc.name, p_quantity, v_svc.price, v_svc.price, v_pct,
            round(v_svc.price * p_quantity * v_pct / 100, 2))
    returning id into v_id;
  else
    raise exception 'Informe um produto ou serviço.';
  end if;

  update public.appointments
     set total_price = greatest((select coalesce(sum(total), 0) from public.appointment_items where appointment_id = p_appointment_id) - discount, 0)
   where id = p_appointment_id;

  return v_id;
end $$;

grant execute on function public.add_appointment_item(uuid, uuid, uuid, int) to authenticated;

-- Remove item lançado (devolve estoque)
create or replace function public.remove_appointment_item(p_item_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_item public.appointment_items;
  v_appt public.appointments;
begin
  select * into v_item from public.appointment_items where id = p_item_id;
  if not found then return; end if;
  select * into v_appt from public.appointments where id = v_item.appointment_id;
  if not (public.is_admin() or v_appt.barber_id = auth.uid()) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if v_appt.status = 'concluido' then raise exception 'Atendimento já concluído.'; end if;
  if v_item.product_id is not null then
    update public.products set stock = stock + v_item.quantity where id = v_item.product_id;
  end if;
  delete from public.appointment_items where id = p_item_id;
  update public.appointments
     set total_price = greatest((select coalesce(sum(total), 0) from public.appointment_items where appointment_id = v_appt.id) - discount, 0)
   where id = v_appt.id;
end $$;

grant execute on function public.remove_appointment_item(uuid) to authenticated;

-- Venda avulsa no balcão (PDV rápido)
create or replace function public.sell_products(p_items jsonb, p_payment_method text default 'dinheiro', p_client_id uuid default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  v_item jsonb;
  v_prod public.products;
  v_qty int;
  v_disc numeric := 0;
  v_total numeric := 0;
  v_desc text := '';
begin
  if not public.is_staff() then raise exception 'Sem permissão.' using errcode = '42501'; end if;

  if p_client_id is not null then
    select p.product_discount_pct into v_disc
      from public.user_subscriptions s join public.vip_plans p on p.id = s.plan_id
     where s.user_id = p_client_id and s.status = 'ativa' and s.current_period_end > now() limit 1;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    select * into v_prod from public.products where id = (v_item->>'product_id')::uuid and is_active for update;
    if not found then raise exception 'Produto inválido.'; end if;
    if v_qty < 1 or v_prod.stock < v_qty then raise exception 'Estoque insuficiente para %.', v_prod.name; end if;
    update public.products set stock = stock - v_qty where id = v_prod.id;
    v_total := v_total + round(v_prod.price * (1 - coalesce(v_disc, 0) / 100), 2) * v_qty;
    v_desc := v_desc || v_qty || 'x ' || v_prod.name || '; ';
  end loop;

  if v_total > 0 then
    insert into public.transactions (type, category, amount, description, payment_method, barber_id)
    values ('entrada', 'produto', v_total, 'PDV: ' || v_desc, p_payment_method, auth.uid());
  end if;
  return v_total;
end $$;

grant execute on function public.sell_products(jsonb, text, uuid) to authenticated;

-- Cliente solicita assinatura (fica "pendente" até o webhook de pagamento confirmar)
create or replace function public.request_subscription(p_plan_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  if not exists (select 1 from public.vip_plans where id = p_plan_id and is_active) then raise exception 'Plano indisponível.'; end if;
  if exists (select 1 from public.user_subscriptions where user_id = auth.uid() and status in ('pendente', 'ativa', 'inadimplente')) then
    raise exception 'Você já possui uma assinatura em andamento.';
  end if;
  insert into public.user_subscriptions (user_id, plan_id, status, gateway)
  values (auth.uid(), p_plan_id, 'pendente', 'manual') returning id into v_id;
  insert into public.subscription_invoices (subscription_id, amount, status)
  select v_id, price, 'pendente' from public.vip_plans where id = p_plan_id;
  return v_id;
end $$;

grant execute on function public.request_subscription(uuid) to authenticated;

-- Admin confirma pagamento manual (ou o webhook faz o mesmo com service_role)
create or replace function public.activate_subscription(p_subscription_id uuid, p_payment_method text default 'pix')
returns void language plpgsql security definer set search_path = public as $$
declare v_sub public.user_subscriptions; v_price numeric;
begin
  -- auth.role() = 'service_role' quando chamado pelo webhook (Edge Function)
  if not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  select * into v_sub from public.user_subscriptions where id = p_subscription_id for update;
  if not found then raise exception 'Assinatura não encontrada.'; end if;
  select price into v_price from public.vip_plans where id = v_sub.plan_id;

  -- Renovação estende o ciclo vigente; ativação nova começa agora
  update public.user_subscriptions
     set status = 'ativa',
         current_period_start = now(),
         current_period_end = case when v_sub.status = 'ativa' and v_sub.current_period_end > now()
                                   then v_sub.current_period_end + interval '1 month'
                                   else now() + interval '1 month' end,
         credits_used = 0
   where id = p_subscription_id;

  update public.subscription_invoices set status = 'paga', paid_at = now()
   where id = (select id from public.subscription_invoices where subscription_id = p_subscription_id and status = 'pendente' order by created_at desc limit 1);
  if not found then
    insert into public.subscription_invoices (subscription_id, amount, status, paid_at) values (p_subscription_id, v_price, 'paga', now());
  end if;

  insert into public.transactions (type, category, amount, description, payment_method, subscription_id)
  values ('entrada', 'assinatura', v_price, 'Clube VIP', p_payment_method, p_subscription_id);
end $$;

grant execute on function public.activate_subscription(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.shop_settings         enable row level security;
alter table public.shop_secrets          enable row level security;
alter table public.services              enable row level security;
alter table public.barber_schedules      enable row level security;
alter table public.schedule_blocks       enable row level security;
alter table public.vip_plans             enable row level security;
alter table public.user_subscriptions    enable row level security;
alter table public.subscription_invoices enable row level security;
alter table public.products              enable row level security;
alter table public.appointments          enable row level security;
alter table public.appointment_items     enable row level security;
alter table public.transactions          enable row level security;
alter table public.reviews               enable row level security;
alter table public.gallery_items         enable row level security;

-- Permissões de tabela: projetos novos do Supabase não as concedem automaticamente.
-- O RLS acima e as policies abaixo continuam definindo quais linhas cada usuário acessa.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.shop_settings, public.services, public.barber_schedules,
  public.vip_plans, public.products, public.reviews, public.gallery_items to anon;
grant select, insert, update, delete on
  public.profiles, public.shop_settings, public.shop_secrets, public.services,
  public.barber_schedules, public.schedule_blocks, public.vip_plans,
  public.user_subscriptions, public.subscription_invoices, public.products,
  public.appointments, public.appointment_items, public.transactions,
  public.reviews, public.gallery_items to authenticated, service_role;

-- Limpa políticas antigas (reexecução)
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- PROFILES: cada um vê o próprio; barbeiro vê clientes da sua agenda; admin vê tudo
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin()
         or exists (select 1 from public.appointments a where a.client_id = profiles.id and a.barber_id = auth.uid()));
-- Profissionais ativos são visíveis a usuários logados (nome/foto na agenda do cliente)
create policy profiles_staff_visible on public.profiles for select to authenticated
  using (role in ('barbeiro', 'admin') and is_active);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- SHOP SETTINGS: leitura pública, escrita admin
create policy settings_read on public.shop_settings for select to anon, authenticated using (true);
create policy settings_admin on public.shop_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- SHOP SECRETS: somente admin
create policy secrets_admin on public.shop_secrets for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- SERVICES
create policy services_read on public.services for select to anon, authenticated using (is_active or public.is_admin());
create policy services_admin on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- BARBER SCHEDULES: leitura pública (disponibilidade), escrita do próprio barbeiro ou admin
create policy schedules_read on public.barber_schedules for select to anon, authenticated using (true);
create policy schedules_write on public.barber_schedules for all to authenticated
  using (public.is_admin() or (barber_id = auth.uid() and public.is_staff()))
  with check (public.is_admin() or (barber_id = auth.uid() and public.is_staff()));

-- SCHEDULE BLOCKS: equipe vê; barbeiro gerencia os seus; admin todos (público usa get_busy_slots)
create policy blocks_read on public.schedule_blocks for select to authenticated using (public.is_staff());
create policy blocks_write on public.schedule_blocks for all to authenticated
  using (public.is_admin() or (barber_id = auth.uid() and public.is_staff()))
  with check (public.is_admin() or (barber_id = auth.uid() and public.is_staff()));

-- VIP PLANS
create policy plans_read on public.vip_plans for select to anon, authenticated using (is_active or public.is_admin());
create policy plans_admin on public.vip_plans for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- SUBSCRIPTIONS: cliente vê a própria; admin tudo (criação via RPC/webhook)
create policy subs_read on public.user_subscriptions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy subs_admin on public.user_subscriptions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy invoices_read on public.subscription_invoices for select to authenticated
  using (public.is_admin() or exists (select 1 from public.user_subscriptions s where s.id = subscription_id and s.user_id = auth.uid()));
create policy invoices_admin on public.subscription_invoices for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- PRODUCTS
create policy products_read on public.products for select to anon, authenticated using (is_active or public.is_staff());
create policy products_admin on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- APPOINTMENTS: cliente vê os seus; barbeiro vê/atualiza os seus; admin tudo.
-- Inserção de clientes somente via create_booking() (security definer).
create policy appt_select on public.appointments for select to authenticated
  using (client_id = auth.uid() or barber_id = auth.uid() or public.is_admin());
create policy appt_update_barber on public.appointments for update to authenticated
  using (barber_id = auth.uid() and public.is_staff()) with check (barber_id = auth.uid());
create policy appt_admin on public.appointments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- APPOINTMENT ITEMS: visíveis a quem vê o agendamento; escrita via RPC ou admin
create policy items_select on public.appointment_items for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id
                 and (a.client_id = auth.uid() or a.barber_id = auth.uid() or public.is_admin())));
create policy items_admin on public.appointment_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- TRANSACTIONS: somente admin
create policy tx_admin on public.transactions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- REVIEWS: leitura pública; cliente avalia o próprio atendimento concluído
create policy reviews_read on public.reviews for select to anon, authenticated using (true);
create policy reviews_insert on public.reviews for insert to authenticated
  with check (client_id = auth.uid() and exists (
    select 1 from public.appointments a
     where a.id = appointment_id and a.client_id = auth.uid() and a.status = 'concluido' and a.barber_id = reviews.barber_id));
create policy reviews_admin on public.reviews for delete to authenticated using (public.is_admin());

-- GALLERY
create policy gallery_read on public.gallery_items for select to anon, authenticated using (true);
create policy gallery_write on public.gallery_items for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------
-- SUPABASE STORAGE (mídia)
--   avatars : fotos de perfil dos profissionais
--   gallery : lookbook / galeria de cortes
--   catalog : imagens de serviços, produtos e banner do site
-- Leitura pública; upload/edição/remoção apenas para equipe (barbeiro e admin).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('gallery', 'gallery', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('catalog', 'catalog', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_public_read  on storage.objects;
drop policy if exists media_staff_insert on storage.objects;
drop policy if exists media_staff_update on storage.objects;
drop policy if exists media_staff_delete on storage.objects;

create policy media_public_read on storage.objects for select to anon, authenticated
  using (bucket_id in ('avatars', 'gallery', 'catalog'));

-- Equipe envia arquivos dentro da própria pasta ({uid}/...)
create policy media_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'gallery', 'catalog')
              and public.is_staff()
              and (storage.foldername(name))[1] = auth.uid()::text);

-- Barbeiro altera/remove o que enviou; admin altera/remove qualquer arquivo
create policy media_staff_update on storage.objects for update to authenticated
  using (bucket_id in ('avatars', 'gallery', 'catalog')
         and (public.is_admin() or (public.is_staff() and owner_id = auth.uid()::text)))
  with check (bucket_id in ('avatars', 'gallery', 'catalog') and public.is_staff());

create policy media_staff_delete on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'gallery', 'catalog')
         and (public.is_admin() or (public.is_staff() and owner_id = auth.uid()::text)));

-- ---------------------------------------------------------------------
-- REALTIME (agenda ao vivo nos painéis)
-- ---------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.appointments;
exception when others then null; end $$;

-- ---------------------------------------------------------------------
-- DADOS INICIAIS (seed)
-- ---------------------------------------------------------------------
insert into public.shop_settings (id, name, phone, whatsapp, address, maps_url, instagram)
values (1, 'Barbearia Premium', '(11) 99999-9999', '5511999999999',
        'Av. Paulista, 1000 - Bela Vista, São Paulo - SP',
        'https://maps.google.com/?q=Av.+Paulista,+1000+São+Paulo', '@barbeariapremium')
on conflict (id) do nothing;

insert into public.services (name, description, category, duration_min, price, sort_order)
select * from (values
  ('Corte Clássico',        'Tesoura e máquina, acabamento na navalha e finalização.', 'cabelo'::public.service_category, 30, 50.00, 1),
  ('Corte Degradê (Fade)',  'Degradê navalhado com transição perfeita.',              'cabelo'::public.service_category, 45, 60.00, 2),
  ('Barba Completa',        'Toalha quente, navalha, óleo e balm hidratante.',       'barba'::public.service_category,  30, 40.00, 3),
  ('Pezinho / Acabamento',  'Contorno e acabamento entre cortes.',                   'cabelo'::public.service_category, 15, 20.00, 4),
  ('Combo Corte + Barba',   'O ritual completo com preço especial.',                 'combo'::public.service_category,  60, 80.00, 5),
  ('Combo Premium',         'Corte, barba, sobrancelha e hidratação.',               'combo'::public.service_category,  90, 120.00, 6),
  ('Hidratação Capilar',    'Tratamento profundo com máscara e vapor.',              'tratamento'::public.service_category, 30, 45.00, 7),
  ('Limpeza de Pele',       'Esfoliação, extração e máscara facial.',                'tratamento'::public.service_category, 40, 70.00, 8)
) v(name, description, category, duration_min, price, sort_order)
where not exists (select 1 from public.services);

insert into public.vip_plans (name, description, price, benefits, included_categories, allowed_weekdays, monthly_credits, product_discount_pct, highlight, sort_order)
select * from (values
  ('Cabelo Ilimitado', 'Cortes ilimitados de segunda a quarta.', 99.90,
     array['Cortes ilimitados (seg a qua)', '10% off em produtos', 'Prioridade na agenda'],
     '{cabelo}'::public.service_category[], '{1,2,3}'::smallint[], null::int, 10.00, false, 1),
  ('Cabelo + Barba VIP', 'Cabelo e barba ilimitados todos os dias.', 169.90,
     array['Cabelo e barba ilimitados', 'Todos os dias da semana', '15% off em produtos', 'Bebida cortesia', 'Agenda com 15 dias extras'],
     '{cabelo,barba,combo}'::public.service_category[], '{0,1,2,3,4,5,6}'::smallint[], null::int, 15.00, true, 2),
  ('Essencial 2x', 'Dois atendimentos por mês com economia.', 79.90,
     array['2 cortes por mês', '5% off em produtos'],
     '{cabelo,barba}'::public.service_category[], '{0,1,2,3,4,5,6}'::smallint[], 2, 5.00, false, 3)
) v(name, description, price, benefits, included_categories, allowed_weekdays, monthly_credits, product_discount_pct, highlight, sort_order)
where not exists (select 1 from public.vip_plans);

insert into public.products (name, category, price, cost, stock, min_stock)
select * from (values
  ('Pomada Modeladora Matte', 'pomada', 45.00, 18.00, 20, 5),
  ('Óleo para Barba',         'oleo',   39.90, 14.00, 15, 4),
  ('Shampoo Anticaspa',       'shampoo',34.90, 12.00, 10, 3),
  ('Cerveja Artesanal',       'bebida', 14.00,  6.00, 48, 12),
  ('Café Espresso',           'bebida',  6.00,  1.50, 100, 20),
  ('Água Mineral',            'bebida',  4.00,  1.00, 60, 12)
) v(name, category, price, cost, stock, min_stock)
where not exists (select 1 from public.products);

-- =====================================================================
-- PÓS-INSTALAÇÃO: torne-se admin (troque o e-mail) depois de se cadastrar no app:
--   update public.profiles set role = 'admin' where email = 'seu@email.com';
-- =====================================================================
