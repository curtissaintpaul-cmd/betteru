-- Preuve des règles du casier (sécurité au niveau des lignes), à lancer sur le vrai projet.
--
-- Tout se passe dans un seul bloc qui finit par une erreur volontaire : la base ANNULE alors tout
-- ce que le bloc a écrit (comptes de test, séances de test). Rien ne reste. Le message d'erreur
-- contient le compte rendu, une ligne par vérification : « OK » ou « ÉCHEC ».
--
-- Préalable : aucun vrai compte Curtis ou Malaurie (le script crée les deux, avec de faux identifiants).
do $preuve$
declare
  a uuid := gen_random_uuid(); -- joue Curtis
  b uuid := gen_random_uuid(); -- joue Malaurie
  sa uuid := gen_random_uuid(); -- séance de A
  sb uuid := gen_random_uuid(); -- séance de B
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
begin
  -- Chaque changement d'identité imite une requête de l'app : rôle « authenticated » + identifiant du compte.

  -- 0. Un inconnu ne peut pas créer de compte.
  begin
    insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'inconnu@betteru.invalid', 'authenticated', 'authenticated');
    compte_rendu := compte_rendu || E'\nÉCHEC  un compte inconnu a pu être créé'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     un compte inconnu est refusé (' || sqlerrm || ')';
  end;

  -- Les deux comptes autorisés : la base crée leur profil toute seule.
  insert into auth.users (id, email, aud, role) values
    (a, 'curtis@betteru.invalid', 'authenticated', 'authenticated'),
    (b, 'malaurie@betteru.invalid', 'authenticated', 'authenticated');
  select count(*) into n from public.profils where id in (a, b);
  compte_rendu := compte_rendu || case when n = 2 then E'\nOK     les 2 profils sont créés par la base'
                                       else E'\nÉCHEC  profils créés : ' || n end;
  if n <> 2 then echecs := echecs + 1; end if;

  -- ───── Malaurie (B) enregistre une séance privée et sa ligne de vitrine ─────
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.seances_faites (id, seance_id, jour, faite, ressenti, bien_passee, problemes, notee_le)
    values (sb, 'exemple', current_date, true, 'dur', false, array['gene'], now());
  insert into public.duo (id, jour, faite, bien_passee, notee_le) values (sb, current_date, true, false, now());

  -- ───── Curtis (A) ─────
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.seances_faites (id, seance_id, jour, faite, raison, notee_le)
    values (sa, 'exemple', current_date, false, 'maladie', now());
  insert into public.duo (id, jour, faite, notee_le) values (sa, current_date, false, now());

  select count(*) into n from public.seances_faites where proprietaire = b;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     A ne lit AUCUNE séance privée de B'
                                       else E'\nÉCHEC  A lit ' || n || ' séance(s) privée(s) de B' end;
  if n <> 0 then echecs := echecs + 1; end if;

  select count(*) into n from public.seances_faites;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     A lit sa propre séance privée (1)'
                                       else E'\nÉCHEC  A lit ' || n || ' séance(s) privée(s) au total' end;
  if n <> 1 then echecs := echecs + 1; end if;

  select count(*) into n from public.duo where proprietaire = b;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     A lit la ligne de vitrine (duo) de B'
                                       else E'\nÉCHEC  A lit ' || n || ' ligne(s) de vitrine de B' end;
  if n <> 1 then echecs := echecs + 1; end if;

  select count(*) into n from public.profils;
  compte_rendu := compte_rendu || case when n = 2 then E'\nOK     A lit les 2 profils (prénom, avatar)'
                                       else E'\nÉCHEC  A lit ' || n || ' profil(s)' end;
  if n <> 2 then echecs := echecs + 1; end if;

  begin
    insert into public.seances_faites (id, proprietaire, seance_id, jour, faite, raison, notee_le)
      values (gen_random_uuid(), b, 'exemple', current_date, false, 'autre', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  A a écrit une séance au nom de B'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     A ne peut pas écrire au nom de B (' || sqlerrm || ')';
  end;

  begin
    insert into public.duo (id, proprietaire, jour, faite, notee_le) values (gen_random_uuid(), b, current_date, true, now());
    compte_rendu := compte_rendu || E'\nÉCHEC  A a écrit dans la vitrine de B'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     A ne peut pas écrire dans la vitrine de B';
  end;

  begin
    update public.seances_faites set ressenti = 'facile' where id = sa;
    compte_rendu := compte_rendu || E'\nÉCHEC  A a pu modifier une séance enregistrée'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     une séance enregistrée ne peut pas être modifiée (' || sqlerrm || ')';
  end;

  begin
    delete from public.duo where id = sa;
    compte_rendu := compte_rendu || E'\nÉCHEC  A a pu effacer une ligne de vitrine'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     rien ne peut être effacé depuis l''app';
  end;

  -- Envoi en double (réseau coupé au mauvais moment) : ignoré, l'original reste intact.
  insert into public.seances_faites (id, seance_id, jour, faite, raison, notee_le)
    values (sa, 'exemple', current_date, false, 'autre', now())
    on conflict (id) do nothing;
  select count(*) into n from public.seances_faites where id = sa and raison = 'maladie';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     un envoi en double est ignoré, l''original reste intact'
                                       else E'\nÉCHEC  envoi en double : original modifié ou perdu' end;
  if n <> 1 then echecs := echecs + 1; end if;

  begin
    insert into public.seances_faites (id, seance_id, jour, faite, raison, ressenti, notee_le)
      values (gen_random_uuid(), 'exemple', current_date, false, 'autre', 'dur', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  une séance incohérente a été acceptée'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     une séance incohérente est refusée (pas faite + ressenti)';
  end;

  -- ───── Malaurie (B) ne voit pas la raison d'absence de Curtis ─────
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.seances_faites where proprietaire = a;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     B ne lit AUCUNE séance privée de A'
                                       else E'\nÉCHEC  B lit ' || n || ' séance(s) privée(s) de A' end;
  if n <> 0 then echecs := echecs + 1; end if;
  select count(*) into n from public.duo where proprietaire = a;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     B lit la ligne de vitrine (duo) de A'
                                       else E'\nÉCHEC  B lit ' || n || ' ligne(s) de vitrine de A' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── Visiteur non connecté (clé publique seule) ─────
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  select count(*) into n from (select prenom from public.profils) p;
  compte_rendu := compte_rendu || case when n = 2 then E'\nOK     un visiteur voit seulement quels prénoms ont un code (2)'
                                       else E'\nÉCHEC  visiteur : ' || n || ' prénom(s)' end;
  if n <> 2 then echecs := echecs + 1; end if;
  begin
    select count(*) into n from (select id from public.profils) p;
    compte_rendu := compte_rendu || E'\nÉCHEC  un visiteur lit les identifiants des profils'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     un visiteur ne lit pas les identifiants des profils';
  end;
  begin
    select count(*) into n from public.seances_faites;
    compte_rendu := compte_rendu || E'\nÉCHEC  un visiteur lit les séances privées'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     un visiteur ne lit pas les séances privées';
  end;
  begin
    select count(*) into n from public.duo;
    compte_rendu := compte_rendu || E'\nÉCHEC  un visiteur lit la vitrine'; echecs := echecs + 1;
  exception when others then
    compte_rendu := compte_rendu || E'\nOK     un visiteur ne lit pas la vitrine';
  end;

  perform set_config('role', 'postgres', true);
  raise exception 'COMPTE RENDU (tout est annulé) · % échec(s)%', echecs, compte_rendu;
end;
$preuve$;
