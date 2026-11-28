-- Alerte de sécurité Supabase (lints 0028 et 0029) : la fonction public.rls_auto_enable(), créée par
-- Supabase pour activer la sécurité des lignes sur chaque nouvelle table, était exécutable par les
-- visiteurs et par les comptes connectés. Elle n'est déclenchée que par la base elle-même (événement
-- « fin d'une commande de structure ») : retirer le droit d'exécution ne change pas son déclenchement.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- prive.comptes_autorises n'a volontairement aucune règle (lint 0008, information) : personne ne la
-- lit par l'API ; seule la fonction prive.nouveau_compte() la consulte.
comment on table prive.comptes_autorises is
  'Les deux seuls comptes autorisés. Aucune règle d''accès : illisible par l''API, lue seulement par prive.nouveau_compte().';
