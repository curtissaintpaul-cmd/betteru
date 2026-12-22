-- BetterU · les cours réservés à la box (demande de Curtis du 18/12).
--
-- Un proche note dans Semaine les cours qu'il a déjà pris (CrossFit mercredi 19 h…). Chaque jour de
-- cours prend un des jours d'entraînement de son accueil ; l'app refait son programme de base
-- autour (src/regles/base.ts). Curtis et Malaurie n'en notent pas : la préparation du dimanche place
-- déjà leurs cours (choix de Curtis, 18/12).
-- Le groupe voit le type, le jour et l'heure (choix de Curtis, 18/12), pour réserver le même et y
-- aller ensemble. Rien d'autre. Le groupe d'un proche = les proches invités par la même personne :
-- raccourci tant que #42 n'est pas tranché (pas encore de table des groupes) ; à revoir avec elle.
-- L'identifiant est créé sur l'iPhone : un envoi en double ne crée pas de doublon.
create table public.cours_reserves (
  id             uuid primary key,
  proprietaire   uuid not null default auth.uid() references public.profils (id) on delete cascade,
  jour           date not null,         -- la date, ou la première si le cours revient chaque semaine
  heure          time not null,
  type           text not null check (type in ('CrossFit', 'Haltérophilie', 'Gymnastique', 'Hyrox', 'Mobilité', 'Autre')),
  chaque_semaine boolean not null default false,
  sauf           date[] not null default '{}', -- semaines sans ce cours
  fin            date,                  -- plus de cours à partir de ce jour
  note_le        timestamptz not null,  -- sur l'iPhone
  recu_le        timestamptz not null default now()
);
create index cours_reserves_proprietaire on public.cours_reserves (proprietaire);

alter table public.cours_reserves enable row level security;
revoke all on public.cours_reserves from public, anon, authenticated;
grant select, insert, delete on public.cours_reserves to authenticated;
grant update (sauf, fin) on public.cours_reserves to authenticated;
create policy "chacun : lire ses cours" on public.cours_reserves for select to authenticated
  using (proprietaire = (select auth.uid()));
create policy "proche seul : noter un cours" on public.cours_reserves for insert to authenticated
  with check (proprietaire = (select auth.uid()) and exists (select 1 from public.profils p where p.id = (select auth.uid()) and p.proche));
create policy "chacun : enlever une semaine de ses cours" on public.cours_reserves for update to authenticated
  using (proprietaire = (select auth.uid())) with check (proprietaire = (select auth.uid()));
create policy "chacun : enlever ses cours" on public.cours_reserves for delete to authenticated
  using (proprietaire = (select auth.uid()));

-- Les cours des autres proches du groupe, avec leur prénom (les dernières semaines et à venir).
-- Rien pour Curtis et Malaurie, rien d'un autre groupe.
create function public.cours_du_groupe()
returns table (prenom text, jour date, heure time, type text, chaque_semaine boolean, sauf date[], fin date)
language sql
stable
security definer
set search_path = ''
as $$
  select p.prenom, c.jour, c.heure, c.type, c.chaque_semaine, c.sauf, c.fin
    from public.profils moi
    join public.profils p on p.proche and p.invite_par = moi.invite_par and p.id <> moi.id
    join public.cours_reserves c on c.proprietaire = p.id
   where moi.id = (select auth.uid()) and moi.proche
     and (c.chaque_semaine or c.jour >= current_date - 7)
     and (c.fin is null or c.fin > current_date - 7);
$$;
revoke all on function public.cours_du_groupe() from public, anon;
grant execute on function public.cours_du_groupe() to authenticated;
