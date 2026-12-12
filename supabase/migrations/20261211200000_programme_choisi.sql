-- BetterU · le programme de base choisi à l'accueil (lot 0), un par personne.
--
-- L'app le lit à chaque retour pour fabriquer les semaines à venir (src/regles/base.ts) à partir de
-- programme_de_base(). Il passe devant le programme préparé du casier tant qu'il est plus récent.
-- Privé : chacun ne voit et n'écrit que le sien.
create table public.programme_choisi (
  proprietaire uuid primary key default auth.uid() references public.profils (id) on delete cascade,
  cle text not null check (cle in ('reprise', 'forme', 'force', 'route', 'trail', 'hybride')),
  variante text not null check (variante in ('5k', '10k', 'semi', 'forme', 'toutes')),
  niveau text not null check (niveau in ('debut', 'regulier', 'confirme')),
  jours smallint[] not null check (cardinality(jours) between 2 and 5 and jours <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  debut date not null check (extract(isodow from debut) = 1), -- un lundi
  choisi_le timestamptz not null default now()
);

alter table public.programme_choisi enable row level security;
revoke all on public.programme_choisi from public, anon, authenticated;
grant select, insert, update on public.programme_choisi to authenticated;

create policy "propriétaire seul : lire son programme choisi" on public.programme_choisi
  for select to authenticated using (proprietaire = (select auth.uid()));
create policy "propriétaire seul : choisir son programme" on public.programme_choisi
  for insert to authenticated with check (proprietaire = (select auth.uid()));
create policy "propriétaire seul : changer de programme" on public.programme_choisi
  for update to authenticated using (proprietaire = (select auth.uid())) with check (proprietaire = (select auth.uid()));

-- Coureurs (accueil Route et Trail) : jour préféré de la sortie longue (0 = lundi, null = peu
-- importe) et piste d'athlétisme à côté (Route : la qualité se fait alors sur piste).
alter table public.programme_choisi
  add column jour_long smallint check (jour_long between 0 and 6),
  add column piste boolean not null default false;
