-- Preuve : le lien avec Strava (migration 20261218100000_strava.sql), sur le vrai projet.
--   1. L'app ne peut ouvrir un ticket que pour elle-même, avec un retour dans l'app ; pas sans compte.
--   2. L'app ne lit jamais les jetons et n'appelle aucune fonction réservée à « strava ».
--   3. Un ticket ne sert qu'une fois, et pas après 10 minutes.
--   4. Un compte Strava ne sert qu'à un profil ; la déconnexion efface le lien et rend le jeton.
-- Rien de réel n'est touché : faux numéro Strava, faux jetons, et tout est annulé à la fin (erreur
-- volontaire).
do $preuve$
declare
  curtis uuid;
  malaurie uuid;
  j uuid;
  j2 uuid;
  n integer;
  b boolean;
  t text;
  r text := '';
begin
  select id into curtis from public.profils where prenom = 'Curtis' and not proche;
  select id into malaurie from public.profils where prenom = 'Malaurie' and not proche;

  -- 1 et 2. Côté app, connecté comme Curtis.
  perform set_config('request.jwt.claims', json_build_object('sub', curtis, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin
    perform public.strava_ouvrir('https://pirate.example/vol');
    r := r || E'\nÉCHEC  retour hors de l''app accepté';
  exception when others then r := r || E'\nOK     retour hors de l''app refusé';
  end;
  j := public.strava_ouvrir('exps://exemple.exp.direct/--/profil');
  j2 := public.strava_ouvrir('http://localhost:8090/profil');
  r := r || format(E'\n%s  tickets ouverts (Expo Go, web)', case when j is not null and j2 is not null then 'OK   ' else 'ÉCHEC' end);
  begin
    perform count(*) from prive.strava_liens;
    r := r || E'\nÉCHEC  l''app lit les jetons';
  exception when others then r := r || E'\nOK     l''app ne lit pas les jetons';
  end;
  begin
    perform public.strava_lier(curtis, 1, 'a', 'b', now(), 'read');
    r := r || E'\nÉCHEC  l''app se relie toute seule';
  exception when others then r := r || E'\nOK     l''app ne peut pas se relier sans Strava';
  end;
  begin
    perform public.strava_passage(j2);
    r := r || E'\nÉCHEC  l''app lit un ticket';
  exception when others then r := r || E'\nOK     l''app ne lit pas les tickets';
  end;
  begin
    perform public.strava_retirer(malaurie);
    r := r || E'\nÉCHEC  l''app efface le lien d''un autre';
  exception when others then r := r || E'\nOK     l''app n''efface pas le lien d''un autre';
  end;
  b := public.strava_relie();
  r := r || format(E'\n%s  pas encore relié (%s)', case when b is false then 'OK   ' else 'ÉCHEC' end, b);

  -- Sans compte.
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  begin
    perform public.strava_ouvrir('betteru://profil');
    r := r || E'\nÉCHEC  ticket ouvert sans compte';
  exception when others then r := r || E'\nOK     pas de ticket sans compte';
  end;

  -- 3 et 4. Côté fonction « strava ».
  perform set_config('role', 'service_role', true);
  select count(*) into n from public.strava_passage(j);
  r := r || format(E'\n%s  ancien ticket remplacé par le nouveau (%s)', case when n = 0 then 'OK   ' else 'ÉCHEC' end, n);
  select count(*) into n from public.strava_passage(j2) p where p.profil = curtis and p.retour = 'http://localhost:8090/profil';
  r := r || format(E'\n%s  ticket rendu avec le bon profil et le bon retour', case when n = 1 then 'OK   ' else 'ÉCHEC' end);
  select count(*) into n from public.strava_passage(j2);
  r := r || format(E'\n%s  ticket à usage unique', case when n = 0 then 'OK   ' else 'ÉCHEC' end);

  perform set_config('role', 'postgres', true);
  insert into prive.strava_passages (profil, retour, expire_le) values (curtis, 'betteru://profil', now() - interval '1 second') returning jeton into j;
  perform set_config('role', 'service_role', true);
  select count(*) into n from public.strava_passage(j);
  r := r || format(E'\n%s  ticket périmé refusé', case when n = 0 then 'OK   ' else 'ÉCHEC' end);

  b := public.strava_lier(curtis, 999000111, 'faux-acces', 'faux-renouvellement', now() + interval '6 hours', 'read,activity:read_all');
  r := r || format(E'\n%s  Curtis relié', case when b then 'OK   ' else 'ÉCHEC' end);
  b := public.strava_lier(malaurie, 999000111, 'x', 'y', now(), 'read');
  r := r || format(E'\n%s  même compte Strava refusé pour Malaurie', case when b is false then 'OK   ' else 'ÉCHEC' end);

  perform set_config('request.jwt.claims', json_build_object('sub', curtis, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  b := public.strava_relie();
  r := r || format(E'\n%s  Curtis se voit relié', case when b then 'OK   ' else 'ÉCHEC' end);
  perform set_config('request.jwt.claims', json_build_object('sub', malaurie, 'role', 'authenticated')::text, true);
  b := public.strava_relie();
  r := r || format(E'\n%s  Malaurie ne l''est pas', case when b is false then 'OK   ' else 'ÉCHEC' end);

  perform set_config('role', 'service_role', true);
  t := public.strava_retirer(curtis);
  r := r || format(E'\n%s  déconnexion : jeton rendu pour la révocation', case when t = 'faux-renouvellement' then 'OK   ' else 'ÉCHEC' end);
  perform set_config('role', 'postgres', true);
  select count(*) into n from prive.strava_liens where profil = curtis;
  r := r || format(E'\n%s  déconnexion : lien effacé', case when n = 0 then 'OK   ' else 'ÉCHEC' end);

  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $preuve$;
