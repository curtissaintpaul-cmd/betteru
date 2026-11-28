-- Preuve des règles des charges, à lancer sur le vrai projet (après la migration « charges_par_tour »).
--
-- Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce qu'il a écrit (des
-- séances faites de test). Rien ne reste. Le message d'erreur contient le compte rendu.
do $preuve$
declare
  moi uuid;
  autre uuid;
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
  bonne jsonb := '[{"exercice_id":"og-test-4","numero":30,"nom":"Rowing","series":[{"poids_kg":12,"tout_fait":true},{"poids_kg":12,"tout_fait":true},{"poids_kg":10,"tout_fait":false}]},
                   {"exercice_id":"og-test-5","numero":51,"nom":"Pompe","series":[{"poids_kg":null,"tout_fait":true}]}]';
  essai record;
begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  if moi is null or autre is null then
    raise exception 'Préalable : les deux profils';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  insert into public.seances_faites (id, seance_id, jour, faite, ressenti, bien_passee, notee_le, charges, duree_min)
    values (gen_random_uuid(), 'og-test', current_date, true, 'moyen', true, now(), bonne, 52);
  compte_rendu := compte_rendu || E'\nOK     séance faite avec 2 charges (4 tours) et 52 min : acceptée';

  for essai in
    select * from (values
      ('poids de 500 kg', '[{"exercice_id":"x","series":[{"poids_kg":500,"tout_fait":true}]}]'::jsonb),
      ('aucun tour', '[{"exercice_id":"x","series":[]}]'::jsonb),
      ('21 tours', jsonb_build_array(jsonb_build_object('exercice_id','x','series',(select jsonb_agg(jsonb_build_object('poids_kg',10,'tout_fait',true)) from generate_series(1,21))))),
      ('ancienne forme (une note par exercice)', '[{"exercice_id":"x","poids_kg":20,"tout_fait":true,"baisse_serie":null,"baisse_kg":null}]'::jsonb),
      ('clé « tout_fait » absente d''un tour', '[{"exercice_id":"x","series":[{"poids_kg":20}]}]'::jsonb),
      ('poids écrit en texte', '[{"exercice_id":"x","series":[{"poids_kg":"20","tout_fait":true}]}]'::jsonb),
      ('pas un tableau', '{"exercice_id":"x"}'::jsonb)
    ) as t(nom, charges)
  loop
    begin
      insert into public.seances_faites (id, seance_id, jour, faite, ressenti, bien_passee, notee_le, charges)
        values (gen_random_uuid(), 'og-test', current_date, true, 'moyen', true, now(), essai.charges);
      compte_rendu := compte_rendu || E'\nÉCHEC  ' || essai.nom || ' : accepté'; echecs := echecs + 1;
    exception when check_violation then
      compte_rendu := compte_rendu || E'\nOK     ' || essai.nom || ' : refusé';
    end;
  end loop;

  begin
    insert into public.seances_faites (id, seance_id, jour, faite, raison, notee_le, charges)
      values (gen_random_uuid(), 'og-test', current_date, false, 'autre', now(), bonne);
    compte_rendu := compte_rendu || E'\nÉCHEC  séance non faite avec des charges : acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     séance non faite avec des charges : refusée';
  end;

  -- L'autre profil ne voit pas ces charges (la séance faite reste privée).
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  select count(*) into n from public.seances_faites where seance_id = 'og-test';
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     l''autre profil ne voit ni la séance ni ses charges'
                                       else E'\nÉCHEC  l''autre profil voit ' || n || ' séance(s) de test' end;
  if n <> 0 then echecs := echecs + 1; end if;

  -- La vitrine Duo n'a pas de colonne pour les charges.
  select count(*) into n from information_schema.columns where table_schema = 'public' and table_name = 'duo' and column_name = 'charges';
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     la vitrine Duo n''a aucune place pour les charges'
                                       else E'\nÉCHEC  la vitrine Duo a une colonne charges' end;
  if n <> 0 then echecs := echecs + 1; end if;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
