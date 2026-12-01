-- BetterU · marche 3 : les encouragements du Duo (PRD, section 9 ; choix de Curtis, 30/11 :
-- phrases prêtes + texte libre, carte en haut d'Aujourd'hui).
--
-- Un encouragement va de l'un à l'autre. Seuls l'expéditeur et le destinataire le lisent (ils ne sont
-- que deux, mais la règle est écrite quand même : la base ne fait confiance à personne). On ajoute, on
-- ne modifie pas, on n'efface pas depuis l'app. L'identifiant est créé sur l'iPhone : un envoi en
-- double ne crée pas de doublon. « Vu » reste sur l'iPhone qui l'a affiché (rien à écrire ici).
create table public.encouragements (
  id         uuid primary key,
  de         uuid not null default auth.uid() references public.profils (id) on delete cascade,
  pour       uuid not null references public.profils (id) on delete cascade,
  texte      text not null check (char_length(btrim(texte)) between 1 and 140),
  envoye_le  timestamptz not null, -- sur l'iPhone
  recu_le    timestamptz not null default now(),
  constraint encouragement_a_l_autre check (de <> pour)
);
create index encouragements_pour on public.encouragements (pour, envoye_le);
create index encouragements_de on public.encouragements (de, envoye_le);

alter table public.encouragements enable row level security;
revoke all on public.encouragements from public, anon, authenticated;
grant select, insert on public.encouragements to authenticated;
create policy "expéditeur ou destinataire : lire"
  on public.encouragements for select to authenticated
  using (de = (select auth.uid()) or pour = (select auth.uid()));
create policy "membre : encourager l'autre en son nom"
  on public.encouragements for insert to authenticated
  with check (de = (select auth.uid()) and (select prive.est_membre()));
