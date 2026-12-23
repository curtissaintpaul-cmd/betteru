-- Preuve : l'Équipe (migration 20261223200000_equipe.sql). Tout est annulé à la fin (erreur volontaire).
--   1. Curtis et Malaurie forment l'équipe ; seul Curtis a un code, avec les places qui restent.
--   2. Qui entre avec ce code rejoint l'équipe ; la 11e personne est refusée.
--   3. L'équipe ne voit que jour et type des séances FAITES, et les statues sauf « ecoute ».
--   4. L'objectif est figé, la semaine se gagne, les semaines d'affilée se comptent.
--   5. On écrit à son équipe, pas à quelqu'un d'une autre ; on ne lit pas les tables directement.
do $preuve$
declare
  curtis uuid; malaurie uuid;
  lea uuid := gen_random_uuid(); autre uuid := gen_random_uuid(); etrangere uuid := gen_random_uuid();
  lundi date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  c text; c2 text; j jsonb; m jsonb; n integer; r text := '';
begin
  select id into curtis from public.profils where prenom = 'Curtis' and not proche;
  select id into malaurie from public.profils where prenom = 'Malaurie' and not proche;
  select count(*) into n from public.profils where equipe = (select equipe from public.profils where id = curtis);

  -- 1. Le code
  perform set_config('request.jwt.claims', json_build_object('sub', curtis)::text, true);
  set local role authenticated;
  c := public.code_equipe(); c2 := public.code_equipe();
  reset role;
  r := r || case when n = 2 and c = c2 and c ~ '^[A-Z0-9]{6}$' and (select places from prive.invitations where code = c) = 8 then E'\nOK     équipe de 2, un seul code, 8 places' else E'\nÉCHEC  code ou places' end;
  perform set_config('request.jwt.claims', json_build_object('sub', malaurie)::text, true);
  set local role authenticated;
  begin c2 := public.code_equipe(); r := r || E'\nÉCHEC  Malaurie obtient le code';
  exception when others then r := r || E'\nOK     code réservé à la personne qui a créé l''équipe'; end;
  reset role;

  -- 2. Rejoindre
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values (lea, lea || '@betteru.invalid', 'authenticated', 'authenticated', jsonb_build_object('invitation', c));
  select count(*) into n from public.profils a join public.profils b on a.equipe = b.equipe where a.id = curtis and b.id = lea and b.equipe_le is not null;
  r := r || case when n = 1 then E'\nOK     une amie rejoint l''équipe' else E'\nÉCHEC  équipe non rejointe' end;
  update public.profils set prenom = 'Léa', onboarde_le = now() where id = lea;
  insert into public.programme_choisi (proprietaire, cle, variante, niveau, jours, debut) values (lea, 'forme', 'toutes', 'debut', '{0,2,4}', lundi);
  for i in 1..7 loop
    autre := gen_random_uuid();
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values (autre, autre || '@betteru.invalid', 'authenticated', 'authenticated', jsonb_build_object('invitation', c));
  end loop;
  update prive.invitations set places = 5 where code = c; -- même un code mal réglé ne fait pas entrer une 11e personne
  begin
    autre := gen_random_uuid();
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values (autre, autre || '@betteru.invalid', 'authenticated', 'authenticated', jsonb_build_object('invitation', c));
    r := r || E'\nÉCHEC  11e personne acceptée';
  exception when others then r := r || E'\nOK     11e personne refusée'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', curtis)::text, true);
  set local role authenticated; c2 := public.code_equipe(); reset role;
  r := r || case when c2 is null then E'\nOK     équipe complète : plus de code' else E'\nÉCHEC  code donné à une équipe complète' end;

  -- 3. Ce que l'équipe voit
  delete from public.duo where proprietaire in (curtis, malaurie) and jour >= lundi - 28;
  delete from prive.equipe_semaines;
  insert into public.duo (id, proprietaire, jour, faite, type, duree_min, bien_passee, notee_le) values
    (gen_random_uuid(), malaurie, lundi, true, 'Open gym', 47, false, now()),
    (gen_random_uuid(), malaurie, lundi, false, 'Course', null, null, now());
  insert into public.statues (proprietaire, cle) values (malaurie, 'premier-pas'), (malaurie, 'ecoute');
  update public.profils set equipe_le = lundi - 10 where id = lea;
  perform set_config('request.jwt.claims', json_build_object('sub', lea)::text, true);
  set local role authenticated; j := public.mon_equipe(); reset role;
  select x into m from jsonb_array_elements(j -> 'membres') x where x ->> 'prenom' = 'Malaurie';
  r := r || case when jsonb_array_length(m -> 'seances') = 1 and (select array_agg(k order by k) from jsonb_object_keys(m -> 'seances' -> 0) k) = array['id', 'jour', 'le', 'type']
                  and (select array_agg(k order by k) from jsonb_object_keys(m) k) = array['id', 'portrait', 'prenom', 'proche', 'seances', 'sexe', 'sport', 'statues']
             then E'\nOK     seulement les séances faites : jour et type' else E'\nÉCHEC  séances : ' || (m -> 'seances')::text end;
  r := r || case when m -> 'statues' @> '[{"cle":"premier-pas"}]' and not m -> 'statues' @> '[{"cle":"ecoute"}]' then E'\nOK     « À l''écoute » reste privée' else E'\nÉCHEC  statues' end;
  r := r || case when jsonb_array_length(j -> 'membres') = 3 and not (j ->> 'invite')::boolean then E'\nOK     accueil pas fini : pas encore montré' else E'\nÉCHEC  membres' end;

  -- 4. L'objectif : 3 séances prévues par Léa, 80 % = 3 (2,4 arrondi au-dessus) ; figé même si son programme change
  update public.programme_choisi set jours = '{0,1,2,3,4}' where proprietaire = lea;
  insert into public.duo (id, proprietaire, jour, faite, type, notee_le) values
    (gen_random_uuid(), lea, lundi, true, 'Course', now()), (gen_random_uuid(), lea, lundi, true, 'Course', now()), (gen_random_uuid(), lea, lundi, true, 'Open gym', now());
  insert into prive.equipe_semaines select p.equipe, lundi - 7, 1 from public.profils p where p.id = lea;
  insert into prive.equipe_semaines select p.equipe, lundi - 7 * i, 1 from public.profils p, generate_series(3, 5) i where p.id = lea;
  insert into public.duo (id, proprietaire, jour, faite, type, notee_le) values (gen_random_uuid(), curtis, lundi - 7, true, 'Course', now()), (gen_random_uuid(), curtis, lundi - 21, true, 'Course', now()), (gen_random_uuid(), curtis, lundi - 28, true, 'Course', now()), (gen_random_uuid(), curtis, lundi - 35, true, 'Course', now());
  set local role authenticated; j := public.mon_equipe(); reset role;
  r := r || case when (j ->> 'but')::integer = 3 and (j ->> 'suite')::integer = 2 and (j ->> 'record')::integer = 3 then E'\nOK     objectif figé à 3 ; deux semaines d''affilée, record de trois (doublon et trou comptés juste)' else format(E'\nÉCHEC  but %s, suite %s, record %s', j ->> 'but', j ->> 'suite', j ->> 'record') end;
  set local role authenticated; perform public.renommer_equipe('Meute'); reset role;
  begin
    set local role authenticated; perform public.renommer_equipe('Un nom bien trop long'); reset role; r := r || E'\nÉCHEC  nom trop long accepté';
  exception when others then r := r || E'\nOK     nom de 10 lettres au plus'; end;
  reset role;

  -- 5. Droits : Léa, dans l'équipe ; une personne sans équipe
  insert into prive.invitations (code, invite_par, places) values ('SANSEQ', malaurie, 1);
  update public.profils set equipe = null where id = malaurie;
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values (etrangere, etrangere || '@betteru.invalid', 'authenticated', 'authenticated', '{"invitation":"SANSEQ"}');
  perform set_config('request.jwt.claims', json_build_object('sub', lea)::text, true);
  begin
    set local role authenticated; insert into public.encouragements (id, de, pour, texte, envoye_le) values (gen_random_uuid(), lea, curtis, 'Bravo', now()); reset role; r := r || E'\nOK     un mot à son équipe';
  exception when others then r := r || E'\nÉCHEC  mot refusé : ' || sqlerrm; end;
  reset role;
  begin
    set local role authenticated; insert into public.encouragements (id, de, pour, texte, envoye_le) values (gen_random_uuid(), lea, etrangere, 'Bravo', now()); reset role; r := r || E'\nÉCHEC  mot accepté hors de l''équipe';
  exception when others then r := r || E'\nOK     pas de mot hors de l''équipe'; end;
  reset role;
  begin
    set local role authenticated; insert into public.encouragements (id, de, pour, texte, envoye_le) values (gen_random_uuid(), malaurie, curtis, 'Faux', now()); reset role; r := r || E'\nÉCHEC  mot signé par quelqu''un d''autre';
  exception when others then r := r || E'\nOK     on ne signe pas à la place d''un autre'; end;
  reset role;
  set local role authenticated; select count(*) into n from public.statues where proprietaire <> lea; reset role;
  r := r || case when n = 0 then E'\nOK     statues des autres : jamais lues directement' else E'\nÉCHEC  statues lues' end;
  begin
    set local role authenticated; perform 1 from public.equipes; reset role; r := r || E'\nÉCHEC  table des équipes lisible';
  exception when others then r := r || E'\nOK     table des équipes fermée'; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', etrangere)::text, true);
  set local role authenticated; j := public.mon_equipe(); reset role;
  r := r || case when j is null then E'\nOK     sans équipe : rien' else E'\nÉCHEC  équipe vue de l''extérieur' end;
  perform set_config('request.jwt.claims', '{}', true);
  begin
    set local role anon; perform public.mon_equipe(); reset role; r := r || E'\nÉCHEC  lisible sans compte';
  exception when others then r := r || E'\nOK     rien sans compte'; end;
  reset role;

  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $preuve$;
