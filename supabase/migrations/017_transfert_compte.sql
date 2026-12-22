-- Transfère tout ce qui appartient à un compte vers un nouvel identifiant de connexion
-- (même personne, même email). Sert au passage de Clerk en production, où chaque
-- compte reçoit un nouvel identifiant. Tout passe ou rien ne change (une transaction).
create or replace function public.transfer_user(old_id text, new_id text)
returns void
language plpgsql
set search_path = public
as $$
declare
  t record;
  old_email text;
begin
  select email into old_email from public.users where id = old_id for update;
  if old_email is null then
    raise exception 'Compte introuvable : %', old_id;
  end if;

  -- L'email est unique : le nouveau compte le reçoit une fois l'ancien supprimé.
  insert into public.users (id, email, name, role, subscription_status, created_at)
  select new_id, 'transfert:' || new_id, name, role, subscription_status, created_at
  from public.users where id = old_id;

  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables b using (table_schema, table_name)
    where c.table_schema = 'public' and c.column_name = 'user_id'
      and c.data_type = 'text' and b.table_type = 'BASE TABLE'
  loop
    execute format('update public.%I set user_id = $1 where user_id = $2', t.table_name) using new_id, old_id;
  end loop;

  delete from public.users where id = old_id;
  update public.users set email = old_email where id = new_id;
end;
$$;

-- Réservée au serveur (service_role).
revoke execute on function public.transfer_user(text, text) from public, anon, authenticated;
grant execute on function public.transfer_user(text, text) to service_role;
