-- Preuve : les cours réservés et les séances à soi (migrations 20261218090000_cours_reserves.sql, 20261223200000_equipe.sql
-- et 20261224170000_ajouter_une_seance.sql), sur le vrai projet.
--   1. Un proche note ses cours, les lit, enlève une semaine ; il ne change ni le type ni le jour.
--   2. Son équipe voit type, jour, heure et prénom des cours (jamais des séances à soi), sans pouvoir les
--      lire dans la table, les changer ni les effacer.
--   3. Hors de l'équipe on ne voit rien ; Curtis, dans l'équipe, voit le cours et peut noter le sien.
--   4. Avant connexion : rien.
-- Tout est annulé à la fin (erreur volontaire) : comptes, invitations et cours de test disparaissent.
do $preuve$
declare
  curtis uuid;
  malaurie uuid;
  p1 uuid := gen_random_uuid();
  p2 uuid := gen_random_uuid();
  p3 uuid := gen_random_uuid();
  c1 uuid := gen_random_uuid();
  n integer;
  t text;
  r text := '';
begin
  select id into curtis from public.profils where prenom = 'Curtis' and not proche;
  select id into malaurie from public.profils where prenom = 'Malaurie' and not proche;
  insert into prive.invitations (code, invite_par, places) values ('COURS1', curtis, 2), ('COURS2', malaurie, 1);
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (p1, p1 || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"COURS1"}'),
    (p2, p2 || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"COURS1"}'),
    (p3, p3 || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"COURS2"}');
  update public.profils set prenom = 'Léa' where id = p1;
  update public.profils set prenom = 'Tom' where id = p2;
  update public.profils set prenom = 'Zoé', equipe = null where id = p3;

  -- 1. Léa (p1) note un cours.
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.cours_reserves (id, jour, heure, type, chaque_semaine, note_le) values (c1, current_date + 1, '19:00', 'CrossFit', true, now());
  select count(*) into n from public.cours_reserves;
  r := r || format(E'\n%s  Léa note et lit son cours (%s ligne)', case when n = 1 then 'OK   ' else 'ÉCHEC' end, n);
  update public.cours_reserves set sauf = array[current_date + 8] where id = c1;
  select count(*) into n from public.cours_reserves where id = c1 and sauf = array[current_date + 8];
  r := r || format(E'\n%s  Léa enlève une semaine', case when n = 1 then 'OK   ' else 'ÉCHEC' end);
  begin
    update public.cours_reserves set type = 'Hyrox' where id = c1;
    r := r || E'\nÉCHEC  Léa change le type de son cours';
  exception when others then r := r || E'\nOK     le type ne se change pas (on enlève et on renote)';
  end;
  begin
    insert into public.cours_reserves (id, proprietaire, jour, heure, type, note_le) values (gen_random_uuid(), p2, current_date, '07:00', 'CrossFit', now());
    r := r || E'\nÉCHEC  Léa note un cours au nom de Tom';
  exception when others then r := r || E'\nOK     Léa ne note pas au nom d''un autre';
  end;

  begin
    insert into public.cours_reserves (id, jour, heure, type, note_le)
      select gen_random_uuid(), current_date + 1, '18:00', x, now() from unnest(array['Course', 'Muscu', 'Vélo', 'Natation', 'Séance']) x;
    r := r || E'\nOK     Léa ajoute ses séances à elle';
  exception when others then r := r || E'\nÉCHEC  Léa ne peut pas ajouter ses séances à elle';
  end;
  begin
    insert into public.cours_reserves (id, jour, heure, type, note_le) values (gen_random_uuid(), current_date, '07:00', 'Pétanque', now());
    r := r || E'\nÉCHEC  un type inconnu passe';
  exception when others then r := r || E'\nOK     un type inconnu est refusé';
  end;

  -- 2. Tom (p2), même équipe : le cours seulement, pas les séances à soi.
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cours_reserves;
  r := r || format(E'\n%s  Tom ne lit pas la table des cours de Léa (%s ligne)', case when n = 0 then 'OK   ' else 'ÉCHEC' end, n);
  select string_agg(prenom || ' ' || type || ' ' || to_char(heure, 'HH24:MI'), ', ') into t from public.cours_du_groupe();
  r := r || format(E'\n%s  Tom voit le cours de son équipe (%s)', case when t = 'Léa CrossFit 19:00' then 'OK   ' else 'ÉCHEC' end, t);
  delete from public.cours_reserves where id = c1;
  update public.cours_reserves set fin = current_date where id = c1;
  perform set_config('role', 'postgres', true);
  select count(*) into n from public.cours_reserves where id = c1 and fin is null;
  r := r || format(E'\n%s  Tom ne change ni n''efface le cours de Léa', case when n = 1 then 'OK   ' else 'ÉCHEC' end);

  -- 3. Zoé (hors de l'équipe) et Curtis.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p3, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cours_du_groupe();
  r := r || format(E'\n%s  Zoé, hors de l''équipe, ne voit rien (%s)', case when n = 0 then 'OK   ' else 'ÉCHEC' end, n);
  perform set_config('request.jwt.claims', json_build_object('sub', curtis, 'role', 'authenticated')::text, true);
  select count(*) into n from public.cours_du_groupe();
  r := r || format(E'\n%s  Curtis voit le cours de Léa (%s)', case when n = 1 then 'OK   ' else 'ÉCHEC' end, n);
  begin
    insert into public.cours_reserves (id, jour, heure, type, note_le) values (gen_random_uuid(), current_date, '19:00', 'CrossFit', now());
    r := r || E'\nOK     Curtis note son cours';
  exception when others then r := r || E'\nÉCHEC  Curtis ne peut pas noter son cours';
  end;

  -- 4. Avant connexion.
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  begin
    perform public.cours_du_groupe();
    r := r || E'\nÉCHEC  avant connexion, la liste de l''équipe s''ouvre';
  exception when others then r := r || E'\nOK     avant connexion : rien';
  end;

  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $preuve$;
