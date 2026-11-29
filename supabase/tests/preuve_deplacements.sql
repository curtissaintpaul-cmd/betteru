-- Preuve des règles des déplacements d'open gym, à lancer sur le vrai projet (après la migration
-- « deplacements »). Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce qu'il
-- a écrit (un programme de test, ses séances, des déplacements de test). Rien ne reste. Le message
-- d'erreur contient le compte rendu.
do $preuve$
declare
  moi uuid;
  autre uuid;
  p_p uuid := gen_random_uuid();
  mobilite integer;
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
  bloc text := '[{"titre":"Bloc","format":"1 tour","finisher":false,"theme":null,"duree_min":30,"exercices":[{"id":"e1","numero":%s,"nom":"test","volume":"10","repos":null,"note":null,"source":"T11"}]}]';
  essai record;
begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  select numero into mobilite from public.exercices where vigilance = 'faible' and famille = 'mobilite' limit 1;
  if moi is null or autre is null or mobilite is null then
    raise exception 'Préalable : deux profils et la bibliothèque chargée';
  end if;

  -- ───── Un programme de test (en tant que Mac) : open gym le lundi 11/01/2027, cours le mercredi ─────
  insert into public.programmes (id, proprietaire, du, au, prepare_le, resume)
    values (p_p, moi, '2027-01-04', '2027-01-31', now(), 'test');
  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
    values (p_p, 'og-test', moi, '2027-01-11', 'open-gym', 'Test', 30, 'moyenne', format(bloc, mobilite)::jsonb);
  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
    values (p_p, 'cours-test', moi, '2027-01-13', 'cours', 'WOD', 60, '[]');

  -- ───── En tant que « moi », connecté ─────
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  insert into public.deplacements (id, seance_id, vers, note_le) values (gen_random_uuid(), 'og-test', '2027-01-12', now());
  insert into public.deplacements (id, seance_id, vers, note_le) values (gen_random_uuid(), 'og-test', '2027-01-17', now());
  compte_rendu := compte_rendu || E'\nOK     déplacer son open gym dans sa semaine (mardi, dimanche) : accepté';

  for essai in
    select * from (values
      ('vers la semaine suivante', 'og-test', '2027-01-18'::date),
      ('vers la semaine précédente', 'og-test', '2027-01-10'::date),
      ('déplacer un cours', 'cours-test', '2027-01-14'::date),
      ('séance inconnue', 'og-inconnu', '2027-01-12'::date)
    ) as t(nom, seance, vers)
  loop
    begin
      insert into public.deplacements (id, seance_id, vers, note_le) values (gen_random_uuid(), essai.seance, essai.vers, now());
      compte_rendu := compte_rendu || E'\nÉCHEC  ' || essai.nom || ' : accepté'; echecs := echecs + 1;
    exception when check_violation then
      compte_rendu := compte_rendu || E'\nOK     ' || essai.nom || ' : refusé';
    end;
  end loop;

  begin
    insert into public.deplacements (id, proprietaire, seance_id, vers, note_le) values (gen_random_uuid(), autre, 'og-test', '2027-01-12', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  déplacement rangé chez l''autre accepté'; echecs := echecs + 1;
  exception when insufficient_privilege or check_violation then
    compte_rendu := compte_rendu || E'\nOK     impossible de ranger un déplacement chez l''autre';
  end;

  begin
    update public.deplacements set vers = '2027-01-15' where proprietaire = moi;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     un déplacement ne se modifie pas (rien de touché)'
                                         else E'\nÉCHEC  déplacement modifié' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     un déplacement ne se modifie pas (refusé)';
  end;

  begin
    delete from public.deplacements where proprietaire = moi;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     un déplacement ne s''efface pas (rien de touché)'
                                         else E'\nÉCHEC  déplacement effacé' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     un déplacement ne s''efface pas (refusé)';
  end;

  -- L'autre profil ne voit pas mes déplacements.
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  select count(*) into n from public.deplacements where proprietaire = moi;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     l''autre profil ne voit pas mes déplacements'
                                       else E'\nÉCHEC  l''autre profil voit ' || n || ' déplacement(s)' end;
  if n <> 0 then echecs := echecs + 1; end if;

  -- Pas même en essayant de déplacer MON open gym en son nom.
  begin
    insert into public.deplacements (id, seance_id, vers, note_le) values (gen_random_uuid(), 'og-test', '2027-01-12', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  l''autre a déplacé mon open gym'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     l''autre ne peut pas déplacer mon open gym';
  end;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
