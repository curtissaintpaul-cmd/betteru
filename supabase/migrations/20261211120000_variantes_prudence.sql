-- BetterU · séance : variantes plus facile et plus dure (#91, Curtis 11/12).
--
-- Un exercice prévu peut porter ses variantes (`facile`, `dure`, mêmes champs que les programmes de
-- base). La barrière de prudence les contrôle comme l'exercice lui-même : pour un profil prudent, une
-- variante hors bibliothèque, de vigilance forte ou inconnue, refuse la séance. Elle n'est jamais
-- plus risquée que l'exercice qu'elle remplace : pas de « modérée » à la place d'une « faible ».
-- Même fonction qu'au 29/11, avec les variantes en plus.

create or replace function prive.controler_seance_prevue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prudent boolean;
  interdits text;
begin
  select coalesce(
    (select c.prudence from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where p.id = new.proprietaire),
    true
  ) into prudent;
  if not prudent then
    return new;
  end if;

  select string_agg(coalesce(x ->> 'nom', '?'), ', ') into interdits
    from jsonb_array_elements(new.blocs) bloc,
         jsonb_array_elements(bloc -> 'exercices') ex,
         -- L'exercice prévu (sans base), puis chacune de ses variantes (avec l'exercice comme base).
         lateral (
           select ex, null::jsonb
           union all
           select ex -> niveau, ex
             from unnest(array['facile', 'dure']) as niveau
            where jsonb_typeof(ex -> niveau) = 'object'
         ) as y(x, base)
   where (bloc ->> 'finisher')::boolean is true
      or x -> 'numero' is null
      or jsonb_typeof(x -> 'numero') <> 'number'
      or not exists (
        select 1 from public.exercices e
         where e.numero = (x ->> 'numero')::integer
           and e.vigilance in ('faible', 'moderee')
      )
      or (base is not null and jsonb_typeof(base -> 'numero') = 'number' and exists (
        select 1 from public.exercices ev, public.exercices eb
         where ev.numero = (x ->> 'numero')::integer
           and eb.numero = (base ->> 'numero')::integer
           and ev.vigilance = 'moderee' and eb.vigilance = 'faible'
      ));
  if interdits is not null then
    raise exception 'BetterU : séance % refusée pour un profil prudent (%)', new.id, interdits using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function prive.controler_seance_prevue() from public, anon, authenticated;
