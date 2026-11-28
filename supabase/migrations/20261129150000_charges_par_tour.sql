-- BetterU · marche 1B : charges notées tour par tour (28/11).
--
-- En circuit, on fait les tours d'affilée : une seule note par exercice ne disait pas à quel tour
-- on avait baissé. Chaque charge porte désormais la liste de ses tours (ou séries), dans l'ordre,
-- avec pour chacun le poids (ou le poids du corps) et « toutes les reps ? ». La série « où l'on a
-- baissé » disparaît : elle se lit tour par tour.
--
-- Même règles qu'avant pour le reste : privées, jamais dans la vitrine Duo, rien si la séance
-- n'est pas faite. Aucune charge n'était encore dans le casier : rien à convertir. Remettre la
-- contrainte revérifie quand même toutes les lignes existantes.

create or replace function prive.charges_valides(charges jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  c jsonb;
  s jsonb;
  t_poids text;
begin
  if jsonb_typeof(charges) is distinct from 'array' then
    return false;
  end if;
  if jsonb_array_length(charges) > 60 then
    return false;
  end if;
  for c in select * from jsonb_array_elements(charges) loop
    -- Une clé absente vaut « absent » : jamais un résultat inconnu qui laisserait passer.
    if jsonb_typeof(c) <> 'object'
       or coalesce(jsonb_typeof(c -> 'exercice_id'), 'absent') <> 'string'
       or char_length(c ->> 'exercice_id') not between 1 and 100
       or coalesce(jsonb_typeof(c -> 'nom'), 'null') not in ('string', 'null')
       or coalesce(jsonb_typeof(c -> 'numero'), 'null') not in ('number', 'null')
       or coalesce(jsonb_typeof(c -> 'series'), 'absent') <> 'array' then
      return false;
    end if;
    -- À part : la longueur d'une liste ne se demande qu'une fois sûr que c'en est une.
    if jsonb_array_length(c -> 'series') not between 1 and 20 then
      return false;
    end if;
    for s in select * from jsonb_array_elements(c -> 'series') loop
      if jsonb_typeof(s) <> 'object' or coalesce(jsonb_typeof(s -> 'tout_fait'), 'absent') <> 'boolean' then
        return false;
      end if;
      t_poids := coalesce(jsonb_typeof(s -> 'poids_kg'), 'absent');
      if t_poids not in ('number', 'null') then
        return false;
      end if;
      if t_poids = 'number' and ((s ->> 'poids_kg')::numeric <= 0 or (s ->> 'poids_kg')::numeric > 300) then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

alter table public.seances_faites
  drop constraint charges_valides,
  add constraint charges_valides check (prive.charges_valides(charges));
