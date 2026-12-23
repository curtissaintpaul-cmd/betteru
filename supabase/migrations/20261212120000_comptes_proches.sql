-- BetterU · les comptes des proches (onboarding, marche B ; choix de Curtis du 09/12 et du 12/12).
--
-- - Un proche entre avec le code d'invitation du groupe (un code par groupe, 10 places, 30 jours),
--   créé par Curtis depuis le Mac. Son iPhone invente une adresse <identifiant>@betteru.invalid et
--   une clé secrète qu'il garde : pas de mot de passe à retenir.
-- - Au casier : prénom, sexe, sport, objectif, records et un oui/non « prudent » (une gêne cochée) ;
--   niveau, jours, sortie longue et piste sont déjà dans programme_choisi. Gênes, âge, taille,
--   poids et pacte restent sur le téléphone.
-- - Un proche ne voit rien de Curtis et Malaurie, et eux ne voient rien de lui : « membre » veut
--   désormais dire « membre du duo » (Curtis, Malaurie). Le groupe viendra avec #42.
-- - La prudence se lit par identifiant dans profils.prudent, plus par prénom (deux « Curtis »
--   pourraient exister). Inconnue, elle vaut toujours « prudent ».
-- - Curtis et Malaurie ne peuvent ni finir l'accueil ni choisir un programme de base : un essai de
--   l'accueil depuis leur Profil ne peut pas remplacer leur vrai programme.

-- ───────────────────────── profils ─────────────────────────
alter table public.profils
  drop constraint profils_prenom_check,
  drop constraint profils_prenom_key,
  add constraint profils_prenom_longueur check (char_length(prenom) <= 40),
  add column proche boolean not null default false,
  add column invite_par uuid references public.profils (id) on delete set null,
  add column prudent boolean, -- null = inconnu = prudent
  add column sexe text check (sexe in ('h', 'f', 'n')),
  add column sport text check (sport in ('muscu', 'route', 'trail', 'hybride')),
  add column objectif text check (char_length(objectif) <= 20),
  add column records jsonb check (jsonb_typeof(records) = 'object'),
  add column onboarde_le timestamptz;

update public.profils p set prudent = c.prudence from prive.comptes_autorises c where c.prenom = p.prenom;

-- Membre = membre du duo (Curtis, Malaurie). Un proche a un profil, mais n'est pas membre.
create or replace function prive.est_membre()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profils where id = (select auth.uid()) and not proche);
$$;

drop policy "membres : lire les deux profils" on public.profils;
create policy "membres : lire les profils du duo"
  on public.profils for select to authenticated
  using ((select prive.est_membre()) and not proche);
create policy "chacun : lire son profil"
  on public.profils for select to authenticated
  using (id = (select auth.uid()));

-- Avant connexion, l'écran à deux profils ne voit que les prénoms du duo, jamais ceux des proches.
drop policy "avant connexion : savoir quels prénoms ont un code" on public.profils;
create policy "avant connexion : savoir quels prénoms du duo ont un code"
  on public.profils for select to anon
  using (not proche);

-- ───────────────────────── invitations ─────────────────────────
create table prive.invitations (
  code       text primary key check (code ~ '^[A-Z0-9]{6}$'),
  invite_par uuid not null references public.profils (id) on delete cascade,
  places     integer not null default 10 check (places >= 0),
  expire_le  timestamptz not null default now() + interval '30 days',
  cree_le    timestamptz not null default now()
);
alter table prive.invitations enable row level security; -- aucune règle : personne via l'API
revoke all on prive.invitations from public, anon, authenticated;

-- Création du profil, par la base seule : le duo comme avant, un proche avec une invitation valide.
create or replace function prive.nouveau_compte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte prive.comptes_autorises%rowtype;
  hote uuid;
begin
  select * into compte from prive.comptes_autorises where email = lower(new.email);
  if found then
    insert into public.profils (id, prenom, avatar, prudent) values (new.id, compte.prenom, compte.avatar, compte.prudence);
    return new;
  end if;
  if lower(new.email) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@betteru\.invalid$' then
    raise exception 'BetterU : compte non autorisé' using errcode = '42501';
  end if;
  update prive.invitations set places = places - 1
   where code = upper(btrim(coalesce(new.raw_user_meta_data ->> 'invitation', ''))) and places > 0 and expire_le > now()
  returning invite_par into hote;
  if hote is null then
    raise exception 'BetterU : invitation invalide' using errcode = '42501';
  end if;
  insert into public.profils (id, prenom, avatar, proche, invite_par) values (new.id, '', 'proche', true, hote);
  return new;
end;
$$;

-- Fin de l'accueil d'un proche : ses réponses partagées. Refusé pour Curtis et Malaurie.
create function public.terminer_accueil(p_prenom text, p_sexe text, p_sport text, p_objectif text, p_records jsonb, p_prudent boolean)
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
     set prenom = btrim(p_prenom), sexe = p_sexe, sport = p_sport, objectif = p_objectif,
         records = coalesce(p_records, '{}'::jsonb), prudent = p_prudent, onboarde_le = now()
   where id = (select auth.uid()) and proche;
  if not found then
    raise exception 'BetterU : accueil réservé à un proche connecté' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.terminer_accueil(text, text, text, text, jsonb, boolean) from public, anon;
grant execute on function public.terminer_accueil(text, text, text, text, jsonb, boolean) to authenticated;

-- Le programme de base ne se choisit que sur un compte de proche.
drop policy "propriétaire seul : choisir son programme" on public.programme_choisi;
drop policy "propriétaire seul : changer de programme" on public.programme_choisi;
create policy "proche seul : choisir son programme" on public.programme_choisi
  for insert to authenticated with check (proprietaire = (select auth.uid()) and not (select prive.est_membre()));
create policy "proche seul : changer de programme" on public.programme_choisi
  for update to authenticated using (proprietaire = (select auth.uid()))
  with check (proprietaire = (select auth.uid()) and not (select prive.est_membre()));

-- ───────────────────────── bibliothèque : ouverte à tout profil ─────────────────────────
drop policy "membres : lire les exercices permis à leur profil" on public.exercices;
create policy "profils : lire les exercices permis à leur profil"
  on public.exercices for select to authenticated
  using (
    exists (select 1 from public.profils where id = (select auth.uid()))
    and (vigilance in ('faible', 'moderee') or not (select prive.prudence()))
  );
drop policy "membres : lire les inspirations" on public.inspirations;
create policy "profils : lire les inspirations"
  on public.inspirations for select to authenticated
  using (exists (select 1 from public.profils where id = (select auth.uid())));

-- ───────────────────────── prudence par identifiant ─────────────────────────
create or replace function prive.prudence()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select prudent from public.profils where id = (select auth.uid())), true);
$$;

-- Même fonction qu'au 11/12 (variantes), seule la lecture de la prudence change.
create or replace function prive.controler_seance_prevue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prudent boolean;
  interdits text;
begin
  select coalesce((select p.prudent from public.profils p where p.id = new.proprietaire), true) into prudent;
  if not prudent then
    return new;
  end if;

  select string_agg(coalesce(x ->> 'nom', '?'), ', ') into interdits
    from jsonb_array_elements(new.blocs) bloc,
         jsonb_array_elements(bloc -> 'exercices') ex,
         -- L'exercice prévu (sans base), puis chacune de ses variantes (avec l'exercice comme base).
         lateral (
           select ex, null::jsonb
           union all
           select ex -> niveau, ex
             from unnest(array['facile', 'dure']) as niveau
            where jsonb_typeof(ex -> niveau) = 'object'
         ) as y(x, base)
   where (bloc ->> 'finisher')::boolean is true
      or x -> 'numero' is null
      or jsonb_typeof(x -> 'numero') <> 'number'
      or not exists (
        select 1 from public.exercices e
         where e.numero = (x ->> 'numero')::integer
           and e.vigilance in ('faible', 'moderee')
      )
      or (base is not null and jsonb_typeof(base -> 'numero') = 'number' and exists (
        select 1 from public.exercices ev, public.exercices eb
         where ev.numero = (x ->> 'numero')::integer
           and eb.numero = (base ->> 'numero')::integer
           and ev.vigilance = 'moderee' and eb.vigilance = 'faible'
      ));
  if interdits is not null then
    raise exception 'BetterU : séance % refusée pour un profil prudent (%)', new.id, interdits using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Même fonction qu'au 11/12 (armoire), seule la lecture de la prudence change.
create or replace function public.programme_de_base(p_cle text, p_niveau text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_prudent boolean;
  m jsonb;
begin
  if auth.uid() is null then
    raise exception 'BetterU : connexion requise' using errcode = '42501';
  end if;
  select coalesce((select p.prudent from public.profils p where p.id = auth.uid()), true) into v_prudent;
  select modele into m from prive.programmes_de_base where cle = p_cle;
  if m is null then
    return null;
  end if;
  -- Séances d'exercices : on ne garde que titre, objectif et difficulté ; les séances de course restent.
  m := jsonb_set(m, '{seances}', (
    select coalesce(jsonb_object_agg(k, case when v ? 'blocs' then v - 'blocs' else v end), '{}'::jsonb)
      from jsonb_each(m -> 'seances') as s(k, v)
  ));
  return m || jsonb_build_object(
    'prudent', v_prudent,
    'niveau', p_niveau,
    'donnees', (
      select coalesce(jsonb_agg(jsonb_build_object('seance', d.seance, 'bloc', d.bloc, 'blocs', d.blocs) order by d.seance, d.bloc), '[]'::jsonb)
        from prive.seances_de_base d
       where d.cle = p_cle and d.niveau = p_niveau and d.prudent = v_prudent
    )
  );
end;
$$;

-- ───────────────────────── vitrine et notifications : le duo seulement ─────────────────────────
-- Un proche range sa vitrine (pour le futur groupe, #42), mais personne ne la lit encore.
drop policy "membres : lire la vitrine des deux" on public.duo;
create policy "membres : lire la vitrine du duo"
  on public.duo for select to authenticated
  using ((select prive.est_membre()) and exists (select 1 from public.profils p where p.id = duo.proprietaire and not p.proche));

create or replace function prive.membres_du_groupe(profil uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profils p where p.id <> profil and not p.proche;
$$;

create or replace function prive.notifier_seance_faite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prenom text;
  autre uuid;
begin
  if not new.faite or new.jour < (now() at time zone 'Europe/Paris')::date - 1
     or (select p.proche from public.profils p where p.id = new.proprietaire) then
    return null;
  end if;
  select p.prenom into prenom from public.profils p where p.id = new.proprietaire;
  for autre in select p.id from public.profils p where p.id <> new.proprietaire and not p.proche loop
    perform prive.notifier(
      autre,
      prenom,
      -- « Open gym fait. … » ; sans type connu : « Séance faite. … »
      coalesce(new.type || ' fait', 'Séance faite') || '. Un mot pour l’encourager ?',
      '/duo'
    );
  end loop;
  return null;
end;
$$;

-- La prudence telle que l'app l'affiche : la sienne (proche compris, par identifiant), celles du duo
-- pour Curtis et Malaurie.
create or replace function public.prudences()
returns table (prenom text, prudence boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.prenom, case when p.id = (select auth.uid()) then coalesce(p.prudent, true) else prive.prudence_de(p.prenom) end
    from public.profils p order by p.prenom;
$$;
