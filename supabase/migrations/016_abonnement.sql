-- Abonnement au studio : un client Stripe et un abonnement au plus par élève.
create table if not exists public.studio_billing (
  user_id              text primary key,
  stripe_customer_id   text not null unique,
  stripe_sub_id        text unique,
  status               text,          -- statut Stripe : active, past_due, canceled…
  period_start         timestamptz,
  period_end           timestamptz,
  cancel_at_period_end boolean not null default false,
  price_cents          int,
  updated_at           timestamptz not null default now()
);

alter table public.studio_billing enable row level security;

-- Un paiement de pack ne peut verser ses crédits qu'une seule fois.
alter table public.studio_credit_ledger add column if not exists stripe_session_id text;
create unique index if not exists uniq_studio_pack_session
  on public.studio_credit_ledger(stripe_session_id)
  where stripe_session_id is not null;
