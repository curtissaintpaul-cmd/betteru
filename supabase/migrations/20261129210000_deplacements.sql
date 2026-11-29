-- BetterU · marche 2 : déplacer un open gym dans sa semaine (PRD, section 8 ; choix de Curtis, 29/11).
--
-- PRIVÉ, comme le programme : lu par son seul propriétaire (et par la préparation du dimanche, côté
-- Mac), jamais dans la vitrine Duo. On ajoute, on ne modifie pas : le plus récent par séance fait
-- foi, et revenir au jour prévu est un déplacement comme un autre. L'identifiant est créé sur
-- l'iPhone : un envoi en double ne crée pas de doublon.
-- Les règles fines (cours, repos, jour double, course clé…) sont appliquées par l'app avant le
-- choix ; la base garde l'essentiel : un open gym à soi, et un jour de la MÊME semaine.
create table public.deplacements (
  id           uuid primary key,
  proprietaire uuid not null default auth.uid() references public.profils (id) on delete cascade,
  seance_id    text not null check (seance_id ~ '^[a-z0-9-]{3,80}$'),
  vers         date not null,
  note_le      timestamptz not null, -- sur l'iPhone
  recu_le      timestamptz not null default now()
);
create index deplacements_proprietaire on public.deplacements (proprietaire, note_le);

create function prive.deplacement_valide() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.seances_prevues s
     where s.proprietaire = new.proprietaire
       and s.id = new.seance_id
       and s.nature = 'open-gym'
       and date_trunc('week', s.jour) = date_trunc('week', new.vers)
  ) then
    raise exception 'Déplacement refusé : % n''est pas un de tes open gym de la semaine du %', new.seance_id, new.vers
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger deplacement_valide
  before insert on public.deplacements
  for each row execute function prive.deplacement_valide();

alter table public.deplacements enable row level security;
revoke all on public.deplacements from public, anon, authenticated;
grant select, insert on public.deplacements to authenticated;
create policy "propriétaire seul : lire ses déplacements"
  on public.deplacements for select to authenticated
  using (proprietaire = (select auth.uid()));
create policy "propriétaire seul : ajouter un déplacement"
  on public.deplacements for insert to authenticated
  with check (proprietaire = (select auth.uid()));
