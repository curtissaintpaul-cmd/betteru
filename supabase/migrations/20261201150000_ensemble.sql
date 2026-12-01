-- BetterU · marche 3, case 2 : « On y va ensemble » (PRD, sections 9 et 14 ; choix de Curtis, 01/12).
--
-- Ce que Curtis a choisi :
--   - la séance à plusieurs N'AJOUTE JAMAIS de séance : elle prend la place d'un open gym déjà prévu ;
--   - quelqu'un qui n'a pas d'open gym ce jour-là peut y ramener un des siens (déplacement habituel) ;
--   - la proposition va à ceux du groupe qui ont un open gym ce jour-là ; elle vaut jusqu'à minuit ;
--   - « Finalement chacun la sienne » reste possible tant que la séance n'est pas ouverte ;
--   - le Duo deviendra des groupes de 4-5 personnes quand l'app sera publique.
--
-- 1. Les séances communes de la semaine (A et B), préparées le dimanche pour chacun, à son niveau :
--    mêmes blocs pour tout le groupe, exercices et charges de chacun. Rangées au lundi de leur
--    semaine (comme la récupération), elles n'occupent aucun jour du calendrier : elles ne servent
--    qu'en remplacement d'un open gym. Même barrière de prudence que le reste (déclencheur déjà en
--    place sur la table).
-- 2. Le groupe : aujourd'hui, un seul groupe, tous les comptes. Tout ce qui suit passe par deux
--    fonctions, prive.meme_groupe() et prive.membres_du_groupe() : à l'ouverture au public, on ne
--    change qu'elles.
-- 3. Les gestes (« propose », « rejoint », « chacun la sienne », « finalement chacun la sienne ») :
--    chacun écrit les siens, on ajoute, on ne modifie pas. Qui y va se déduit de la suite des gestes
--    (src/regles/ensemble.ts, testé) : ça marche à 2 comme à 5.
-- 4. Les notifications de ces gestes, par le même chemin que celles du Duo (prive.notifier).

-- ───────────────────────── 1. Séances communes ─────────────────────────
alter table public.seances_prevues
  drop constraint seances_prevues_nature_check,
  add constraint seances_prevues_nature_check check (nature in ('open-gym', 'cours', 'course', 'recuperation', 'commune')),
  drop constraint contenu_selon_nature,
  add constraint contenu_selon_nature check ((nature in ('open-gym', 'recuperation', 'commune')) = (jsonb_array_length(blocs) > 0)),
  drop constraint difficulte_open_gym_seulement,
  add constraint difficulte_open_gym_seulement check (difficulte is null or nature in ('open-gym', 'recuperation', 'commune')),
  add constraint commune_au_lundi check (
    nature <> 'commune'
    or (extract(isodow from jour) = 1 and id in ('commune-a-' || jour::text, 'commune-b-' || jour::text))
  );

-- ───────────────────────── 2. Le groupe ─────────────────────────
-- « autre » est-il dans le groupe de la personne connectée ? Aujourd'hui : tout compte membre.
create function prive.meme_groupe(autre uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select prive.est_membre()) and exists (select 1 from public.profils p where p.id = autre);
$$;
revoke all on function prive.meme_groupe(uuid) from public, anon;
grant execute on function prive.meme_groupe(uuid) to authenticated;

-- Les autres membres du groupe d'un profil (pour les notifications). Aujourd'hui : tous les autres.
create function prive.membres_du_groupe(profil uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profils p where p.id <> profil;
$$;
revoke all on function prive.membres_du_groupe(uuid) from public, anon, authenticated;

-- L'open gym d'un profil à ce jour-là, déplacements compris (le plus récent fait foi), dans son
-- programme le plus récent. null s'il n'en a pas.
create function prive.open_gym_du_jour(profil uuid, ce_jour date)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with dernier as (
    select g.id from public.programmes g where g.proprietaire = profil order by g.prepare_le desc limit 1
  )
  select s.id
    from public.seances_prevues s
    join dernier on dernier.id = s.programme
   where s.proprietaire = profil
     and s.nature = 'open-gym'
     and coalesce(
           (select d.vers from public.deplacements d
             where d.proprietaire = profil and d.seance_id = s.id
             order by d.note_le desc limit 1),
           s.jour) = ce_jour
   limit 1;
$$;
revoke all on function prive.open_gym_du_jour(uuid, date) from public, anon, authenticated;

-- ───────────────────────── 3. Les gestes ─────────────────────────
-- propose  : « On y va ensemble ? » ; porte la séance commune du jour (a ou b) et l'open gym remplacé
-- rejoint  : « On y va » ; porte l'open gym remplacé (le sien ce jour-là, éventuellement ramené)
-- decline  : « Chacun la sienne »
-- retire   : « Finalement chacun la sienne » (après avoir proposé ou rejoint)
create table public.ensemble (
  id        uuid primary key, -- créé sur l'iPhone : un envoi en double ne crée pas de doublon
  de        uuid not null default auth.uid() references public.profils (id) on delete cascade,
  jour      date not null,
  geste     text not null check (geste in ('propose', 'rejoint', 'decline', 'retire')),
  commune   text check (commune in ('a', 'b')),
  remplace  text check (remplace ~ '^[a-z0-9-]{3,80}$'),
  note_le   timestamptz not null, -- sur l'iPhone
  recu_le   timestamptz not null default now(),
  constraint ensemble_coherent check (
    case geste
      when 'propose' then commune is not null and remplace is not null
      when 'rejoint' then commune is null and remplace is not null
      else commune is null and remplace is null
    end
  )
);
create index ensemble_jour on public.ensemble (jour, note_le);
create index ensemble_de on public.ensemble (de, jour);

alter table public.ensemble enable row level security;
revoke all on public.ensemble from public, anon, authenticated;
grant select, insert on public.ensemble to authenticated;
create policy "groupe : lire les gestes du groupe"
  on public.ensemble for select to authenticated
  using ((select prive.meme_groupe(de)));
create policy "membre : faire un geste en son nom"
  on public.ensemble for insert to authenticated
  with check (de = (select auth.uid()) and (select prive.est_membre()));

-- Ce que la base garde elle-même, quoi que dise l'iPhone :
--   - un geste ne vaut que pour aujourd'hui (heure de Paris) : une proposition expire à minuit ;
--   - on ne remplace que SON open gym de ce jour-là (déplacement déjà fait compris) : jamais une séance de plus ;
--   - on ne répond qu'à une proposition du groupe faite aujourd'hui.
create function prive.geste_valide()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.jour <> (now() at time zone 'Europe/Paris')::date then
    raise exception 'Geste refusé : il ne vaut que pour aujourd''hui' using errcode = 'check_violation';
  end if;
  if new.geste in ('propose', 'rejoint') and new.remplace is distinct from prive.open_gym_du_jour(new.de, new.jour) then
    raise exception 'Geste refusé : % n''est pas ton open gym d''aujourd''hui', new.remplace using errcode = 'check_violation';
  end if;
  if new.geste in ('rejoint', 'decline') and not exists (
    select 1 from public.ensemble e
     where e.jour = new.jour and e.geste = 'propose' and e.de <> new.de
       and e.de in (select prive.membres_du_groupe(new.de))
  ) then
    raise exception 'Geste refusé : aucune proposition du groupe aujourd''hui' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function prive.geste_valide() from public, anon, authenticated;

create trigger ensemble_geste_valide
  before insert on public.ensemble
  for each row execute function prive.geste_valide();

-- ───────────────────────── 4. Notifications ─────────────────────────
-- propose → ceux du groupe qui ont un open gym aujourd'hui ; les autres voient la proposition dans l'app.
-- rejoint, decline, retire → ceux qui y vont encore (leur dernier geste du jour : propose ou rejoint).
-- Le toucher ouvre Aujourd'hui, où se trouve la carte.
create function prive.notifier_geste()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prenom text;
  corps text;
  qui uuid;
begin
  select p.prenom into prenom from public.profils p where p.id = new.de;
  corps := case new.geste
    when 'propose' then 'Open gym ensemble aujourd’hui ?'
    when 'rejoint' then 'Vient à l’open gym avec toi'
    when 'decline' then 'Fait la sienne aujourd’hui'
    else 'Finalement, chacun la sienne'
  end;
  for qui in select prive.membres_du_groupe(new.de) loop
    if new.geste = 'propose' then
      if prive.open_gym_du_jour(qui, new.jour) is null then continue; end if;
    elsif coalesce((
      select e.geste from public.ensemble e
       where e.de = qui and e.jour = new.jour
       order by e.note_le desc limit 1
    ), '') not in ('propose', 'rejoint') then
      continue;
    end if;
    perform prive.notifier(qui, prenom, corps, '/aujourdhui');
  end loop;
  return null;
end;
$$;
revoke all on function prive.notifier_geste() from public, anon, authenticated;

create trigger betteru_notifier_geste
  after insert on public.ensemble
  for each row execute function prive.notifier_geste();
