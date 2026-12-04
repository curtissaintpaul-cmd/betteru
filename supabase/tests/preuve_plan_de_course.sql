-- Preuve du plan de course, à lancer sur le vrai projet (après la migration « plan_de_course »).
-- Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce qu'il a écrit (programmes
-- et objectifs d'essai). Rien ne reste. Le message d'erreur contient le compte rendu.
do $preuve$
declare
  moi uuid;
  autre uuid;
  lundi constant date := (now() at time zone 'Europe/Paris')::date - (extract(isodow from (now() at time zone 'Europe/Paris')::date)::integer - 1);
  detail constant jsonb := jsonb_build_object(
    'distance_km', 9, 'mot', 'Preuve',
    'rythme', jsonb_build_object('zone', 'Preuve', 'allure', '6:00-6:20', 'pulsations', '150-160'),
    'blocs', jsonb_build_array(jsonb_build_object('titre', 'Preuve', 'duree', '20 min', 'repos', null, 'rythme', null)));
  n integer;
  compte_rendu text := '';
  echecs integer := 0;

begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  if moi is null or autre is null then raise exception 'Préalable : deux profils'; end if;

  insert into public.programmes (id, proprietaire, du, au, prepare_le, resume)
    values ('00000000-0000-4000-8000-000000000001', moi, lundi, lundi + 27, now() + interval '1 day', 'Preuve');

  -- ───── Détail de sortie : sur une course, accepté ; ailleurs ou mal formé, refusé ─────
  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, cle, sortie)
    values ('00000000-0000-4000-8000-000000000001', 'course-preuve', moi, lundi + 1, 'course', 'Preuve', true, detail);
  compte_rendu := compte_rendu || E'\nOK     course avec son détail : acceptée';
  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, sortie)
      values ('00000000-0000-4000-8000-000000000001', 'cours-preuve', moi, lundi + 2, 'cours', 'Preuve', detail);
    compte_rendu := compte_rendu || E'\nÉCHEC  détail de sortie sur un cours accepté'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     détail de sortie sur autre chose qu''une course : refusé';
  end;
  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, sortie)
      values ('00000000-0000-4000-8000-000000000001', 'course-preuve-2', moi, lundi + 3, 'course', 'Preuve', '"texte"'::jsonb);
    compte_rendu := compte_rendu || E'\nÉCHEC  détail mal formé accepté'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     détail mal formé (pas de blocs) : refusé';
  end;

  -- ───── Objectifs : fenêtre courte, préparation avant la course ─────
  insert into public.objectifs_course (proprietaire, id, nom, lieu, du, au, distance_km, but, depuis)
    values (moi, 'preuve-semi', 'Preuve', 'Ville', lundi + 60, lundi + 60, 21.1, 'Finir', lundi),
           (moi, 'preuve-trail', 'Preuve trail', null, lundi + 90, lundi + 92, null, null, null),
           (autre, 'preuve-autre', 'Preuve autre', null, lundi + 60, lundi + 60, 10, null, null);
  compte_rendu := compte_rendu || E'\nOK     objectifs (jour fixé, fenêtre de 3 jours) : acceptés';
  begin
    insert into public.objectifs_course (proprietaire, id, nom, du, au) values (moi, 'preuve-longue', 'Preuve', lundi + 60, lundi + 80);
    compte_rendu := compte_rendu || E'\nÉCHEC  fenêtre de 20 jours acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     fenêtre de plus de 14 jours : refusée';
  end;
  begin
    insert into public.objectifs_course (proprietaire, id, nom, du, au, depuis) values (moi, 'preuve-depuis', 'Preuve', lundi + 60, lundi + 60, lundi + 61);
    compte_rendu := compte_rendu || E'\nÉCHEC  préparation commencée après la course acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     début de préparation après la course : refusé';
  end;
  -- Mise à jour par identifiant (ce que fait la préparation), sans effacement.
  insert into public.objectifs_course (proprietaire, id, nom, du, au) values (moi, 'preuve-semi', 'Preuve corrigée', lundi + 61, lundi + 61)
    on conflict (proprietaire, id) do update set nom = excluded.nom, du = excluded.du, au = excluded.au;
  select count(*) into n from public.objectifs_course where proprietaire = moi and id = 'preuve-semi' and nom = 'Preuve corrigée';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     objectif mis à jour par son identifiant' else E'\nÉCHEC  mise à jour par identifiant' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── Connecté : je lis mes objectifs, pas ceux de l'autre ; je n'écris rien ─────
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  select count(*) into n from public.objectifs_course;
  compte_rendu := compte_rendu || case when n = 2 then E'\nOK     connecté : je lis mes 2 objectifs, pas celui de l''autre' else E'\nÉCHEC  connecté : ' || n || ' objectif(s) lus' end;
  if n <> 2 then echecs := echecs + 1; end if;
  select count(*) into n from public.seances_prevues where id = 'course-preuve' and sortie ->> 'mot' = 'Preuve';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     connecté : je lis le détail de ma sortie' else E'\nÉCHEC  détail de sortie illisible' end;
  if n <> 1 then echecs := echecs + 1; end if;
  begin
    insert into public.objectifs_course (proprietaire, id, nom, du, au) values (moi, 'preuve-app', 'Depuis l''app', lundi + 60, lundi + 60);
    compte_rendu := compte_rendu || E'\nÉCHEC  objectif écrit depuis l''app'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     écrire un objectif depuis l''app : refusé';
  end;

  -- ───── L'autre ne voit pas mes objectifs ─────
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  select count(*) into n from public.objectifs_course where proprietaire = moi;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     l''autre ne voit aucun de mes objectifs' else E'\nÉCHEC  l''autre voit ' || n || ' de mes objectifs' end;
  if n <> 0 then echecs := echecs + 1; end if;

  -- ───── Sans connexion : rien ne se lit ─────
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    select count(*) into n from public.objectifs_course;
    compte_rendu := compte_rendu || E'\nÉCHEC  objectifs lisibles sans code'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     sans code : objectifs illisibles';
  end;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
