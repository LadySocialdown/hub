-- Revue du mois : ressenti de l'élève et répartition des piliers ajustée
-- pour le mois suivant (null = répartition calculée selon l'objectif).
alter table public.cahier_months
  add column if not exists review        jsonb not null default '{}',
  add column if not exists pillar_ratios jsonb;
