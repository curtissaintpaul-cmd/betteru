-- BetterU · l'armoire : les 6 programmes de base (onboarding, lot 0), rangés dans le schéma privé.
--
-- Le contenu est privé : il est chargé depuis le Mac (scripts/charger-programmes.mjs), jamais écrit
-- dans Git. Personne ne lit ces tables directement ; seule la fonction programme_de_base() en sort
-- un programme, et seulement dans la version qui convient à la personne qui le demande.
--
-- programmes_de_base : le modèle entier (consignes, semaines, jours, sorties de course).
-- seances_de_base    : chaque séance d'exercices TELLE QU'ELLE SERA DONNÉE (exercicesDonnes() de
--                      src/regles/modele.ts), par niveau, par bloc, version normale et version prudente.
-- La barrière refuse une version prudente qui contiendrait une fiche interdite : hors bibliothèque,
-- « forte » ou « inconnue », une variante plus risquée que l'exercice, ou plus de 2 « modérée ».

create table prive.programmes_de_base (
  cle text primary key check (cle in ('reprise', 'forme', 'force', 'route', 'trail', 'hybride')),
  titre text not null,
  version integer not null check (version > 0),
  modele jsonb not null,
  charge_le timestamptz not null default now()
);

create table prive.seances_de_base (
  cle text not null references prive.programmes_de_base (cle) on delete cascade,
  seance text not null,
  niveau text not null check (niveau in ('debut', 'regulier', 'confirme')),
  bloc smallint not null check (bloc between 1 and 3),
  prudent boolean not null,
  blocs jsonb not null check (jsonb_typeof(blocs) = 'array'),
  primary key (cle, seance, niveau, bloc, prudent)
);

alter table prive.programmes_de_base enable row level security;
alter table prive.seances_de_base enable row level security;
revoke all on prive.programmes_de_base, prive.seances_de_base from public, anon, authenticated;

create or replace function prive.controler_seance_de_base()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  interdits text;
  moderees integer;
begin
  if not new.prudent then
    return new;
  end if;
  select string_agg(coalesce(x ->> 'nom', '?'), ', ') into interdits
    from jsonb_array_elements(new.blocs) bloc,
         jsonb_array_elements(bloc -> 'exercices') ex,
         lateral (
           select ex, null::jsonb
           union all
           select ex -> sens, ex from unnest(array['facile', 'dure']) as sens where jsonb_typeof(ex -> sens) = 'object'
         ) as y(x, base)
   where jsonb_typeof(x -> 'numero') is distinct from 'number'
      or not exists (select 1 from public.exercices e where e.numero = (x ->> 'numero')::integer and e.vigilance in ('faible', 'moderee'))
      or (base is not null and exists (
        select 1 from public.exercices ev, public.exercices eb
         where ev.numero = (x ->> 'numero')::integer and eb.numero = (base ->> 'numero')::integer
           and ev.vigilance = 'moderee' and eb.vigilance = 'faible'
      ));
  if interdits is not null then
    raise exception 'BetterU : séance de base % (%, bloc %) refusée pour un profil prudent (%)', new.seance, new.niveau, new.bloc, interdits using errcode = '23514';
  end if;
  select count(*) into moderees
    from jsonb_array_elements(new.blocs) bloc, jsonb_array_elements(bloc -> 'exercices') ex
   where exists (select 1 from public.exercices e where e.numero = (ex ->> 'numero')::integer and e.vigilance = 'moderee');
  if moderees > 2 then
    raise exception 'BetterU : séance de base % (%, bloc %) : % exercices « modérée », 2 au plus pour un profil prudent', new.seance, new.niveau, new.bloc, moderees using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function prive.controler_seance_de_base() from public, anon, authenticated;

create trigger controler_seance_de_base
  before insert or update on prive.seances_de_base
  for each row execute function prive.controler_seance_de_base();

-- Le programme de la personne connectée : le modèle sans le détail des séances d'exercices (qui
-- contient les versions non prudentes), puis ces séances telles que données à SON profil. La
-- prudence vient de comptes_autorises ; inconnue, elle vaut « prudent ».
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
  select coalesce(
    (select c.prudence from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where p.id = auth.uid()),
    true
  ) into v_prudent;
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
revoke all on function public.programme_de_base(text, text) from public, anon;
grant execute on function public.programme_de_base(text, text) to authenticated;
