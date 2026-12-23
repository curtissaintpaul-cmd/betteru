-- Preuve du code perso et du parcours ouvert à Malaurie (20261223120000_code_perso.sql). Rien n'est gardé :
-- le script finit toujours par une erreur, « TOUT EST BON » si chaque contrôle passe.

do $p$
declare c uuid; m uuid; t uuid := gen_random_uuid(); n int; b boolean; a text;
begin
  select id into c from public.profils where prenom='Curtis'; select id into m from public.profils where prenom='Malaurie';
  insert into prive.invitations (code, invite_par, places, expire_le) values ('PREUVE', c, 1, now() + interval '1 day');
  insert into auth.users(id,instance_id,aud,role,email,raw_user_meta_data,created_at,updated_at)
    values (t,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',t||'@betteru.invalid','{"invitation":"PREUVE"}',now(),now());
  -- le proche
  perform set_config('request.jwt.claims', json_build_object('sub',t,'role','authenticated')::text, true);
  set local role authenticated;
  begin perform public.code_choisi(); raise exception 'ECHEC 1'; exception when insufficient_privilege then null; end;
  if public.prenom_libre('malaurie ') or not public.prenom_libre('Inès') then raise exception 'ECHEC 2'; end if;
  perform public.terminer_accueil(' Inès ','f','muscu','force','{}',false);
  if not public.prenom_libre('ines') then raise exception 'ECHEC 3 le mien'; end if;
  begin perform public.terminer_accueil('Curtis','h','muscu','force','{}',false); raise exception 'ECHEC 4'; exception when unique_violation then null; end;
  set local role anon;
  if public.adresse_du_prenom('INES') is not null then raise exception 'ECHEC 5 sans code'; end if;
  set local role authenticated; perform public.code_choisi();
  set local role anon; a := public.adresse_du_prenom('ines');
  if a is distinct from t||'@betteru.invalid' then raise exception 'ECHEC 6 %', a; end if;
  if public.adresse_du_prenom('Curtis') is not null or public.adresse_du_prenom('') is not null then raise exception 'ECHEC 7'; end if;
  begin perform public.prenom_libre('x'); raise exception 'ECHEC 8'; exception when insufficient_privilege then null; end;
  select count(prenom) into n from public.profils where prenom = 'Inès'; if n<>0 then raise exception 'ECHEC 9 proche visible avant connexion'; end if;
  -- Malaurie refait le parcours
  perform set_config('request.jwt.claims', json_build_object('sub',m,'role','authenticated')::text, true);
  set local role authenticated;
  insert into public.programme_choisi(proprietaire,cle,variante,niveau,jours,debut) values (m,'hybride','toutes','regulier','{0,3}','2026-12-21');
  perform public.terminer_accueil('Autre','f','hybride','forme','{}',false);
  insert into public.cours_reserves(id,jour,heure,type,note_le) values (gen_random_uuid(),'2026-12-23','19:00','CrossFit',now());
  begin insert into public.programme_choisi(proprietaire,cle,variante,niveau,jours,debut) values (c,'force','toutes','regulier','{0,3}','2026-12-21'); raise exception 'ECHEC 10'; exception when insufficient_privilege then null; end;
  begin insert into public.cours_reserves(id,proprietaire,jour,heure,type,note_le) values (gen_random_uuid(),c,'2026-12-23','19:00','CrossFit',now()); raise exception 'ECHEC 11'; exception when insufficient_privilege then null; end;
  reset role;
  select prudent, prenom into b, a from public.profils where id=m; if not b or a<>'Malaurie' then raise exception 'ECHEC 12 % %', b, a; end if;
  select count(*) into n from public.profils where id=t and prenom='Inès' and not prudent; if n<>1 then raise exception 'ECHEC 13'; end if;
end $p$;
do $f$ begin raise exception 'TOUT EST BON (rien gardé)'; end $f$;
