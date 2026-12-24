-- BetterU · ajouter soi-même une séance (demande de Curtis, 24/12) : la phrase à trous ne notait que des cours réservés.
--
-- - La table des cours accepte aussi les séances à soi (recopiées de src/regles/base.ts, SEANCES_A_SOI). Rien n'est effacé
--   ni converti.
-- - L'équipe ne voit que les cours, pour venir avec : une séance à soi reste privée tant qu'elle n'est pas faite.
alter table public.cours_reserves
  drop constraint cours_reserves_type_check,
  add constraint cours_reserves_type_check check (type in (
    'CrossFit', 'Hyrox', 'Haltérophilie', 'Gymnastique', 'Mobilité', 'Autre',
    'Course', 'Muscu', 'Vélo', 'Natation', 'Séance'));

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
     and c.type not in ('Course', 'Muscu', 'Vélo', 'Natation', 'Séance')
     and (c.chaque_semaine or c.jour >= current_date - 7)
     and (c.fin is null or c.fin > current_date - 7);
$$;
