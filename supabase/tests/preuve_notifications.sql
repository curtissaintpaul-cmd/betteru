-- Preuve des notifications du Duo, à lancer sur le vrai projet (après la migration
-- « notifications_duo »). Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce
-- qu'il a écrit, y compris les envois confiés à pg_net (ils ne partent qu'une fois l'écriture
-- confirmée). Aucune notification n'est envoyée, rien ne reste. Le message d'erreur contient le
-- compte rendu. Les adresses utilisées sont inventées (« preuve-… »).
do $preuve$
declare
  moi uuid;
  autre uuid;
  jeton_moi constant text := 'ExponentPushToken[preuve-moi]';
  jeton_autre constant text := 'ExponentPushToken[preuve-autre]';
  avant integer;
  n integer;
  corps text;
  compte_rendu text := '';
  echecs integer := 0;
  aujourdhui constant date := (now() at time zone 'Europe/Paris')::date;
begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  if moi is null or autre is null then raise exception 'Préalable : deux profils'; end if;

  -- ───── Sans connexion : impossible d'inscrire une adresse ─────
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  begin
    perform public.enregistrer_adresse_notification(jeton_moi);
    compte_rendu := compte_rendu || E'\nÉCHEC  adresse inscrite sans code'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     sans code : impossible d''inscrire une adresse';
  end;

  -- ───── Chacun inscrit l'adresse de son iPhone ─────
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  begin
    perform public.enregistrer_adresse_notification('pas une adresse');
    compte_rendu := compte_rendu || E'\nÉCHEC  adresse mal formée acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     adresse mal formée : refusée';
  end;
  perform public.enregistrer_adresse_notification(jeton_moi);
  perform public.enregistrer_adresse_notification(jeton_moi); -- deux fois : pas de doublon
  compte_rendu := compte_rendu || E'\nOK     inscrire son adresse (deux fois) : accepté';

  begin
    select count(*) into n from prive.adresses_notification;
    compte_rendu := compte_rendu || E'\nÉCHEC  les adresses sont lisibles depuis l''app'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     les adresses ne se lisent pas depuis l''app';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  perform public.enregistrer_adresse_notification(jeton_autre);

  -- ───── « moi » encourage l'autre : un envoi vers l'iPhone de l'autre seulement ─────
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  insert into public.encouragements (id, pour, texte, envoye_le) values (gen_random_uuid(), autre, 'Preuve : bien joué', now());

  perform set_config('role', 'postgres', true);
  select count(*), max(convert_from(body, 'UTF8')) into n, corps
    from net.http_request_queue where convert_from(body, 'UTF8') like '%preuve-%';
  if n = 1 and corps like '%' || jeton_autre || '%' and corps like '%Preuve : bien joué%' and corps not like '%' || jeton_moi || '%'
     and corps like '%"lien": "/duo"%' then
    compte_rendu := compte_rendu || E'\nOK     encouragement : une notification, vers l''autre seulement, avec le message';
  else
    compte_rendu := compte_rendu || E'\nÉCHEC  encouragement : ' || n || ' envoi(s) : ' || coalesce(corps, '(rien)'); echecs := echecs + 1;
  end if;

  -- ───── « moi » termine un open gym : l'autre est prévenu ─────
  perform set_config('role', 'authenticated', true);
  insert into public.duo (id, jour, faite, type, bien_passee, notee_le) values (gen_random_uuid(), aujourdhui, true, 'Open gym', true, now());
  perform set_config('role', 'postgres', true);
  select count(*) into n from net.http_request_queue
    where convert_from(body, 'UTF8') like '%Open gym fait. Un mot pour l’encourager ?%'
      and convert_from(body, 'UTF8') like '%' || jeton_autre || '%'
      and convert_from(body, 'UTF8') not like '%' || jeton_moi || '%';
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     séance faite : l''autre est prévenu' else E'\nÉCHEC  séance faite : ' || n || ' envoi(s)' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── Séance pas faite, ou notée après coup bien plus tard : rien ─────
  select count(*) into avant from net.http_request_queue;
  perform set_config('role', 'authenticated', true);
  insert into public.duo (id, jour, faite, notee_le) values (gen_random_uuid(), aujourdhui, false, now());
  insert into public.duo (id, jour, faite, type, bien_passee, notee_le) values (gen_random_uuid(), aujourdhui - 5, true, 'Open gym', true, now());
  perform set_config('role', 'postgres', true);
  select count(*) - avant into n from net.http_request_queue;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     séance pas faite ou vieille de 5 jours : aucune notification' else E'\nÉCHEC  ' || n || ' notification(s) de trop' end;
  if n <> 0 then echecs := echecs + 1; end if;

  -- ───── L'iPhone de « moi » passe sur le profil de l'autre : son adresse suit ─────
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  perform public.enregistrer_adresse_notification(jeton_moi);
  perform set_config('role', 'postgres', true);
  select count(*) into n from prive.adresses_notification where jeton = jeton_moi and profil = autre;
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     changement de profil : l''adresse suit le nouveau profil' else E'\nÉCHEC  adresse restée sur l''ancien profil' end;
  if n <> 1 then echecs := echecs + 1; end if;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
