-- BetterU · marche 1B : forme du jour et versions adaptées (PRD, sections 4 et 9).
--
-- 1. La séance de récupération de la semaine (mobilité douce), préparée le dimanche comme le reste
--    et proposée quand la forme du jour est « pas bien ». Rangée au lundi de sa semaine. Elle passe
--    par la même barrière de prudence que les open gym (déclencheur déjà en place sur la table).
alter table public.seances_prevues
  drop constraint seances_prevues_nature_check,
  add constraint seances_prevues_nature_check check (nature in ('open-gym', 'cours', 'course', 'recuperation')),
  drop constraint contenu_selon_nature,
  add constraint contenu_selon_nature check ((nature in ('open-gym', 'recuperation')) = (jsonb_array_length(blocs) > 0)),
  drop constraint difficulte_open_gym_seulement,
  add constraint difficulte_open_gym_seulement check (difficulte is null or nature in ('open-gym', 'recuperation')),
  add constraint recuperation_facile check (nature <> 'recuperation' or difficulte = 'facile');

-- 2. La forme du jour : PRIVÉE. Lue par son seul propriétaire (et par la préparation du dimanche,
--    côté Mac). Jamais dans la vitrine Duo. On ajoute, on ne modifie pas : une forme corrigée dans
--    la journée est une nouvelle ligne, la plus récente fait foi. L'identifiant est créé sur
--    l'iPhone : un envoi en double ne crée pas de doublon.
create table public.formes_du_jour (
  id           uuid primary key,
  proprietaire uuid not null default auth.uid() references public.profils (id) on delete cascade,
  jour         date not null,
  energie      text not null check (energie in ('faible', 'moyenne', 'elevee')),
  fatigue      text not null check (fatigue in ('faible', 'moyenne', 'forte')),
  recuperation text not null check (recuperation in ('mauvaise', 'moyenne', 'bonne')),
  gene         boolean not null,
  zone         text check (zone in ('genou', 'cheville', 'hanche', 'bas-du-dos', 'epaule', 'poignet-coude', 'ventre')),
  temps_min    integer not null check (temps_min in (15, 30, 45, 60)), -- 60 = « 60 min ou plus »
  notee_le     timestamptz not null, -- sur l'iPhone
  recue_le     timestamptz not null default now(),
  constraint zone_seulement_avec_gene check (gene or zone is null)
);
create index formes_du_jour_proprietaire_jour on public.formes_du_jour (proprietaire, jour);
alter table public.formes_du_jour enable row level security;
revoke all on public.formes_du_jour from public, anon, authenticated;
grant select, insert on public.formes_du_jour to authenticated;

create policy "propriétaire seul : lire sa forme"
  on public.formes_du_jour for select to authenticated
  using (proprietaire = (select auth.uid()));
create policy "propriétaire seul : ajouter sa forme"
  on public.formes_du_jour for insert to authenticated
  with check (proprietaire = (select auth.uid()));
