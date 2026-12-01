-- Preuve des règles des encouragements, à lancer sur le vrai projet (après la migration
-- « encouragements »). Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce qu'il
-- a écrit. Rien ne reste. Le message d'erreur contient le compte rendu.
do $preuve$
declare
  moi uuid;
  autre uuid;
  mon_mot uuid := gen_random_uuid();
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
  essai record;
begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  if moi is null or autre is null then raise exception 'Préalable : deux profils'; end if;

  -- ───── En tant que « moi », connecté ─────
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  insert into public.encouragements (id, pour, texte, envoye_le) values (mon_mot, autre, 'Bien joué', now());
  compte_rendu := compte_rendu || E'\nOK     encourager l''autre : accepté';

  -- Le même envoyé deux fois (réseau qui coupe) : pas de doublon.
  insert into public.encouragements (id, pour, texte, envoye_le) values (mon_mot, autre, 'Bien joué', now())
    on conflict (id) do nothing;
  select count(*) into n from public.encouragements where id = mon_mot;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     renvoyé deux fois : un seul gardé' else E'\nÉCHEC  doublon' end;
  if n <> 1 then echecs := echecs + 1; end if;

  for essai in
    select * from (values
      ('s''encourager soi-même', moi, 'Bravo'),
      ('texte vide', autre, '   '),
      ('texte de plus de 140 signes', autre, repeat('a', 141))
    ) as t(nom, pour, texte)
  loop
    begin
      insert into public.encouragements (id, pour, texte, envoye_le) values (gen_random_uuid(), essai.pour, essai.texte, now());
      compte_rendu := compte_rendu || E'\nÉCHEC  ' || essai.nom || ' : accepté'; echecs := echecs + 1;
    exception when check_violation then
      compte_rendu := compte_rendu || E'\nOK     ' || essai.nom || ' : refusé';
    end;
  end loop;

  begin
    insert into public.encouragements (id, de, pour, texte, envoye_le) values (gen_random_uuid(), autre, moi, 'Signé par l''autre', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  écrire au nom de l''autre accepté'; echecs := echecs + 1;
  exception when insufficient_privilege or check_violation then
    compte_rendu := compte_rendu || E'\nOK     impossible d''écrire au nom de l''autre';
  end;

  begin
    update public.encouragements set texte = 'modifié' where id = mon_mot;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     un encouragement ne se modifie pas (rien de touché)' else E'\nÉCHEC  encouragement modifié' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     un encouragement ne se modifie pas (refusé)';
  end;

  begin
    delete from public.encouragements where id = mon_mot;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     un encouragement ne s''efface pas (rien de touché)' else E'\nÉCHEC  encouragement effacé' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     un encouragement ne s''efface pas (refusé)';
  end;

  -- ───── En tant que l'autre : il lit ce qu'il a reçu ─────
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  select count(*) into n from public.encouragements where id = mon_mot;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     le destinataire le lit' else E'\nÉCHEC  le destinataire ne le voit pas' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── Sans connexion : rien ─────
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from public.encouragements;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     sans code : rien de lisible' else E'\nÉCHEC  lisible sans code' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     sans code : rien de lisible (refusé)';
  end;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
