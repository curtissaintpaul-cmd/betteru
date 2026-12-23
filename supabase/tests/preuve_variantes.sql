-- Preuve : la barrière de prudence contrôle aussi les variantes (#91, migration 20261211120000).
-- Rejoue 6 cas sur une séance d'un profil prudent, puis annule tout (erreur volontaire à la fin).
-- Résultat du 11/12 : 6/6 OK.
do $$
declare
  s record; f1 int; f2 int; m1 int; x1 int; r text := '';
  cas jsonb; attendu boolean; passe boolean; nom text; msg text;
begin
  select sp.* into s from public.seances_prevues sp
    join public.profils p on p.id = sp.proprietaire
    join prive.comptes_autorises c on c.prenom = p.prenom
   where c.prudence and jsonb_array_length(sp.blocs) > 0 limit 1;
  if s.id is null then raise exception 'pas de séance de profil prudent'; end if;
  select numero into f1 from public.exercices where vigilance = 'faible' order by numero limit 1;
  select numero into f2 from public.exercices where vigilance = 'faible' order by numero offset 1 limit 1;
  select numero into m1 from public.exercices where vigilance = 'moderee' order by numero limit 1;
  select numero into x1 from public.exercices where vigilance = 'forte' order by numero limit 1;
  for nom, cas, attendu in select * from (values
    ('faible + facile faible', jsonb_build_object('numero', f1, 'nom', 'a', 'facile', jsonb_build_object('numero', f2, 'nom', 'b')), true),
    ('faible + dure moderee', jsonb_build_object('numero', f1, 'nom', 'a', 'dure', jsonb_build_object('numero', m1, 'nom', 'm')), false),
    ('moderee + facile faible', jsonb_build_object('numero', m1, 'nom', 'm', 'facile', jsonb_build_object('numero', f1, 'nom', 'a')), true),
    ('faible + dure forte', jsonb_build_object('numero', f1, 'nom', 'a', 'dure', jsonb_build_object('numero', x1, 'nom', 'x')), false),
    ('faible + dure sans numero', jsonb_build_object('numero', f1, 'nom', 'a', 'dure', jsonb_build_object('numero', null, 'nom', '?')), false),
    ('faible + variantes null', jsonb_build_object('numero', f1, 'nom', 'a', 'facile', null, 'dure', null), true)
  ) v(n, c, a) loop
    msg := null;
    begin
      update public.seances_prevues set blocs = jsonb_set(s.blocs, '{0,exercices}', jsonb_build_array(cas))
       where programme = s.programme and id = s.id;
      passe := true;
    exception when others then passe := false; msg := sqlerrm;
    end;
    if not passe and msg not like 'BetterU%' then r := r || nom || ' : AUTRE ERREUR ' || msg || ' | '; continue; end if;
    r := r || format('%s : %s%s | ', nom, case when passe then 'accepté' else 'refusé' end, case when passe = attendu then ' OK' else ' ÉCHEC' end);
  end loop;
  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $$;
