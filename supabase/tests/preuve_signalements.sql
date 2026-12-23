-- Preuve de « Signaler » (20261223150000_signalements.sql). Rien n'est gardé : le script finit toujours par une
-- erreur, « TOUT EST BON » si chaque contrôle passe.
do $p$
declare c uuid; m uuid; un uuid := gen_random_uuid(); n int;
begin
  select id into c from public.profils where prenom='Curtis'; select id into m from public.profils where prenom='Malaurie';
  perform set_config('request.jwt.claims', json_build_object('sub',m,'role','authenticated')::text, true);
  set local role authenticated;
  insert into public.signalements (id, genre, texte, contexte) values (un, 'bug', 'Le bouton ne répond pas', '{"ios":"27.0"}');
  begin insert into public.signalements (id, genre, texte) values (un, 'bug', 'Envoyé deux fois'); raise exception 'ECHEC 1 doublon'; exception when unique_violation then null; end;
  begin insert into public.signalements (id, genre, texte) values (gen_random_uuid(), 'autre', 'Genre inconnu'); raise exception 'ECHEC 2'; exception when check_violation then null; end;
  begin insert into public.signalements (id, genre, texte) values (gen_random_uuid(), 'bug', '  a  '); raise exception 'ECHEC 3 vide'; exception when check_violation then null; end;
  begin insert into public.signalements (id, genre, texte, proprietaire) values (gen_random_uuid(), 'bug', 'Au nom de Curtis', c); raise exception 'ECHEC 4'; exception when insufficient_privilege then null; end;
  begin insert into public.signalements (id, genre, texte, statut) values (gen_random_uuid(), 'bug', 'Déjà réglé', 'regle'); raise exception 'ECHEC 5'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.signalements; raise exception 'ECHEC 6 lisible'; exception when insufficient_privilege then null; end;
  begin update public.signalements set texte='x'; raise exception 'ECHEC 7'; exception when insufficient_privilege then null; end;
  begin delete from public.signalements; raise exception 'ECHEC 8'; exception when insufficient_privilege then null; end;
  for i in 2..20 loop insert into public.signalements (id, genre, texte) values (gen_random_uuid(), 'idee', 'Idée ' || i); end loop;
  begin insert into public.signalements (id, genre, texte) values (gen_random_uuid(), 'idee', 'La 21e'); raise exception 'ECHEC 9 sans limite'; exception when raise_exception then if sqlerrm like 'ECHEC%' then raise; end if; end;
  set local role anon;
  begin insert into public.signalements (id, genre, texte) values (gen_random_uuid(), 'bug', 'Sans compte'); raise exception 'ECHEC 10'; exception when insufficient_privilege then null; end;
  reset role;
  select count(*) into n from public.signalements where proprietaire = m and statut = 'nouveau'; if n <> 20 then raise exception 'ECHEC 11 %', n; end if;
end $p$;
do $f$ begin raise exception 'TOUT EST BON (rien gardé)'; end $f$;
