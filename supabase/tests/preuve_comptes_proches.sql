-- Preuve : les comptes des proches (migration 20261212120000_comptes_proches.sql), sur le vrai projet.
--   1. Un proche n'entre qu'avec une invitation valide (bon code, pas expirée, places restantes) et
--      une adresse inventée ; la place est décomptée.
--   2. Un proche ne lit que son profil ; rien du duo (profils, vitrine), et le duo ne lit rien de lui.
--   3. Un proche finit son accueil et choisit son programme de base ; Curtis et Malaurie ne peuvent
--      ni l'un ni l'autre (l'essai de l'accueil depuis leur Profil ne peut rien remplacer).
--   4. Prudence par identifiant : un proche sans gêne reçoit la version normale, avec une gêne la
--      prudente ; un proche qui s'appelle « Curtis » n'hérite pas de la prudence de Curtis.
--   5. Avant connexion, on ne voit que les prénoms du duo.
-- Tout est annulé à la fin (erreur volontaire) : comptes, invitation et lignes de test disparaissent.
do $preuve$
declare
  curtis uuid;
  p1 uuid := gen_random_uuid();
  p2 uuid := gen_random_uuid();
  n integer;
  b boolean;
  j jsonb;
  r text := '';
  ok text;
begin
  select id into curtis from public.profils where prenom = 'Curtis' and not proche;
  insert into prive.invitations (code, invite_par, places) values ('ESSAI1', curtis, 1);
  insert into prive.invitations (code, invite_par, expire_le) values ('VIEUX1', curtis, now() - interval '1 day');

  -- 1. Entrée.
  begin
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values
      (gen_random_uuid(), gen_random_uuid() || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"FAUX99"}');
    r := r || E'\nÉCHEC  code faux accepté';
  exception when others then r := r || E'\nOK     code faux refusé';
  end;
  begin
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values
      (gen_random_uuid(), gen_random_uuid() || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"VIEUX1"}');
    r := r || E'\nÉCHEC  code expiré accepté';
  exception when others then r := r || E'\nOK     code expiré refusé';
  end;
  begin
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values
      (gen_random_uuid(), 'lea@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"ESSAI1"}');
    r := r || E'\nÉCHEC  adresse non inventée acceptée';
  exception when others then r := r || E'\nOK     adresse non inventée refusée';
  end;
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (p1, p1 || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"essai1"}');
  select count(*) into n from public.profils where id = p1 and proche and invite_par = curtis and prudent is null;
  select places into ok from prive.invitations where code = 'ESSAI1';
  r := r || format(E'\n%s  bon code (minuscules acceptées) : profil de proche créé, places restantes %s',
    case when n = 1 and ok = '0' then 'OK   ' else 'ÉCHEC' end, ok);
  begin
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values
      (p2, p2 || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"ESSAI1"}');
    r := r || E'\nÉCHEC  code plein accepté';
  exception when others then r := r || E'\nOK     code plein refusé';
  end;
  update prive.invitations set places = 1 where code = 'ESSAI1';
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (p2, p2 || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"ESSAI1"}');

  -- Le duo a une ligne de vitrine (celle de Curtis, de test).
  insert into public.duo (id, proprietaire, jour, faite, notee_le) values (gen_random_uuid(), curtis, current_date, true, now());

  -- 2 et 3. Le proche p1, connecté.
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.profils;
  r := r || format(E'\n%s  le proche ne lit que son profil (%s ligne)', case when n = 1 then 'OK   ' else 'ÉCHEC' end, n);
  select count(*) into n from public.duo;
  r := r || format(E'\n%s  le proche ne lit pas la vitrine du duo (%s ligne)', case when n = 0 then 'OK   ' else 'ÉCHEC' end, n);
  begin
    insert into prive.invitations (code, invite_par) values ('PIRATE', p1);
    r := r || E'\nÉCHEC  le proche crée une invitation';
  exception when others then r := r || E'\nOK     le proche ne touche pas aux invitations';
  end;
  j := public.programme_de_base('force', 'debut');
  r := r || format(E'\n%s  avant l''accueil, prudence inconnue = prudent (%s)', case when (j ->> 'prudent')::boolean then 'OK   ' else 'ÉCHEC' end, j ->> 'prudent');
  -- Il s'appelle Curtis, sans gêne.
  perform public.terminer_accueil('Curtis', 'h', 'route', '10k', '{"cinq": 1500, "longue": null}', false);
  insert into public.programme_choisi (cle, variante, niveau, jours, debut, jour_long, piste)
    values ('route', '10k', 'debut', '{1,3,5}', date_trunc('week', current_date)::date, 5, true);
  select count(*) into n from public.programme_choisi;
  r := r || format(E'\n%s  le proche finit l''accueil et choisit son programme', case when n = 1 then 'OK   ' else 'ÉCHEC' end);
  j := public.programme_de_base('force', 'debut');
  r := r || format(E'\n%s  sans gêne : version normale (%s)', case when not (j ->> 'prudent')::boolean then 'OK   ' else 'ÉCHEC' end, j ->> 'prudent');
  insert into public.duo (id, proprietaire, jour, faite, notee_le) values (gen_random_uuid(), p1, current_date, true, now());

  -- Le proche p2 a une gêne : version prudente, même avec le prénom Curtis.
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  perform public.terminer_accueil('Curtis', 'f', 'muscu', 'force', '{}', true);
  j := public.programme_de_base('force', 'debut');
  select count(*) into n from public.exercices where vigilance in ('forte', 'inconnue');
  r := r || format(E'\n%s  avec une gêne : version prudente, %s fiche forte lue', case when (j ->> 'prudent')::boolean and n = 0 then 'OK   ' else 'ÉCHEC' end, n);

  -- Curtis, connecté : il ne voit aucun proche, et l'accueil ne peut rien écrire chez lui.
  perform set_config('request.jwt.claims', json_build_object('sub', curtis, 'role', 'authenticated')::text, true);
  select count(*) into n from public.profils;
  r := r || format(E'\n%s  Curtis ne lit que les profils du duo (%s)', case when n = 2 then 'OK   ' else 'ÉCHEC' end, n);
  select count(*) into n from public.duo where proprietaire in (p1, p2);
  r := r || format(E'\n%s  Curtis ne lit pas la vitrine d''un proche (%s ligne)', case when n = 0 then 'OK   ' else 'ÉCHEC' end, n);
  begin
    perform public.terminer_accueil('Essai', 'h', 'route', '10k', '{}', false);
    r := r || E'\nÉCHEC  l''accueil a écrit dans le profil de Curtis';
  exception when others then r := r || E'\nOK     l''accueil ne peut pas écrire dans le profil de Curtis';
  end;
  begin
    insert into public.programme_choisi (cle, variante, niveau, jours, debut)
      values ('route', '10k', 'debut', '{1,3,5}', date_trunc('week', current_date)::date);
    r := r || E'\nÉCHEC  un programme de base a remplacé celui de Curtis';
  exception when others then r := r || E'\nOK     aucun programme de base ne peut remplacer celui de Curtis';
  end;
  select prudent into b from public.profils where id = curtis;
  r := r || format(E'\n%s  Curtis garde sa prudence (%s)', case when b is false then 'OK   ' else 'ÉCHEC' end, b);

  -- 5. Avant connexion.
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  select count(*) into n from public.profils;
  r := r || format(E'\n%s  avant connexion : %s prénoms visibles (le duo seulement)', case when n = 2 then 'OK   ' else 'ÉCHEC' end, n);

  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $preuve$;
