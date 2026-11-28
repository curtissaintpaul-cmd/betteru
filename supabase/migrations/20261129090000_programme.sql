-- BetterU · marche 1B, étape 3 : préparation hebdomadaire et programme de 4 semaines.
--
-- Analogie : chaque dimanche, le coach glisse dans le compartiment de chacun une nouvelle feuille
-- de route pour les 4 semaines à venir. Les anciennes feuilles restent dans le casier (historique) :
-- l'app lit seulement la plus récente.
--
--   programmes       une feuille par profil et par préparation : du lundi au dimanche 4 semaines
--                    plus tard, avec le résumé de ce qui a changé.
--   seances_prevues  le contenu de la feuille, jour par jour : open gym préparés (blocs et
--                    exercices), cours coachés et sorties de course (Curtis), sans contenu.
--
-- Le programme est PRIVÉ (PRD, section 9) : chacun ne lit que le sien. Personne n'écrit depuis l'app :
-- la préparation range le programme depuis le Mac, après le contrôle de sécurité et l'accord de Curtis.
--
-- Barrière de prudence, ici aussi appliquée PAR LA BASE : une séance prévue pour un profil prudent
-- qui contiendrait un exercice de vigilance forte ou inconnue, ou hors bibliothèque, est REFUSÉE à
-- l'enregistrement. Aucune donnée dans ce fichier.

-- ───────────────────────── programmes ─────────────────────────
create table public.programmes (
  id           uuid primary key,
  proprietaire uuid not null references public.profils (id) on delete cascade,
  du           date not null check (extract(isodow from du) = 1), -- un lundi
  au           date not null,
  prepare_le   timestamptz not null,
  resume       text not null check (char_length(resume) between 1 and 2000),
  recu_le      timestamptz not null default now(),
  constraint quatre_semaines check (au = du + 27),
  unique (id, proprietaire) -- pour que chaque séance prévue appartienne au même profil que sa feuille
);
create index programmes_proprietaire_prepare on public.programmes (proprietaire, prepare_le desc);
alter table public.programmes enable row level security;
revoke all on public.programmes from public, anon, authenticated;
grant select on public.programmes to authenticated;

create policy "propriétaire seul : lire ses programmes"
  on public.programmes for select to authenticated
  using (proprietaire = (select auth.uid()));

-- ───────────────────────── seances_prevues ─────────────────────────
-- L'identifiant d'une séance (ex. « og-2026-11-30 ») est gardé d'une préparation à l'autre quand
-- la séance ne change pas : une séance déjà validée garde ainsi son lien.
create table public.seances_prevues (
  programme    uuid not null,
  id           text not null check (id ~ '^[a-z0-9-]{3,80}$'),
  proprietaire uuid not null,
  jour         date not null,
  nature       text not null check (nature in ('open-gym', 'cours', 'course')),
  titre        text not null check (char_length(titre) between 1 and 120),
  objectif     text check (char_length(objectif) <= 400),
  duree_min    integer check (duree_min between 5 and 240),
  cle          boolean not null default false,
  blocs        jsonb not null default '[]' check (jsonb_typeof(blocs) = 'array'),
  primary key (programme, id),
  foreign key (programme, proprietaire) references public.programmes (id, proprietaire) on delete cascade,
  constraint contenu_selon_nature check ((nature = 'open-gym') = (jsonb_array_length(blocs) > 0)),
  constraint cle_course_seulement check (not cle or nature = 'course')
);
create index seances_prevues_proprietaire_jour on public.seances_prevues (proprietaire, jour);
-- Index de la clé étrangère (programme, propriétaire) : l'app lit les séances d'un programme.
create index seances_prevues_programme_proprietaire on public.seances_prevues (programme, proprietaire);
alter table public.seances_prevues enable row level security;
revoke all on public.seances_prevues from public, anon, authenticated;
grant select on public.seances_prevues to authenticated;

create policy "propriétaire seul : lire ses séances prévues"
  on public.seances_prevues for select to authenticated
  using (proprietaire = (select auth.uid()));

-- ───────────────────────── Barrière de prudence à l'enregistrement ─────────────────────────
-- Lit la prudence directement dans la liste des comptes (le Mac n'est pas un « membre »).
-- Profil introuvable dans la liste = prudent.
create function prive.controler_seance_prevue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prudent boolean;
  interdits text;
begin
  select coalesce(
    (select c.prudence from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where p.id = new.proprietaire),
    true
  ) into prudent;
  if not prudent then
    return new;
  end if;

  select string_agg(coalesce(ex ->> 'nom', '?'), ', ') into interdits
    from jsonb_array_elements(new.blocs) bloc,
         jsonb_array_elements(bloc -> 'exercices') ex
   where (bloc ->> 'finisher')::boolean is true
      or ex -> 'numero' is null
      or jsonb_typeof(ex -> 'numero') <> 'number'
      or not exists (
        select 1 from public.exercices e
         where e.numero = (ex ->> 'numero')::integer
           and e.vigilance in ('faible', 'moderee')
      );
  if interdits is not null then
    raise exception 'BetterU : séance % refusée pour un profil prudent (%)', new.id, interdits using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function prive.controler_seance_prevue() from public, anon, authenticated;

create trigger betteru_prudence_seance_prevue
  before insert or update on public.seances_prevues
  for each row execute function prive.controler_seance_prevue();
