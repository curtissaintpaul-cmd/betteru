-- Preuve des règles de la forme du jour et de la récupération, à lancer sur le vrai projet
-- (après la migration « forme_du_jour »).
--
-- Un seul bloc qui finit par une erreur volontaire : la base ANNULE tout ce qu'il a écrit (un
-- programme de test, ses séances, des formes de test). Rien ne reste. Le message d'erreur contient
-- le compte rendu.
do $preuve$
declare
  moi uuid;
  autre uuid;
  prudent uuid;
  p_p uuid := gen_random_uuid();
  forte integer;
  mobilite integer;
  n integer;
  compte_rendu text := '';
  echecs integer := 0;
  bloc text := '[{"titre":"Mobilité","format":"1 tour","finisher":false,"theme":null,"duree_min":20,"exercices":[{"id":"r1","numero":%s,"nom":"test","volume":"10","repos":null,"note":null,"source":"T11"}]}]';
  essai record;
begin
  select id into moi from public.profils order by prenom limit 1;
  select id into autre from public.profils where id <> moi limit 1;
  select p.id into prudent from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where c.prudence limit 1;
  select numero into forte from public.exercices where vigilance = 'forte' limit 1;
  select numero into mobilite from public.exercices where vigilance = 'faible' and famille = 'mobilite' limit 1;
  if moi is null or autre is null or prudent is null or forte is null or mobilite is null then
    raise exception 'Préalable : deux profils (un prudent) et la bibliothèque chargée';
  end if;

  -- ───── Récupération (en tant que Mac) ─────
  insert into public.programmes (id, proprietaire, du, au, prepare_le, resume)
    values (p_p, prudent, '2027-01-04', '2027-01-31', now(), 'test');

  insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
    values (p_p, 'recup-test', prudent, '2027-01-04', 'recuperation', 'Récupération', 20, 'facile', format(bloc, mobilite)::jsonb);
  compte_rendu := compte_rendu || E'\nOK     récupération de mobilité faible acceptée pour le profil prudent';

  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
      values (p_p, 'recup-forte', prudent, '2027-01-11', 'recuperation', 'Récupération', 20, 'facile', format(bloc, forte)::jsonb);
    compte_rendu := compte_rendu || E'\nÉCHEC  prudent : récupération avec un exercice fort acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     prudent : la barrière de prudence vaut aussi pour la récupération';
  end;

  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
      values (p_p, 'recup-soutenue', prudent, '2027-01-11', 'recuperation', 'Récupération', 20, 'soutenue', format(bloc, mobilite)::jsonb);
    compte_rendu := compte_rendu || E'\nÉCHEC  récupération « soutenue » acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     une récupération est forcément « facile »';
  end;

  begin
    insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, duree_min, difficulte, blocs)
      values (p_p, 'recup-vide', prudent, '2027-01-11', 'recuperation', 'Récupération', 20, 'facile', '[]');
    compte_rendu := compte_rendu || E'\nÉCHEC  récupération vide acceptée'; echecs := echecs + 1;
  exception when check_violation then
    compte_rendu := compte_rendu || E'\nOK     récupération vide refusée';
  end;

  -- ───── Forme du jour (en tant que « moi », connecté) ─────
  perform set_config('request.jwt.claims', json_build_object('sub', moi, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  insert into public.formes_du_jour (id, jour, energie, fatigue, recuperation, gene, zone, temps_min, notee_le)
    values (gen_random_uuid(), current_date, 'faible', 'forte', 'moyenne', true, 'genou', 30, now());
  compte_rendu := compte_rendu || E'\nOK     forme du jour complète acceptée';

  for essai in
    select * from (values
      ('zone sans gêne', 'moyenne', 'moyenne', 'moyenne', false, 'genou', 30),
      ('énergie inventée', 'top', 'moyenne', 'moyenne', false, null, 30),
      ('temps de 20 min', 'moyenne', 'moyenne', 'moyenne', false, null, 20),
      ('zone inconnue', 'moyenne', 'moyenne', 'moyenne', true, 'nez', 30)
    ) as t(nom, energie, fatigue, recuperation, gene, zone, temps)
  loop
    begin
      insert into public.formes_du_jour (id, jour, energie, fatigue, recuperation, gene, zone, temps_min, notee_le)
        values (gen_random_uuid(), current_date, essai.energie, essai.fatigue, essai.recuperation, essai.gene, essai.zone, essai.temps, now());
      compte_rendu := compte_rendu || E'\nÉCHEC  ' || essai.nom || ' : accepté'; echecs := echecs + 1;
    exception when check_violation then
      compte_rendu := compte_rendu || E'\nOK     ' || essai.nom || ' : refusé';
    end;
  end loop;

  begin
    insert into public.formes_du_jour (id, proprietaire, jour, energie, fatigue, recuperation, gene, zone, temps_min, notee_le)
      values (gen_random_uuid(), autre, current_date, 'moyenne', 'moyenne', 'moyenne', false, null, 30, now());
    compte_rendu := compte_rendu || E'\nÉCHEC  forme rangée chez l''autre acceptée'; echecs := echecs + 1;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     impossible de ranger une forme chez l''autre';
  end;

  begin
    update public.formes_du_jour set fatigue = 'faible' where proprietaire = moi;
    get diagnostics n = row_count;
    compte_rendu := compte_rendu || case when n = 0 then E'\nOK     une forme ne se modifie pas (rien de touché)'
                                         else E'\nÉCHEC  forme modifiée' end;
    if n <> 0 then echecs := echecs + 1; end if;
  exception when insufficient_privilege then
    compte_rendu := compte_rendu || E'\nOK     une forme ne se modifie pas (refusé)';
  end;

  -- L'autre profil ne voit pas ma forme.
  perform set_config('request.jwt.claims', json_build_object('sub', autre, 'role', 'authenticated')::text, true);
  select count(*) into n from public.formes_du_jour where proprietaire = moi;
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     l''autre profil ne voit pas ma forme du jour'
                                       else E'\nÉCHEC  l''autre profil voit ' || n || ' forme(s)' end;
  if n <> 0 then echecs := echecs + 1; end if;

  -- La vitrine Duo n'a aucune place pour la forme.
  select count(*) into n from information_schema.columns
   where table_schema = 'public' and table_name = 'duo'
     and column_name in ('energie', 'fatigue', 'recuperation', 'gene', 'zone', 'forme', 'temps_min');
  compte_rendu := compte_rendu || case when n = 0 then E'\nOK     la vitrine Duo n''a aucune place pour la forme'
                                       else E'\nÉCHEC  la vitrine Duo a une colonne de forme' end;
  if n <> 0 then echecs := echecs + 1; end if;

  raise exception 'Compte rendu (% échec(s), tout est annulé) :%', echecs, compte_rendu;
end;
$preuve$;
