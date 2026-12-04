-- Semaine type de l'élève : ses jours de publication et le format de chaque jour,
-- avec une heure par format. Null = rythme par défaut selon posts_per_week.
alter table public.studio_settings
  add column if not exists week_template jsonb;
