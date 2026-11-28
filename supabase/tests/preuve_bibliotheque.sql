-- Preuve des règles de la bibliothèque, à lancer sur le vrai projet APRÈS le chargement des données.
--
-- Même principe que preuve_rls.sql : un seul bloc qui finit par une erreur volontaire, la base
-- ANNULE donc tout ce qu'il a écrit (quatre exercices de test, numéros 9001 à 9004). Rien ne reste.
-- Le message d'erreur contient le compte rendu : une ligne « OK » ou « ÉCHEC » par vérification.
--
-- Il emprunte l'identité des deux vrais profils (lecture seule de leurs droits) : un profil non
-- prudent doit tout voir, un profil prudent jamais « forte » ni « inconnue ».
do $preuve$
declare
  non_prudent uuid;
  prudent uuid;
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
  fiche_test jsonb := '{"objectif":{"texte":"test","source":"inconnu"},"etapes":[],"points_cles":[],"muscles":{"liste":[],"source":"inconnu"},"materiel":{"liste":[],"source":"inconnu"},"variantes":[]}';
begin
  select p.id into non_prudent from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where not c.prudence limit 1;
  select p.id into prudent from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where c.prudence limit 1;
  if non_prudent is null or prudent is null then
    raise exception 'Préalable : un profil prudent et un profil non prudent (chargement fait ?)';
  end if;

  insert into public.exercices (numero, nom, famille, vigilance, fiche) values
    (9001, 'test faible', 'jambes', 'faible', fiche_test),
    (9002, 'test modérée', 'jambes', 'moderee', fiche_test),
    (9003, 'test forte', 'jambes', 'forte', fiche_test),
    (9004, 'test inconnue', 'jambes', 'inconnue', fiche_test);

  -- ───── Profil prudent ─────
  perform set_config('request.jwt.claims', json_build_object('sub', prudent, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.exercices where numero between 9001 and 9004;
  compte_rendu := compte_rendu || case when n = 2 then E'\nOK     prudent : voit faible et modérée seulement (2)'
                                       else E'\nÉCHEC  prudent : voit ' || n || ' exercices de test sur 4' end;
  if n <> 2 then echecs := echecs + 1; end if;

  select count(*) into n from public.exercices where vigilance in ('forte', 'inconnue');
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     prudent : aucune fiche forte ou inconnue, vraies fiches comprises'
                                       else E'\nÉCHEC  prudent : ' || n || ' fiches forte/inconnue visibles' end;
  if n <> 0 then echecs := echecs + 1; end if;

  select count(*) into n from public.prudences() where prudence;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     prudences() : un seul profil prudent'
                                       else E'\nÉCHEC  prudences() : ' || n || ' profils prudents' end;
  if n <> 1 then echecs := echecs + 1; end if;

  begin
    update public.exercices set nom = 'piraté' where numero = 9001;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     prudent : modification sans effet'
                                         else E'\nÉCHEC  prudent : a modifié un exercice' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     prudent : modification refusée';
  end;

  -- ───── Profil non prudent ─────
  perform set_config('request.jwt.claims', json_build_object('sub', non_prudent, 'role', 'authenticated')::text, true);
  select count(*) into n from public.exercices where numero between 9001 and 9004;
  compte_rendu := compte_rendu || case when n = 4 then E'\nOK     non prudent : voit les 4 exercices de test'
                                       else E'\nÉCHEC  non prudent : voit ' || n || ' sur 4' end;
  if n <> 4 then echecs := echecs + 1; end if;

  select count(*) into n from public.inspirations;
  compte_rendu := compte_rendu || case when n = 42 then E'\nOK     membre : lit les 42 fiches de séance'
                                       else E'\nÉCHEC  membre : lit ' || n || ' fiches de séance' end;
  if n <> 42 then echecs := echecs + 1; end if;

  begin
    insert into public.exercices (numero, nom, famille, vigilance, fiche) values (9005, 'intrus', 'jambes', 'faible', fiche_test);
    compte_rendu := compte_rendu || E'\nÉCHEC  non prudent : a pu ajouter un exercice'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     membre : ajout refusé';
  end;

  begin
    delete from public.inspirations where code = 'T01';
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     membre : suppression sans effet'
                                         else E'\nÉCHEC  membre : a supprimé une fiche de séance' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     membre : suppression refusée';
  end;

  -- ───── Visiteur sans compte ─────
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from public.exercices;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     visiteur : rien'
                                         else E'\nÉCHEC  visiteur : voit ' || n || ' exercices' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     visiteur : lecture refusée';
  end;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
