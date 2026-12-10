-- Bêta testeuses : ajoutées par email depuis l'admin, activées à leur première connexion.
create table if not exists public.beta_testers (
  email        text primary key,
  until        date not null,
  credits      int  not null default 0,
  note         text,
  user_id      text,
  created_at   timestamptz not null default now(),
  activated_at timestamptz
);

-- Avis envoyés depuis le bouton « Donner mon avis ».
create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null,
  email      text,
  kind       text not null check (kind in ('bug', 'idee', 'jaime', 'autre')),
  page       text,
  message    text not null,
  status     text not null default 'nouveau' check (status in ('nouveau', 'traite')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on public.feedback (created_at desc);

alter table public.beta_testers enable row level security;
alter table public.feedback enable row level security;
