-- BetterU · marche 1B, étape 1 : casier commun, code personnel, deux profils séparés.
--
-- Analogie : un casier à trois compartiments.
--   profils        l'étiquette sur la porte : prénom et avatar, lisibles par les deux.
--   seances_faites le compartiment privé : seul son propriétaire l'ouvre (raison d'une absence,
--                  ressenti, problèmes). Même l'autre profil ne peut pas le lire.
--   duo            la vitrine commune : faite ou non, type, durée, bien passée. Lisible par les
--                  deux, écrite seulement par son propriétaire.
--
-- Les règles sont appliquées PAR LA BASE (sécurité au niveau des lignes, « RLS »), pas par l'écran.
-- Le projet n'accorde aucun droit automatique aux nouvelles tables : chaque droit est écrit ici,
-- et seulement ce qui sert. Aucune mise à jour ni suppression depuis l'app : une séance enregistrée
-- n'est jamais écrasée. Aucune donnée personnelle ni secret dans ce fichier : les deux adresses
-- ci-dessous sont inventées (domaine réservé « .invalid », qui ne reçoit jamais de mail).

-- ───────────────────────── Schéma privé (jamais exposé par l'API) ─────────────────────────
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;
grant usage on schema prive to authenticated; -- pour la fonction est_membre() des règles ci-dessous

-- Les deux seuls comptes qui peuvent exister. Toute autre inscription est refusée par la base.
create table prive.comptes_autorises (
  email  text primary key check (email = lower(email)),
  prenom text not null unique,
  avatar text not null
);
alter table prive.comptes_autorises enable row level security; -- aucune règle : personne via l'API
revoke all on prive.comptes_autorises from public, anon, authenticated;

insert into prive.comptes_autorises (email, prenom, avatar) values
  ('curtis@betteru.invalid', 'Curtis', 'curtis'),
  ('malaurie@betteru.invalid', 'Malaurie', 'malaurie');

-- ───────────────────────── profils ─────────────────────────
create table public.profils (
  id      uuid primary key references auth.users (id) on delete cascade,
  prenom  text not null unique check (prenom in ('Curtis', 'Malaurie')),
  avatar  text not null,
  cree_le timestamptz not null default now()
);
alter table public.profils enable row level security;
revoke all on public.profils from public, anon, authenticated;

-- Avant d'avoir tapé un code, l'app doit savoir si ce prénom a déjà choisi le sien
-- (« Choisis ton code » ou « Ton code »). Elle ne voit que la colonne prénom.
grant select (prenom) on public.profils to anon;
create policy "avant connexion : savoir quels prénoms ont un code"
  on public.profils for select to anon
  using (true);

-- Un membre est un compte connecté qui possède un profil.
-- « security definer » : lit profils sans repasser par ses propres règles (sinon boucle infinie).
create function prive.est_membre()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profils where id = (select auth.uid()));
$$;
revoke all on function prive.est_membre() from public, anon;
grant execute on function prive.est_membre() to authenticated;

grant select on public.profils to authenticated;
create policy "membres : lire les deux profils"
  on public.profils for select to authenticated
  using ((select prive.est_membre()));

-- Création du profil : uniquement par la base, au moment où le compte est créé.
create function prive.nouveau_compte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte prive.comptes_autorises%rowtype;
begin
  select * into compte from prive.comptes_autorises where email = lower(new.email);
  if not found then
    raise exception 'BetterU : compte non autorisé' using errcode = '42501';
  end if;
  insert into public.profils (id, prenom, avatar) values (new.id, compte.prenom, compte.avatar);
  return new;
end;
$$;
revoke all on function prive.nouveau_compte() from public, anon, authenticated;

create trigger betteru_nouveau_compte
  after insert on auth.users
  for each row execute function prive.nouveau_compte();

-- ───────────────────────── seances_faites (privé) ─────────────────────────
-- Miroir de src/regles/validation.ts (type Validation). L'identifiant est créé sur l'iPhone :
-- renvoyer deux fois la même séance ne crée pas de doublon.
create table public.seances_faites (
  id           uuid primary key,
  proprietaire uuid not null default auth.uid() references public.profils (id) on delete cascade,
  seance_id    text not null check (char_length(seance_id) between 1 and 100),
  jour         date not null,
  faite        boolean not null,
  raison       text check (raison in ('maladie', 'autre')),
  ressenti     text check (ressenti in ('facile', 'moyen', 'dur')),
  bien_passee  boolean,
  problemes    text[] not null default '{}'
               check (problemes <@ array['trop-dur', 'gene', 'fatigue', 'temps', 'materiel', 'autre']),
  notee_le     timestamptz not null, -- moment de la validation, sur l'iPhone
  recue_le     timestamptz not null default now(), -- moment où le casier l'a reçue
  -- Mêmes règles que reponsesCompletes() : pas faite → une raison et rien d'autre ;
  -- faite → ressenti + bien passée, et au moins un problème si elle ne s'est pas bien passée.
  constraint seance_coherente check (
    (not faite and raison is not null and ressenti is null and bien_passee is null and cardinality(problemes) = 0)
    or (
      faite and raison is null and ressenti is not null and bien_passee is not null
      and (bien_passee = (cardinality(problemes) = 0))
    )
  )
);
create index seances_faites_proprietaire_jour on public.seances_faites (proprietaire, jour);
alter table public.seances_faites enable row level security;
revoke all on public.seances_faites from public, anon, authenticated;
grant select, insert on public.seances_faites to authenticated;

create policy "propriétaire seul : lire ses séances"
  on public.seances_faites for select to authenticated
  using (proprietaire = (select auth.uid()));
create policy "propriétaire seul : ajouter ses séances"
  on public.seances_faites for insert to authenticated
  with check (proprietaire = (select auth.uid()));

-- ───────────────────────── duo (vitrine commune) ─────────────────────────
-- Uniquement ce que le PRD (section 9) rend visible à l'autre. Même identifiant que la séance faite.
-- type et durée restent vides tant que la séance ne les connaît pas : rien n'est inventé.
create table public.duo (
  id           uuid primary key,
  proprietaire uuid not null default auth.uid() references public.profils (id) on delete cascade,
  jour         date not null,
  faite        boolean not null,
  type         text check (char_length(type) between 1 and 60),
  duree_min    integer check (duree_min between 1 and 600),
  bien_passee  boolean,
  notee_le     timestamptz not null,
  recue_le     timestamptz not null default now(),
  constraint duo_coherent check (faite or bien_passee is null)
);
create index duo_proprietaire_jour on public.duo (proprietaire, jour);
alter table public.duo enable row level security;
revoke all on public.duo from public, anon, authenticated;
grant select, insert on public.duo to authenticated;

create policy "membres : lire la vitrine des deux"
  on public.duo for select to authenticated
  using ((select prive.est_membre()));
create policy "propriétaire seul : ajouter à sa vitrine"
  on public.duo for insert to authenticated
  with check (proprietaire = (select auth.uid()));
