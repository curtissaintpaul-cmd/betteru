-- BetterU · le portrait de profil (choix de Curtis, 18/12).
--
-- - Un des 8 portraits générés (le mannequin des scènes d'Aujourd'hui, par sport, homme ou femme) :
--   aucun visage réel n'est stocké, seulement son nom (« piste-homme », « hyrox-femme »…).
-- - null = le portrait par défaut : l'avatar dessiné pour Curtis et Malaurie, celui de son sport
--   et de son sexe pour un proche.
-- - Le groupe le voit : il se lit comme le reste du profil (le duo lit le duo, un proche lit le sien).
-- - Chacun ne change que le sien, par choisir_portrait().

alter table public.profils
  add column portrait text check (portrait ~ '^(piste|trail|salle|hyrox)-(homme|femme)$');

create function public.choisir_portrait(p_portrait text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profils set portrait = p_portrait where id = (select auth.uid());
  if not found then
    raise exception 'BetterU : aucun profil connecté' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.choisir_portrait(text) from public, anon;
grant execute on function public.choisir_portrait(text) to authenticated;
