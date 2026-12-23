-- BetterU · le code perso d'un proche, et le parcours d'accueil ouvert à Malaurie (choix de Curtis, 23/12).
--
-- - Un proche entre avec le code d'invitation ; son iPhone garde une clé. S'il change de téléphone ou
--   efface l'app, il revient avec son prénom et le code qu'il a choisi dans Profil (6 chiffres ou plus,
--   gardé par Supabase Auth sous forme d'empreinte, comme celui de Curtis et Malaurie).
-- - Pour ça le prénom désigne une seule personne : ni accent ni majuscule ne font la différence.
--   shortcut: unique dans toute l'app, à passer « unique par groupe » avec l'ouverture au public.
-- - Avant connexion, un prénom ne donne que l'adresse inventée du compte (jamais une vraie adresse), et
--   seulement si ce proche a choisi un code. Les essais de code sont limités par Supabase Auth.

create function prive.prenom_simple(texte text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(btrim(texte)), 'àâäáãéèêëîïíôöóõùûüúçñ', 'aaaaaeeeeiiioooouuuucn');
$$;

alter table public.profils add column code_le timestamptz; -- quand le proche a choisi son code perso
create unique index profils_prenom_unique on public.profils (prive.prenom_simple(prenom)) where prenom <> '';

-- Pendant l'accueil : ce prénom est-il encore libre ? (le mien compte comme libre)
create function public.prenom_libre(p_prenom text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.profils
     where prenom <> '' and prive.prenom_simple(prenom) = prive.prenom_simple(p_prenom) and id <> (select auth.uid())
  );
$$;
revoke all on function public.prenom_libre(text) from public, anon;
grant execute on function public.prenom_libre(text) to authenticated;

create function public.adresse_du_prenom(p_prenom text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text
    from public.profils p join auth.users u on u.id = p.id
   where p.proche and p.code_le is not null and p.prenom <> '' and prive.prenom_simple(p.prenom) = prive.prenom_simple(p_prenom);
$$;
revoke all on function public.adresse_du_prenom(text) from public;
grant execute on function public.adresse_du_prenom(text) to anon, authenticated;

-- Appelée juste après que Supabase Auth a accepté le code : son prénom peut désormais retrouver le compte.
create function public.code_choisi()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profils set code_le = now() where id = (select auth.uid()) and proche and prenom <> '';
  if not found then
    raise exception 'BetterU : code perso réservé à un proche qui a fini son accueil' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.code_choisi() from public, anon;
grant execute on function public.code_choisi() to authenticated;

-- Fin de l'accueil : ouvert aussi à Curtis et Malaurie, qui le refont depuis Profil. Leur prénom ne bouge
-- pas (il désigne leur compte), et leur prudence ne peut que se renforcer : la lever se décide avec Curtis.
create or replace function public.terminer_accueil(p_prenom text, p_sexe text, p_sport text, p_objectif text, p_records jsonb, p_prudent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(p_prenom, ''))) not between 1 and 40 then
    raise exception 'BetterU : prénom manquant' using errcode = '22023';
  end if;
  update public.profils
     set prenom = case when proche then btrim(p_prenom) else prenom end,
         sexe = p_sexe, sport = p_sport, objectif = p_objectif, records = coalesce(p_records, '{}'::jsonb),
         prudent = case when proche then p_prudent else coalesce(prudent, true) or coalesce(p_prudent, true) end,
         onboarde_le = now()
   where id = (select auth.uid());
  if not found then
    raise exception 'BetterU : accueil réservé à un profil connecté' using errcode = '42501';
  end if;
end;
$$;

-- Programme de base et cours réservés : chacun pour soi, duo compris.
drop policy "proche seul : choisir son programme" on public.programme_choisi;
drop policy "proche seul : changer de programme" on public.programme_choisi;
create policy "chacun : choisir son programme" on public.programme_choisi
  for insert to authenticated with check (proprietaire = (select auth.uid()));
create policy "chacun : changer de programme" on public.programme_choisi
  for update to authenticated using (proprietaire = (select auth.uid())) with check (proprietaire = (select auth.uid()));
drop policy "proche seul : noter un cours" on public.cours_reserves;
create policy "chacun : noter un cours" on public.cours_reserves
  for insert to authenticated with check (proprietaire = (select auth.uid()));
