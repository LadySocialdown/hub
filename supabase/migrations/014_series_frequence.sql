-- Rythme d'une série : chaque semaine, 2 fois par mois ou 1 fois par mois.
-- month_weeks : quelles occurrences du jour dans le mois (1 à 4, -1 = la dernière).
alter table public.cahier_series
  add column if not exists frequency   text  not null default 'hebdo' check (frequency in ('hebdo', 'bimensuel', 'mensuel')),
  add column if not exists month_weeks int[] not null default '{}';
