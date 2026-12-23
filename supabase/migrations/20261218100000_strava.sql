-- BetterU · lien avec Strava, étape 1 : se connecter, se déconnecter (plan validé par Curtis le 18/12).
--
-- Règles de Strava (API Agreement et API Policy du 01/06/2026) qui dessinent ce fichier :
--   - le secret de l'app Strava et les jetons d'une personne ne vont jamais sur le téléphone : seule
--     la fonction Supabase « strava » les manipule, avec la clé secrète du projet ;
--   - aucune sortie Strava n'est gardée ici (7 jours de cache au plus, sur le téléphone, étape 2) ;
--   - quand la personne se déconnecte, le lien est effacé tout de suite.
--
--   strava_passages  un ticket de 10 minutes, à usage unique : il relie le retour de Strava (qui
--                    n'a pas la session BetterU) au bon profil, et dit où renvoyer la personne.
--   strava_liens     un lien par profil : numéro du compte Strava, jetons, portée accordée.
--
-- Personne ne lit ces tables par l'API. L'app ne peut qu'ouvrir un ticket et savoir si elle est
-- reliée ; tout le reste est réservé à la fonction (rôle service_role).

create table prive.strava_passages (
  jeton     uuid primary key default gen_random_uuid(),
  profil    uuid not null references public.profils (id) on delete cascade,
  -- Retour dans l'app seulement : BetterU installé, Expo Go, ou la version web sur ce Mac.
  retour    text not null check (
    char_length(retour) <= 300
    and retour ~ '^((betteru|exps?)://|https?://(localhost|127\.0\.0\.1)(:[0-9]+)?/)'
  ),
  expire_le timestamptz not null default now() + interval '10 minutes'
);
alter table prive.strava_passages enable row level security; -- aucune règle : personne via l'API
revoke all on prive.strava_passages from public, anon, authenticated;

create table prive.strava_liens (
  profil         uuid primary key references public.profils (id) on delete cascade,
  athlete        bigint not null unique, -- un compte Strava ne sert qu'à un seul profil
  acces          text not null,
  renouvellement text not null,
  expire_a       timestamptz not null,
  portee         text not null,
  lie_le         timestamptz not null default now()
);
alter table prive.strava_liens enable row level security; -- aucune règle : personne via l'API
revoke all on prive.strava_liens from public, anon, authenticated;

-- ───────────────────────── pour l'app (compte connecté) ─────────────────────────
-- « Connecter Strava » : un ticket neuf (les anciens de ce profil et les périmés sont effacés).
create function public.strava_ouvrir(p_retour text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi uuid := (select auth.uid());
  j uuid;
begin
  if not exists (select 1 from public.profils where id = moi) then
    raise exception 'BetterU : pas de profil' using errcode = '42501';
  end if;
  delete from prive.strava_passages where profil = moi or expire_le < now();
  insert into prive.strava_passages (profil, retour) values (moi, p_retour) returning jeton into j;
  return j;
end;
$$;
revoke all on function public.strava_ouvrir(text) from public, anon, authenticated;
grant execute on function public.strava_ouvrir(text) to authenticated;

create function public.strava_relie()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from prive.strava_liens where profil = (select auth.uid()));
$$;
revoke all on function public.strava_relie() from public, anon, authenticated;
grant execute on function public.strava_relie() to authenticated;

-- ───────────────────────── pour la fonction « strava » seulement ─────────────────────────
-- Le ticket est rendu une seule fois, et seulement s'il n'a pas expiré.
create function public.strava_passage(p_jeton uuid)
returns table (profil uuid, retour text)
language sql
security definer
set search_path = ''
as $$
  with pris as (delete from prive.strava_passages p where p.jeton = p_jeton returning p.profil, p.retour, p.expire_le)
  select pris.profil, pris.retour from pris where pris.expire_le > now();
$$;

-- Faux si ce compte Strava est déjà relié à un autre profil.
create function public.strava_lier(p_profil uuid, p_athlete bigint, p_acces text, p_renouvellement text, p_expire_a timestamptz, p_portee text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from prive.strava_liens where athlete = p_athlete and profil <> p_profil) then
    return false;
  end if;
  insert into prive.strava_liens (profil, athlete, acces, renouvellement, expire_a, portee)
  values (p_profil, p_athlete, p_acces, p_renouvellement, p_expire_a, p_portee)
  on conflict (profil) do update set
    athlete = excluded.athlete, acces = excluded.acces, renouvellement = excluded.renouvellement,
    expire_a = excluded.expire_a, portee = excluded.portee, lie_le = now();
  return true;
end;
$$;

-- Déconnexion : le lien est effacé d'abord, puis la fonction révoque chez Strava avec ce jeton.
create function public.strava_retirer(p_profil uuid)
returns text
language sql
security definer
set search_path = ''
as $$
  with r as (delete from prive.strava_liens where profil = p_profil returning renouvellement)
  select renouvellement from r;
$$;

revoke all on function public.strava_passage(uuid) from public, anon, authenticated;
revoke all on function public.strava_lier(uuid, bigint, text, text, timestamptz, text) from public, anon, authenticated;
revoke all on function public.strava_retirer(uuid) from public, anon, authenticated;
grant execute on function public.strava_passage(uuid) to service_role;
grant execute on function public.strava_lier(uuid, bigint, text, text, timestamptz, text) to service_role;
grant execute on function public.strava_retirer(uuid) to service_role;
