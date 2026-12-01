-- Preuve de « On y va ensemble », à lancer sur le vrai projet (après la migration « ensemble »).
-- Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce qu'il a écrit (programmes
-- d'essai, gestes, adresses inventées « preuve-… », envois confiés à pg_net, qui ne partent qu'une
-- fois l'écriture confirmée). Aucune notification n'est envoyée, rien ne reste. Le message d'erreur
-- contient le compte rendu.
do $preuve$
declare
  moi uuid;
  autre uuid;
  jeton_moi constant text := 'ExponentPushToken[preuve-moi]';
  jeton_autre constant text := 'ExponentPushToken[preuve-autre]';
  aujourdhui constant date := (now() at time zone 'Europe/Paris')::date;
  lundi constant date := (now() at time zone 'Europe/Paris')::date - (extract(isodow from (now() at time zone 'Europe/Paris')::date)::integer - 1);
  bloc jsonb;
  n integer;
  compte_rendu text := '';
  echecs integer := 0;

begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  if moi is null or autre is null then raise exception 'Préalable : deux profils'; end if;
  bloc := jsonb_build_array(jsonb_build_object(
    'titre', 'Travail', 'format', '3 tours', 'finisher', false, 'theme', null, 'duree_min', 30,
    'exercices', jsonb_build_array(jsonb_build_object(
      'id', 'preuve-1', 'numero', (select e.numero from public.exercices e where e.vigilance = 'faible' order by e.numero limit 1),
      'nom', 'Preuve', 'volume', '3 × 10', 'repos', null, 'note', null, 'source', 'T01'))));

  -- ───── Un programme d'essai pour chacun : un open gym aujourd'hui (le plus récent programme) ─────
  insert into public.programmes (id, proprietaire, du, au, prepare_le, resume)
    values ('00000000-0000-4000-8000-000000000001', moi, lundi, lundi + 27, now() + interval '1 day', 'Preuve'),
           ('00000000-0000-4000-8000-000000000002', autre, lundi, lundi + 27, now() + interval '1 day', 'Preuve');
  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
    values ('00000000-0000-4000-8000-000000000001', 'og-preuve-moi', moi, aujourdhui, 'open-gym', 'Preuve', 30, 'moyenne', bloc),
           ('00000000-0000-4000-8000-000000000002', 'og-preuve-autre', autre, aujourdhui, 'open-gym', 'Preuve', 30, 'moyenne', bloc);

  -- ───── Séances communes : au lundi, commune-a/b-<lundi> ; ailleurs, refusées ─────
  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
    values ('00000000-0000-4000-8000-000000000001', 'commune-a-' || lundi, moi, lundi, 'commune', 'À plusieurs A', 30, 'moyenne', bloc),
           ('00000000-0000-4000-8000-000000000002', 'commune-a-' || lundi, autre, lundi, 'commune', 'À plusieurs A', 30, 'moyenne', bloc);
  compte_rendu := compte_rendu || E'\nOK     séance commune rangée au lundi : acceptée (pour les deux, barrière de prudence comprise)';
  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
      values ('00000000-0000-4000-8000-000000000001', 'commune-b-' || lundi, moi, lundi + 1, 'commune', 'Mal rangée', 30, 'moyenne', bloc);
    compte_rendu := compte_rendu || E'\nÉCHEC  séance commune hors du lundi acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     séance commune hors du lundi : refusée';
  end;

  -- ───── Adresses inventées ─────
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  perform public.enregistrer_adresse_notification(jeton_autre);
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  perform public.enregistrer_adresse_notification(jeton_moi);

  -- ───── Répondre sans proposition : refusé ─────
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  begin
    insert into public.ensemble (id, jour, geste, note_le) values (gen_random_uuid(), aujourdhui, 'decline', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  réponse sans proposition acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     répondre sans proposition : refusé';
  end;

  -- ───── Proposer : seulement pour aujourd'hui, seulement en remplaçant SON open gym du jour ─────
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  begin
    insert into public.ensemble (id, jour, geste, commune, remplace, note_le) values (gen_random_uuid(), aujourdhui, 'propose', 'a', 'og-preuve-autre', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  remplacer l''open gym d''un autre accepté'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     remplacer une séance qui n''est pas son open gym du jour : refusé';
  end;
  begin
    insert into public.ensemble (id, jour, geste, commune, remplace, note_le) values (gen_random_uuid(), aujourdhui + 1, 'propose', 'a', 'og-preuve-moi', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  proposition pour demain acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     proposer pour un autre jour : refusé (une proposition vaut jusqu''à minuit)';
  end;
  begin
    insert into public.ensemble (id, de, jour, geste, commune, remplace, note_le) values (gen_random_uuid(), autre, aujourdhui, 'propose', 'a', 'og-preuve-autre', now());
    compte_rendu := compte_rendu || E'\nÉCHEC  geste au nom de l''autre accepté'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     faire un geste au nom de l''autre : refusé';
  end;

  insert into public.ensemble (id, jour, geste, commune, remplace, note_le) values (gen_random_uuid(), aujourdhui, 'propose', 'a', 'og-preuve-moi', now());
  perform set_config('role', 'postgres', true);
  select count(*) into n from net.http_request_queue
    where convert_from(body, 'UTF8') like '%Open gym ensemble aujourd’hui ?%'
      and convert_from(body, 'UTF8') like '%' || jeton_autre || '%'
      and convert_from(body, 'UTF8') not like '%' || jeton_moi || '%'
      and convert_from(body, 'UTF8') like '%"lien": "/aujourdhui"%';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     proposer : l''autre (open gym aujourd''hui) est prévenu, toucher → Aujourd''hui' else E'\nÉCHEC  proposer : ' || n || ' envoi(s)' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── L'autre lit la proposition et rejoint ; « moi » est prévenu ─────
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  select count(*) into n from public.ensemble where de = moi and jour = aujourdhui;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     le groupe lit la proposition' else E'\nÉCHEC  proposition illisible pour l''autre (' || n || ')' end;
  if n <> 1 then echecs := echecs + 1; end if;
  insert into public.ensemble (id, jour, geste, remplace, note_le) values (gen_random_uuid(), aujourdhui, 'rejoint', 'og-preuve-autre', now());
  perform set_config('role', 'postgres', true);
  select count(*) into n from net.http_request_queue
    where convert_from(body, 'UTF8') like '%Vient à l’open gym avec toi%' and convert_from(body, 'UTF8') like '%' || jeton_moi || '%';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     rejoindre : celui qui a proposé est prévenu' else E'\nÉCHEC  rejoindre : ' || n || ' envoi(s)' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── « Finalement chacun la sienne » : l'autre, qui y va encore, est prévenu ─────
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  insert into public.ensemble (id, jour, geste, note_le) values (gen_random_uuid(), aujourdhui, 'retire', now());
  perform set_config('role', 'postgres', true);
  select count(*) into n from net.http_request_queue
    where convert_from(body, 'UTF8') like '%Finalement, chacun la sienne%' and convert_from(body, 'UTF8') like '%' || jeton_autre || '%';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     se retirer : l''autre est prévenu' else E'\nÉCHEC  se retirer : ' || n || ' envoi(s)' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── Sans connexion : rien ne se lit ─────
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    select count(*) into n from public.ensemble;
    compte_rendu := compte_rendu || E'\nÉCHEC  gestes lisibles sans code'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     sans code : gestes illisibles';
  end;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
