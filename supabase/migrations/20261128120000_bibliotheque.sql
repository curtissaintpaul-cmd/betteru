-- BetterU · marche 1B, étape 2 : bibliothèque initiale et fiches exercices.
--
-- Analogie : une étagère commune dans le casier. Les deux membres peuvent y lire, personne n'y
-- écrit depuis l'app : le contenu est rangé depuis le Mac (préparation), jamais par un iPhone.
--
--   exercices     une fiche par exercice : à quoi il sert, manière de le faire, sources…
--                 et son niveau de « vigilance » (faible, modérée, forte, inconnue).
--   inspirations  une fiche par séance reçue (T01…, V01…), matière première du coach.
--
-- Barrière de prudence, appliquée PAR LA BASE : un profil marqué « prudence » ne reçoit jamais
-- les exercices de vigilance forte ou inconnue, même si l'écran se trompait. Par défaut, tout
-- profil est prudent (en cas d'oubli, on protège) : la levée se fait au chargement des données,
-- depuis le Mac. Ce fichier ne contient aucune donnée personnelle ni aucune fiche : le contenu
-- est privé et se charge à part.

-- ───────────────────────── Prudence par profil (schéma privé) ─────────────────────────
alter table prive.comptes_autorises
  add column prudence boolean not null default true;

-- Prudence du compte connecté. Inconnu (pas de profil, profil hors liste) = prudent.
create function prive.prudence()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select c.prudence
       from public.profils p
       join prive.comptes_autorises c on c.prenom = p.prenom
      where p.id = (select auth.uid())),
    true
  );
$$;
revoke all on function prive.prudence() from public, anon;
grant execute on function prive.prudence() to authenticated;

-- Prudence d'un prénom donné, pour que l'app sache quoi afficher (avertissement, ligne « Pour… »).
-- Réservée aux membres ; un prénom inconnu est prudent.
create function prive.prudence_de(prenom_cherche text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not (select prive.est_membre()) then null
    else coalesce((select c.prudence from prive.comptes_autorises c where c.prenom = prenom_cherche), true)
  end;
$$;
revoke all on function prive.prudence_de(text) from public, anon;
grant execute on function prive.prudence_de(text) to authenticated;

-- Point d'entrée de l'app : la prudence des deux profils. Fonction « invoker » : elle lit
-- public.profils avec les droits de celui qui appelle, donc seulement pour un membre.
create function public.prudences()
returns table (prenom text, prudence boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.prenom, prive.prudence_de(p.prenom) from public.profils p order by p.prenom;
$$;
revoke all on function public.prudences() from public, anon;
grant execute on function public.prudences() to authenticated;

-- ───────────────────────── exercices ─────────────────────────
create table public.exercices (
  numero         integer primary key check (numero between 1 and 9999),
  nom            text not null check (char_length(nom) between 1 and 200),
  famille        text not null check (famille in (
                   'jambes', 'force', 'corps-entier', 'bras', 'gainage', 'dos', 'sauts', 'cardio', 'mobilite')),
  vigilance      text not null default 'inconnue'
                 check (vigilance in ('faible', 'moderee', 'forte', 'inconnue')),
  vigilance_pourquoi text check (char_length(vigilance_pourquoi) <= 400),
  -- Contenu de la fiche : objectif, étapes, points clés, muscles, matériel, variantes,
  -- chaque consigne avec sa source (un guide, une séance T/V, ou « ajout du coach »).
  fiche          jsonb not null check (jsonb_typeof(fiche) = 'object'),
  origines       text[] not null default '{}'
                 check (array_to_string(origines, ',') ~ '^([TV][0-9]{2}(,[TV][0-9]{2})*)?$'),
  ajout_du_coach boolean not null default false, -- exercice absent des séances, ajouté par le coach
  lien           text check (lien ~ '^https://'),  -- vide = inconnu
  mis_a_jour     timestamptz not null default now()
);
comment on column public.exercices.vigilance is
  'Niveau de prudence de l''exercice (PRD §5). forte et inconnue ne sont jamais envoyées à un profil prudent.';
alter table public.exercices enable row level security;
revoke all on public.exercices from public, anon, authenticated;
grant select on public.exercices to authenticated;

create policy "membres : lire les exercices permis à leur profil"
  on public.exercices for select to authenticated
  using (
    (select prive.est_membre())
    and (vigilance in ('faible', 'moderee') or not (select prive.prudence()))
  );

-- ───────────────────────── inspirations (fiches de séance) ─────────────────────────
create table public.inspirations (
  code       text primary key check (code ~ '^[TV][0-9]{2}$'),
  titre      text not null check (char_length(titre) between 1 and 200),
  fiche      jsonb not null check (jsonb_typeof(fiche) = 'object'),
  mis_a_jour timestamptz not null default now()
);
alter table public.inspirations enable row level security;
revoke all on public.inspirations from public, anon, authenticated;
grant select on public.inspirations to authenticated;

create policy "membres : lire les inspirations"
  on public.inspirations for select to authenticated
  using ((select prive.est_membre()));

-- Aucune règle insert / update / delete, et aucun droit d'écriture : l'app ne peut que lire.
