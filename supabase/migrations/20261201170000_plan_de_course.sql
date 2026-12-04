-- BetterU · marche 4 : le plan de course (PRD, marche 4 ; choix de Curtis, 01/12).
--
-- Deux ajouts, pour TOUT coureur (pas seulement celui qui a un plan externe) :
--
--   seances_prevues.sortie   le détail d'une sortie de course, écrit en clair par la préparation :
--                            distance, blocs, allure en min/km, zone et pulsations, mot du coach.
--                            L'app ne connaît aucune source : elle affiche. Vide pour tout le reste.
--   objectifs_course         les courses visées : nom, lieu, date (ou fenêtre de dates quand le jour
--                            n'est pas encore fixé), distance, but, début de la préparation.
--
-- PRIVÉ (choix de Curtis : « moi seul ») : chacun ne lit que les siens, le groupe ne voit rien.
-- Personne n'écrit depuis l'app pour l'instant : la préparation du dimanche range tout depuis le
-- Mac, après l'accord de Curtis. Une ligne d'objectif se met à jour par son identifiant (jamais
-- d'effacement) ; une course passée disparaît de l'écran d'elle-même. Aucune donnée dans ce fichier.

-- ───────────────────────── seances_prevues.sortie ─────────────────────────
alter table public.seances_prevues
  add column sortie jsonb,
  add constraint sortie_course_seulement check (sortie is null or nature = 'course'),
  add constraint sortie_bien_formee check (
    sortie is null
    or (jsonb_typeof(sortie) = 'object' and jsonb_typeof(sortie -> 'blocs') = 'array' and pg_column_size(sortie) <= 8000)
  );

-- ───────────────────────── objectifs_course ─────────────────────────
create table public.objectifs_course (
  proprietaire uuid not null references public.profils (id) on delete cascade,
  id           text not null check (id ~ '^[a-z0-9-]{3,60}$'),
  nom          text not null check (char_length(nom) between 1 and 80),
  lieu         text check (char_length(lieu) between 1 and 80),
  du           date not null,
  au           date not null, -- = du quand le jour est fixé
  distance_km  numeric(5, 1) check (distance_km > 0 and distance_km <= 400),
  but          text check (char_length(but) between 1 and 140),
  depuis       date, -- début de la préparation : l'anneau se remplit de là jusqu'au jour J
  note_le      timestamptz not null default now(),
  primary key (proprietaire, id),
  constraint fenetre_courte check (au >= du and au <= du + 14),
  constraint depuis_avant_la_course check (depuis is null or depuis < du)
);
alter table public.objectifs_course enable row level security;
revoke all on public.objectifs_course from public, anon, authenticated;
grant select on public.objectifs_course to authenticated;

create policy "propriétaire seul : lire ses objectifs de course"
  on public.objectifs_course for select to authenticated
  using (proprietaire = (select auth.uid()));
