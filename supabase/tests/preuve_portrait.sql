-- Preuve : le portrait de profil (migration 20261218101000_portrait.sql), sur le vrai projet.
--   1. Curtis choisit un portrait ; Malaurie le lit ; il revient au défaut avec null.
--   2. Un nom qui n'est pas un des 8 portraits est refusé.
--   3. Chacun ne change que le sien : celui de Malaurie ne bouge pas quand Curtis choisit.
--   4. Avant connexion : impossible de choisir, et la colonne ne se lit pas.
-- Tout est annulé à la fin (erreur volontaire).
do $preuve$
declare
  curtis uuid;
  malaurie uuid;
  avant text;
  t text;
  r text := '';
begin
  select id into curtis from public.profils where prenom = 'Curtis' and not proche;
  select id, portrait into malaurie, avant from public.profils where prenom = 'Malaurie' and not proche;

  -- 1. Curtis choisit, Malaurie le lit.
  perform set_config('request.jwt.claims', json_build_object('sub', curtis, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.choisir_portrait('trail-homme');
  perform set_config('request.jwt.claims', json_build_object('sub', malaurie, 'role', 'authenticated')::text, true);
  select portrait into t from public.profils where id = curtis;
  r := r || format(E'\n%s  Malaurie lit le portrait choisi par Curtis (%s)', case when t = 'trail-homme' then 'OK   ' else 'ÉCHEC' end, t);

  -- 3. Le sien seulement.
  select portrait into t from public.profils where id = malaurie;
  r := r || format(E'\n%s  le portrait de Malaurie n''a pas bougé', case when t is not distinct from avant then 'OK   ' else 'ÉCHEC' end);

  -- 2. Nom inconnu refusé.
  perform set_config('request.jwt.claims', json_build_object('sub', curtis, 'role', 'authenticated')::text, true);
  begin
    perform public.choisir_portrait('photo-de-moi');
    r := r || E'\nÉCHEC  nom inconnu accepté';
  exception when others then r := r || E'\nOK     nom inconnu refusé';
  end;
  perform public.choisir_portrait(null);
  select portrait into t from public.profils where id = curtis;
  r := r || format(E'\n%s  retour au portrait par défaut', case when t is null then 'OK   ' else 'ÉCHEC' end);

  -- 4. Avant connexion.
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  begin
    perform public.choisir_portrait('piste-homme');
    r := r || E'\nÉCHEC  choix possible sans être connecté';
  exception when others then r := r || E'\nOK     choix impossible sans être connecté';
  end;
  begin
    perform portrait from public.profils limit 1;
    r := r || E'\nÉCHEC  portrait lisible sans être connecté';
  exception when others then r := r || E'\nOK     portrait illisible sans être connecté';
  end;

  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $preuve$;
