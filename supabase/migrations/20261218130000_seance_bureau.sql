-- BetterU · open gym en deux versions, « salle » et « bureau » (Curtis, 18/12).
--
-- seances_prevues.bureau : la même séance avec le matériel de la salle du bureau, en 1 h au plus.
-- Un objet { duree_min, blocs } (blocs au même format que la colonne blocs), open gym seulement ;
-- null : une seule version. L'app propose alors un bouton « Bureau / Salle » en haut de la séance.
-- La barrière de prudence contrôle les blocs des deux versions. Aucune donnée dans ce fichier.

alter table public.seances_prevues
  add column bureau jsonb,
  add constraint bureau_open_gym_seulement check (bureau is null or nature = 'open-gym'),
  add constraint bureau_bien_forme check (
    bureau is null
    or (
      jsonb_typeof(bureau) = 'object'
      and jsonb_typeof(bureau -> 'blocs') = 'array'
      and jsonb_array_length(bureau -> 'blocs') > 0
      and jsonb_typeof(bureau -> 'duree_min') = 'number'
      and (bureau ->> 'duree_min')::numeric between 10 and 60
    )
  );

-- Même fonction qu'au 12/12 (comptes des proches), avec les blocs de la version bureau en plus.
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
  select coalesce((select p.prudent from public.profils p where p.id = new.proprietaire), true) into prudent;
  if not prudent then
    return new;
  end if;

  select string_agg(coalesce(x ->> 'nom', '?'), ', ') into interdits
    from jsonb_array_elements(new.blocs || coalesce(new.bureau -> 'blocs', '[]'::jsonb)) bloc,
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
