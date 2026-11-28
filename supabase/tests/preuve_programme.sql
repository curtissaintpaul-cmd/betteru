-- Preuve des règles du programme, à lancer sur le vrai projet (après la migration « programme »).
--
-- Même principe que preuve_rls.sql : un seul bloc qui finit par une erreur volontaire, la base
-- ANNULE donc tout ce qu'il a écrit (deux programmes de test et leurs séances). Rien ne reste.
-- Le message d'erreur contient le compte rendu : une ligne « OK » ou « ÉCHEC » par vérification.
do $preuve$
declare
  non_prudent uuid;
  prudent uuid;
  p_np uuid := gen_random_uuid();
  p_p uuid := gen_random_uuid();
  forte integer;
  faible integer;
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
  bloc_avec text := '[{"titre":"t","format":null,"finisher":%s,"theme":%s,"exercices":[{"id":"e1","numero":%s,"nom":"test","volume":"3 × 10","repos":null,"note":null,"source":"T01"}]}]';
begin
  select p.id into non_prudent from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where not c.prudence limit 1;
  select p.id into prudent from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where c.prudence limit 1;
  select numero into forte from public.exercices where vigilance = 'forte' limit 1;
  select numero into faible from public.exercices where vigilance = 'faible' limit 1;
  if non_prudent is null or prudent is null or forte is null or faible is null then
    raise exception 'Préalable : deux profils (un prudent) et la bibliothèque chargée';
  end if;

  insert into public.programmes (id, proprietaire, du, au, prepare_le, resume) values
    (p_np, non_prudent, '2026-11-30', '2026-12-27', now(), 'test'),
    (p_p, prudent, '2026-11-30', '2026-12-27', now(), 'test');

  -- ───── Barrière de prudence à l'enregistrement (en tant que Mac) ─────
  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
      values (p_p, 'test-forte', prudent, '2026-11-30', 'open-gym', 't', 45, format(bloc_avec, 'false', 'null', forte)::jsonb);
    compte_rendu := compte_rendu || E'\nÉCHEC  prudent : séance avec un exercice fort acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     prudent : exercice de vigilance forte refusé par la base';
  end;

  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
      values (p_p, 'test-hors', prudent, '2026-11-30', 'open-gym', 't', 45, format(bloc_avec, 'false', 'null', 'null')::jsonb);
    compte_rendu := compte_rendu || E'\nÉCHEC  prudent : exercice hors bibliothèque accepté'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     prudent : exercice hors bibliothèque refusé';
  end;

  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
      values (p_p, 'test-finisher', prudent, '2026-11-30', 'open-gym', 't', 45, format(bloc_avec, 'true', '"dos"', faible)::jsonb);
    compte_rendu := compte_rendu || E'\nÉCHEC  prudent : finisher accepté'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     prudent : finisher refusé';
  end;

  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
    values (p_p, 'test-faible', prudent, '2026-11-30', 'open-gym', 't', 45, format(bloc_avec, 'false', 'null', faible)::jsonb);
  compte_rendu := compte_rendu || E'\nOK     prudent : exercice de vigilance faible accepté';

  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
    values (p_np, 'test-forte', non_prudent, '2026-11-30', 'open-gym', 't', 45, format(bloc_avec, 'true', '"abdos"', forte)::jsonb);
  compte_rendu := compte_rendu || E'\nOK     non prudent : exercice fort et finisher acceptés';

  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, blocs)
      values (p_np, 'test-croise', prudent, '2026-11-30', 'cours', 't', 60, '[]');
    compte_rendu := compte_rendu || E'\nÉCHEC  séance rangée dans le programme de l''autre'; echecs := echecs + 1;
  exception when foreign_key_violation then
    compte_rendu := compte_rendu || E'\nOK     une séance ne peut pas aller dans le programme de l''autre';
  end;

  -- ───── Lecture depuis l'app : chacun le sien ─────
  perform set_config('request.jwt.claims', json_build_object('sub', prudent, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.programmes where id in (p_np, p_p);
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     prudent : ne lit que son programme'
                                       else E'\nÉCHEC  prudent : lit ' || n || ' programmes de test' end;
  if n <> 1 then echecs := echecs + 1; end if;
  select count(*) into n from public.seances_prevues where programme = p_np;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     prudent : ne lit pas les séances de l''autre'
                                       else E'\nÉCHEC  prudent : lit ' || n || ' séances de l''autre' end;
  if n <> 0 then echecs := echecs + 1; end if;

  begin
    insert into public.programmes (id, proprietaire, du, au, prepare_le, resume) values (gen_random_uuid(), prudent, '2026-11-30', '2026-12-27', now(), 'intrus');
    compte_rendu := compte_rendu || E'\nÉCHEC  l''app a pu écrire un programme'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     l''app ne peut pas écrire de programme';
  end;

  begin
    update public.seances_prevues set titre = 'piraté' where programme = p_p;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     modification sans effet'
                                         else E'\nÉCHEC  l''app a modifié une séance prévue' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     l''app ne peut pas modifier une séance prévue';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', non_prudent, 'role', 'authenticated')::text, true);
  select count(*) into n from public.seances_prevues where programme in (p_np, p_p);
  compte_rendu := compte_rendu || case when n = 1 then E'\nOK     non prudent : ne lit que ses séances'
                                       else E'\nÉCHEC  non prudent : lit ' || n || ' séances de test' end;
  if n <> 1 then echecs := echecs + 1; end if;

  -- ───── Visiteur sans compte ─────
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from public.programmes;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     visiteur : rien'
                                         else E'\nÉCHEC  visiteur : voit ' || n || ' programmes' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     visiteur : lecture refusée';
  end;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
