-- Preuve : la version bureau d'un open gym (migration 20261218130000).
-- Rejoue 6 cas sur des séances existantes, puis annule tout (erreur volontaire à la fin).
-- Attendu : 6 fois OK. Résultat du 18/12 : 6/6 OK.
do $$
declare
  prudente record; libre record; autre record; f1 int; x1 int; r text := '';
  cas jsonb; prog uuid; sid text; attendu boolean; passe boolean; nom text; msg text;
begin
  select sp.* into prudente from public.seances_prevues sp join public.profils p on p.id = sp.proprietaire
   where p.prudent and sp.nature = 'open-gym' limit 1;
  select sp.* into libre from public.seances_prevues sp join public.profils p on p.id = sp.proprietaire
   where not p.prudent and sp.nature = 'open-gym' limit 1;
  select sp.* into autre from public.seances_prevues sp where sp.nature <> 'open-gym' limit 1;
  if prudente.id is null or libre.id is null or autre.id is null then raise exception 'séances de départ introuvables'; end if;
  select numero into f1 from public.exercices where vigilance = 'faible' order by numero limit 1;
  select numero into x1 from public.exercices where vigilance = 'forte' order by numero limit 1;

  for nom, prog, sid, cas, attendu in select * from (values
    ('prudent, bureau faible 45 min', prudente.programme, prudente.id, jsonb_build_object('duree_min', 45, 'blocs', jsonb_build_array(jsonb_build_object('titre', 'B', 'finisher', false, 'exercices', jsonb_build_array(jsonb_build_object('numero', f1, 'nom', 'f'))))), true),
    ('prudent, bureau forte', prudente.programme, prudente.id, jsonb_build_object('duree_min', 45, 'blocs', jsonb_build_array(jsonb_build_object('titre', 'B', 'finisher', false, 'exercices', jsonb_build_array(jsonb_build_object('numero', x1, 'nom', 'x'))))), false),
    ('prudent, variante forte au bureau', prudente.programme, prudente.id, jsonb_build_object('duree_min', 45, 'blocs', jsonb_build_array(jsonb_build_object('titre', 'B', 'finisher', false, 'exercices', jsonb_build_array(jsonb_build_object('numero', f1, 'nom', 'f', 'dure', jsonb_build_object('numero', x1, 'nom', 'x')))))), false),
    ('non prudent, bureau forte', libre.programme, libre.id, jsonb_build_object('duree_min', 45, 'blocs', jsonb_build_array(jsonb_build_object('titre', 'B', 'finisher', false, 'exercices', jsonb_build_array(jsonb_build_object('numero', x1, 'nom', 'x'))))), true),
    ('bureau de 75 min', libre.programme, libre.id, jsonb_build_object('duree_min', 75, 'blocs', jsonb_build_array(jsonb_build_object('titre', 'B', 'finisher', false, 'exercices', jsonb_build_array(jsonb_build_object('numero', f1, 'nom', 'f'))))), false),
    ('bureau hors open gym', autre.programme, autre.id, jsonb_build_object('duree_min', 45, 'blocs', jsonb_build_array(jsonb_build_object('titre', 'B', 'finisher', false, 'exercices', jsonb_build_array(jsonb_build_object('numero', f1, 'nom', 'f'))))), false)
  ) v(n, p, i, c, a) loop
    msg := null;
    begin
      update public.seances_prevues set bureau = cas where programme = prog and id = sid;
      passe := true;
    exception when others then passe := false; msg := sqlerrm;
    end;
    r := r || format('%s : %s%s | ', nom, case when passe then 'accepté' else 'refusé (' || left(msg, 60) || ')' end, case when passe = attendu then ' OK' else ' ÉCHEC' end);
  end loop;
  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $$;
