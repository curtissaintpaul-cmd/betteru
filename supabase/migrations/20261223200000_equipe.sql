-- BetterU · l'Équipe (#42, maquette validée par Curtis le 23/12) : elle remplace le Duo dans l'app.
--
-- - Une personne a une seule équipe, de 10 personnes au plus. Curtis et Malaurie forment la première ;
--   qui entre avec un code d'invitation rejoint l'équipe de la personne qui invite.
-- - Tout se lit par mon_equipe(), jamais directement dans les tables : de chacun, l'équipe voit le prénom,
--   le portrait, les séances FAITES (jour et type), les statues et les cours réservés. Ni durée, ni « bien passée », ni
--   séance manquée, ni distance, charges, notes, forme, santé ou programme.
-- - L'objectif de la semaine est commun : 80 % des séances prévues par toute l'équipe, fixé à la première
--   ouverture de la semaine (qui arrive en cours de semaine aide, sans l'alourdir). Aucun classement.
-- - Le code d'invitation n'est donné qu'à la personne qui a créé l'équipe.

create table public.equipes (
  id        uuid primary key default gen_random_uuid(),
  nom       text not null default 'Équipe' check (char_length(btrim(nom)) between 1 and 10),
  creee_par uuid references public.profils (id) on delete set null,
  creee_le  timestamptz not null default now()
);
alter table public.equipes enable row level security; -- aucune règle : tout passe par les fonctions
revoke all on public.equipes from public, anon, authenticated;

alter table public.profils
  add column equipe uuid references public.equipes (id) on delete set null,
  add column equipe_le timestamptz;
create index profils_equipe on public.profils (equipe);

with premiere as (
  insert into public.equipes (creee_par) select id from public.profils where prenom = 'Curtis' and not proche returning id
)
update public.profils p set equipe = premiere.id, equipe_le = now() from premiere where not p.proche;

-- L'objectif d'une semaine, figé : une semaine gagnée le reste.
create table prive.equipe_semaines (
  equipe uuid not null references public.equipes (id) on delete cascade,
  lundi  date not null,
  but    integer not null check (but > 0),
  primary key (equipe, lundi)
);
alter table prive.equipe_semaines enable row level security;
revoke all on prive.equipe_semaines from public, anon, authenticated;

-- Les statues gagnées (succès). Chacun range les siennes ; l'équipe les voit, sauf « ecoute » : elle dirait
-- qu'un jour a été difficile, et la forme du jour ne se partage pas.
create table public.statues (
  proprietaire uuid not null default auth.uid() references public.profils (id) on delete cascade,
  cle          text not null check (cle ~ '^[a-z-]{1,30}$'),
  gagnee_le    timestamptz not null default now(),
  primary key (proprietaire, cle)
);
alter table public.statues enable row level security;
revoke all on public.statues from public, anon, authenticated;
grant select on public.statues to authenticated;
grant insert (cle, gagnee_le) on public.statues to authenticated;
create policy "propriétaire seul : lire ses statues" on public.statues
  for select to authenticated using (proprietaire = (select auth.uid()));
create policy "propriétaire seul : gagner une statue" on public.statues
  for insert to authenticated with check (proprietaire = (select auth.uid()));

-- Séances prévues d'une personne cette semaine-là : son programme de base, sinon le programme préparé.
-- Les cours coachés n'y sont pas : ils ne se notent pas dans l'app.
create function prive.seances_attendues(p_profil uuid, p_lundi date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select cardinality(c.jours) from public.programme_choisi c where c.proprietaire = p_profil),
    (select count(distinct s.id)::integer from public.seances_prevues s
      where s.proprietaire = p_profil and s.jour between p_lundi and p_lundi + 6 and s.nature in ('open-gym', 'course')),
    0);
$$;
revoke all on function prive.seances_attendues(uuid, date) from public, anon, authenticated;

create function public.mon_equipe()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.equipes%rowtype;
  v_lundi date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_but integer;
  v_suite integer;
  v_record integer;
begin
  select q.* into e from public.equipes q join public.profils p on p.equipe = q.id where p.id = (select auth.uid());
  if not found then
    return null;
  end if;

  select w.but into v_but from prive.equipe_semaines w where w.equipe = e.id and w.lundi = v_lundi;
  if v_but is null then
    -- Celles et ceux qui étaient là avant ce lundi ; la toute première semaine, tout le monde.
    select ceil(0.8 * coalesce(nullif(sum(prive.seances_attendues(p.id, v_lundi)) filter (where p.equipe_le < v_lundi), 0),
                               sum(prive.seances_attendues(p.id, v_lundi))))::integer
      into v_but from public.profils p where p.equipe = e.id and p.prenom <> '';
    v_but := greatest(1, coalesce(v_but, 1));
    insert into prive.equipe_semaines (equipe, lundi, but) values (e.id, v_lundi, v_but) on conflict do nothing;
    select w.but into v_but from prive.equipe_semaines w where w.equipe = e.id and w.lundi = v_lundi;
  end if;

  -- Les semaines gagnées d'affilée : la plus longue suite, et celle qui tient encore (cette semaine ne la casse pas
  -- tant qu'elle n'est pas finie).
  select coalesce(max(x.longueur), 0), coalesce(max(x.longueur) filter (where x.fin >= v_lundi - 7), 0)
    into v_record, v_suite
    from (
      select count(*) as longueur, max(g.lundi) as fin
        from (select w.lundi, w.lundi - (7 * row_number() over (order by w.lundi))::integer as debut
                from prive.equipe_semaines w
               where w.equipe = e.id
                 and w.but <= (select count(distinct (d.proprietaire, d.jour, coalesce(d.type, '')))
                                 from public.duo d join public.profils p on p.id = d.proprietaire
                                where p.equipe = e.id and d.faite and d.jour between w.lundi and w.lundi + 6)) g
       group by g.debut) x;

  return jsonb_build_object(
    'nom', e.nom, 'lundi', v_lundi, 'but', v_but, 'suite', v_suite, 'record', v_record,
    'invite', e.creee_par is not distinct from (select auth.uid()),
    'membres', (
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'prenom', p.prenom, 'proche', p.proche, 'sexe', p.sexe, 'sport', p.sport, 'portrait', p.portrait,
               'seances', (
                 select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'jour', d.jour, 'type', d.type, 'le', d.notee_le) order by d.jour desc, d.notee_le desc), '[]'::jsonb)
                   from public.duo d where d.proprietaire = p.id and d.faite and d.jour >= v_lundi - 21),
               'statues', (
                 select coalesce(jsonb_agg(jsonb_build_object('cle', t.cle, 'le', t.gagnee_le) order by t.gagnee_le desc), '[]'::jsonb)
                   from public.statues t where t.proprietaire = p.id and (t.cle <> 'ecoute' or p.id = (select auth.uid())))
             ) order by p.equipe_le, p.proche, p.prenom)
        from public.profils p where p.equipe = e.id and p.prenom <> ''));
end;
$$;
revoke all on function public.mon_equipe() from public, anon;
grant execute on function public.mon_equipe() to authenticated;

create function public.renommer_equipe(p_nom text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.equipes set nom = btrim(p_nom) where id = (select p.equipe from public.profils p where p.id = (select auth.uid()));
  if not found then
    raise exception 'BetterU : aucune équipe à renommer' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.renommer_equipe(text) from public, anon;
grant execute on function public.renommer_equipe(text) to authenticated;

-- Le code à envoyer, avec exactement les places qui restent ; un nouveau s'il n'y en a pas, null si c'est complet.
create function public.code_equipe()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipe uuid;
  v_places integer;
  v_code text;
begin
  select q.id into v_equipe from public.equipes q where q.creee_par = (select auth.uid());
  if v_equipe is null then
    raise exception 'BetterU : seule la personne qui a créé l''équipe invite' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_equipe::text)); -- deux appels en même temps ne créent pas deux codes
  select 10 - count(*) into v_places from public.profils p where p.equipe = v_equipe;
  if v_places <= 0 then
    return null;
  end if;
  select i.code into v_code from prive.invitations i
   where i.invite_par = (select auth.uid()) and i.places = v_places and i.expire_le > now() + interval '1 day'
   order by i.cree_le desc limit 1;
  while v_code is null loop
    insert into prive.invitations (code, invite_par, places)
      values (upper(substr(md5(gen_random_uuid()::text), 1, 6)), (select auth.uid()), v_places)
      on conflict do nothing returning code into v_code;
  end loop;
  return v_code;
end;
$$;
revoke all on function public.code_equipe() from public, anon;
grant execute on function public.code_equipe() to authenticated;

-- Même fonction qu'au 12/12 : un proche rejoint en plus l'équipe de la personne qui invite, s'il reste une place.
create or replace function prive.nouveau_compte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte prive.comptes_autorises%rowtype;
  hote uuid;
  v_equipe uuid;
begin
  select * into compte from prive.comptes_autorises where email = lower(new.email);
  if found then
    insert into public.profils (id, prenom, avatar, prudent) values (new.id, compte.prenom, compte.avatar, compte.prudence);
    return new;
  end if;
  if lower(new.email) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@betteru\.invalid$' then
    raise exception 'BetterU : compte non autorisé' using errcode = '42501';
  end if;
  update prive.invitations set places = places - 1
   where code = upper(btrim(coalesce(new.raw_user_meta_data ->> 'invitation', ''))) and places > 0 and expire_le > now()
  returning invite_par into hote;
  if hote is null then
    raise exception 'BetterU : invitation invalide' using errcode = '42501';
  end if;
  select p.equipe into v_equipe from public.profils p where p.id = hote;
  if v_equipe is not null then
    perform pg_advisory_xact_lock(hashtext(v_equipe::text)); -- jamais une 11e personne, même à la même seconde
    if (select count(*) from public.profils p where p.equipe = v_equipe) >= 10 then
      raise exception 'BetterU : invitation invalide' using errcode = '42501';
    end if;
  end if;
  insert into public.profils (id, prenom, avatar, proche, invite_par, equipe, equipe_le)
    values (new.id, '', 'proche', true, hote, v_equipe, case when v_equipe is not null then now() end);
  return new;
end;
$$;

-- Un mot à quelqu'un de son équipe (Curtis et Malaurie gardent en plus leur règle du 30/11).
create function prive.meme_equipe(p_autre uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profils a join public.profils b on b.equipe = a.equipe where a.id = (select auth.uid()) and b.id = p_autre);
$$;
revoke all on function prive.meme_equipe(uuid) from public, anon;
grant execute on function prive.meme_equipe(uuid) to authenticated;
create policy "équipe : écrire à quelqu'un de son équipe" on public.encouragements
  for insert to authenticated with check (de = (select auth.uid()) and (select prive.meme_equipe(pour)));

-- Tout profil peut inscrire son iPhone (avant : le duo seulement), pour recevoir les mots de l'équipe.
create or replace function public.enregistrer_adresse_notification(jeton text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profils p where p.id = (select auth.uid())) then
    raise exception 'BetterU : réservé aux membres' using errcode = '42501';
  end if;
  insert into prive.adresses_notification (jeton, profil)
    values (jeton, (select auth.uid()))
  on conflict on constraint adresses_notification_pkey
    do update set profil = excluded.profil, maj_le = now();
end;
$$;

-- Les cours réservés se montrent à toute l'équipe (avant : aux seuls proches invités par la même personne).
create or replace function public.cours_du_groupe()
returns table (prenom text, jour date, heure time, type text, chaque_semaine boolean, sauf date[], fin date)
language sql
stable
security definer
set search_path = ''
as $$
  select p.prenom, c.jour, c.heure, c.type, c.chaque_semaine, c.sauf, c.fin
    from public.profils moi
    join public.profils p on p.equipe = moi.equipe and p.id <> moi.id
    join public.cours_reserves c on c.proprietaire = p.id
   where moi.id = (select auth.uid())
     and (c.chaque_semaine or c.jour >= current_date - 7)
     and (c.fin is null or c.fin > current_date - 7);
$$;
