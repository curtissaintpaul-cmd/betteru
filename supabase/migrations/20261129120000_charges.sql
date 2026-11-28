-- BetterU · marche 1B : charges notées et durée de la séance (PRD, sections 7 et 11).
--
-- Les charges voyagent AVEC la séance faite, dans le même envoi : elles en ont donc toutes les
-- règles (privées, lues par leur seul propriétaire, jamais modifiées ni effacées depuis l'app).
-- Elles ne vont jamais dans la vitrine Duo. La durée, elle, est aussi visible dans la vitrine
-- (« type et durée », section 9), où la colonne existe déjà.
--
-- Une séance non faite n'a ni charge ni durée. Chaque charge est vérifiée par la base : forme
-- attendue, poids entre 0 et 300 kg, et une baisse seulement si toutes les reps n'ont pas été faites.

create function prive.charges_valides(charges jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  c jsonb;
  t_id text; t_fait text; t_nom text; t_num text; t_poids text; t_serie text; t_bkg text;
begin
  if jsonb_typeof(charges) is distinct from 'array' then
    return false;
  end if;
  if jsonb_array_length(charges) > 60 then
    return false;
  end if;
  for c in select * from jsonb_array_elements(charges) loop
    if jsonb_typeof(c) <> 'object' then
      return false;
    end if;
    -- Une clé absente vaut « absent » : jamais un résultat inconnu qui laisserait passer.
    t_id := coalesce(jsonb_typeof(c -> 'exercice_id'), 'absent');
    t_fait := coalesce(jsonb_typeof(c -> 'tout_fait'), 'absent');
    t_nom := coalesce(jsonb_typeof(c -> 'nom'), 'null');
    t_num := coalesce(jsonb_typeof(c -> 'numero'), 'null');
    t_poids := coalesce(jsonb_typeof(c -> 'poids_kg'), 'absent');
    t_serie := coalesce(jsonb_typeof(c -> 'baisse_serie'), 'absent');
    t_bkg := coalesce(jsonb_typeof(c -> 'baisse_kg'), 'absent');
    if t_id <> 'string' or char_length(c ->> 'exercice_id') not between 1 and 100
       or t_fait <> 'boolean'
       or t_nom not in ('string', 'null')
       or t_num not in ('number', 'null')
       or t_poids not in ('number', 'null')
       or t_serie not in ('number', 'null')
       or t_bkg not in ('number', 'null') then
      return false;
    end if;
    if (t_poids = 'number' and ((c ->> 'poids_kg')::numeric <= 0 or (c ->> 'poids_kg')::numeric > 300))
       or (t_bkg = 'number' and ((c ->> 'baisse_kg')::numeric <= 0 or (c ->> 'baisse_kg')::numeric > 300)) then
      return false;
    end if;
    -- Tout fait : pas de baisse. Pas tout fait : la série où l'on a baissé (1 à 20).
    if (c ->> 'tout_fait')::boolean then
      if t_serie = 'number' or t_bkg = 'number' then
        return false;
      end if;
    elsif t_serie <> 'number' or (c ->> 'baisse_serie')::numeric not between 1 and 20 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;
revoke all on function prive.charges_valides(jsonb) from public, anon;
grant execute on function prive.charges_valides(jsonb) to authenticated; -- utilisée par la contrainte ci-dessous

alter table public.seances_faites
  add column charges jsonb not null default '[]',
  add column duree_min integer check (duree_min between 1 and 600),
  add constraint charges_valides check (prive.charges_valides(charges)),
  add constraint rien_si_pas_faite check (faite or (charges = '[]'::jsonb and duree_min is null));
