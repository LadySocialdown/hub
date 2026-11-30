-- ============================================================
-- CAHIER DE BORD
-- Stratégie (cliente idéale, messages clés), charte éditoriale, réglages du
-- mois, campagnes, séries, idées en réserve et statistiques des contenus.
-- Le calendrier lui-même reste dans studio_publications (source = 'cahier').
-- ============================================================

-- Réglages de chaque mois (objectif, rythme, temps forts)
create table public.cahier_months (
  user_id         text not null references public.users(id) on delete cascade,
  month           text not null check (month ~ '^\d{4}-\d{2}$'),
  objective       text not null default 'visibilite' check (objective in ('visibilite', 'confiance', 'vente')),
  posts_per_week  int  not null default 5 check (posts_per_week in (3, 5, 7)),
  temps_forts     jsonb not null default '[]',
  generated_at    timestamptz,
  updated_at      timestamptz not null default now(),
  primary key (user_id, month)
);

-- Stratégie : cliente idéale et messages clés (une ligne par élève)
create table public.cahier_strategy (
  user_id     text primary key references public.users(id) on delete cascade,
  persona     jsonb not null default '{"nom":"","portrait":"","problemes":[],"envies":[],"objections":[],"mots":[]}',
  promesse    text  not null default '',
  messages    jsonb not null default '[]',
  preuves     jsonb not null default '[]',
  updated_at  timestamptz not null default now()
);

-- Charte éditoriale (une ligne par élève)
create table public.cahier_charte (
  user_id        text primary key references public.users(id) on delete cascade,
  tutoiement     boolean not null default true,
  emojis         int not null default 1 check (emojis between 0 and 2),
  chaleur        int not null default 1 check (chaleur between 0 and 4),
  legerete       int not null default 2 check (legerete between 0 and 4),
  mots_oui       jsonb not null default '[]',
  mots_non       jsonb not null default '[]',
  emojis_maison  jsonb not null default '[]',
  signature      text not null default '',
  ctas           jsonb not null default '{}',
  hashtags       jsonb not null default '{}',
  updated_at     timestamptz not null default now()
);

-- Campagnes de lancement
create table public.cahier_campaigns (
  id             uuid primary key default gen_random_uuid(),
  user_id        text not null references public.users(id) on delete cascade,
  offer          text not null,
  open_date      date not null,
  teasing_weeks  int  not null default 2 check (teasing_weeks between 1 and 3),
  open_days      int  not null default 7 check (open_days between 3 and 14),
  items          jsonb not null default '[]',
  added_at       timestamptz,
  created_at     timestamptz not null default now()
);
create index idx_cahier_campaigns_user on public.cahier_campaigns(user_id, open_date);

-- Séries récurrentes
create table public.cahier_series (
  id           uuid primary key default gen_random_uuid(),
  user_id      text not null references public.users(id) on delete cascade,
  name         text not null,
  description  text not null default '',
  weekday      int  not null default 1 check (weekday between 0 and 6),
  format       text not null default 'carrousel' check (format in ('carrousel', 'story', 'reel')),
  pillar       text not null default '',
  objective    text not null default 'Apporter de la valeur',
  active       boolean not null default true,
  ideas        jsonb not null default '[]',
  created_at   timestamptz not null default now()
);
create index idx_cahier_series_user on public.cahier_series(user_id);

-- Idées en réserve
create table public.cahier_ideas (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references public.users(id) on delete cascade,
  title       text not null,
  pillar      text not null default '',
  source      text not null default 'Idée notée',
  created_at  timestamptz not null default now()
);
create index idx_cahier_ideas_user on public.cahier_ideas(user_id, created_at);

-- Liens entre le calendrier et la stratégie, et statistiques par contenu
alter table public.studio_publications
  add column series_id        uuid references public.cahier_series(id) on delete set null,
  add column campaign_id      uuid references public.cahier_campaigns(id) on delete set null,
  add column parcours         text check (parcours in ('decouverte', 'confiance', 'vente')),
  add column problem          text not null default '',
  add column key_message      text not null default '',
  add column stats            jsonb,
  add column stats_source     text check (stats_source in ('capture', 'manuel', 'instagram')),
  add column objective_reached boolean;

-- Sécurité : chaque élève ne voit que ses lignes (même modèle que 009 et 010)
do $$
declare t text;
begin
  foreach t in array array['cahier_months', 'cahier_strategy', 'cahier_charte', 'cahier_campaigns', 'cahier_series', 'cahier_ideas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "%1$s_select_own" on public.%1$I for select using (user_id = current_setting('request.jwt.claims', true)::json->>'sub')$p$, t);
    execute format($p$create policy "%1$s_insert_own" on public.%1$I for insert with check (user_id = current_setting('request.jwt.claims', true)::json->>'sub')$p$, t);
    execute format($p$create policy "%1$s_update_own" on public.%1$I for update using (user_id = current_setting('request.jwt.claims', true)::json->>'sub')$p$, t);
    execute format($p$create policy "%1$s_delete_own" on public.%1$I for delete using (user_id = current_setting('request.jwt.claims', true)::json->>'sub')$p$, t);
  end loop;
end $$;
