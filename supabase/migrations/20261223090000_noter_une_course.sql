-- BetterU · noter une course (demande de Curtis, 23/12) : distance courue et notes libres.
--
-- Privées comme le reste de « seances_faites » : elles ne vont jamais dans la vitrine « duo ».
-- Le temps couru prend la colonne duree_min qui existe déjà. Rien n'est converti ni effacé.
alter table public.seances_faites
  add column notes text check (char_length(notes) between 1 and 1000),
  add column distance_km numeric(5, 2) check (distance_km > 0 and distance_km <= 300),
  drop constraint rien_si_pas_faite,
  add constraint rien_si_pas_faite check (faite or (charges = '[]'::jsonb and duree_min is null and distance_km is null));

-- La notification disait « <type> fait » : une course est faite, au féminin. Le reste ne change pas.
create or replace function prive.notifier_seance_faite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prenom text;
  autre uuid;
begin
  if not new.faite or new.jour < (now() at time zone 'Europe/Paris')::date - 1
     or (select p.proche from public.profils p where p.id = new.proprietaire) then
    return null;
  end if;
  select p.prenom into prenom from public.profils p where p.id = new.proprietaire;
  for autre in select p.id from public.profils p where p.id <> new.proprietaire and not p.proche loop
    perform prive.notifier(
      autre,
      prenom,
      -- « Open gym fait. … », « Course faite. … » ; sans type connu : « Séance faite. … »
      case when new.type = 'Course' then 'Course faite' else coalesce(new.type || ' fait', 'Séance faite') end || '. Un mot pour l’encourager ?',
      '/duo'
    );
  end loop;
  return null;
end;
$$;
