-- Preuve : aucune fiche interdite ne va à un profil prudent (armoire, migration 20261211180000).
--   1. Les versions prudentes chargées : rien d'autre que des fiches « faible » ou « modérée », aucune
--      variante plus risquée que l'exercice, au plus 2 « modérée » par séance (requêtes indépendantes
--      de la barrière).
--   2. La barrière refuse une version prudente avec une fiche « forte » ; elle laisse passer la
--      version normale.
--   3. Personne ne lit l'armoire en direct ; la fonction donne à un profil prudent sa version prudente.
-- Tout est annulé à la fin (erreur volontaire).
do $$
declare
  r text := '';
  n integer;
  x1 integer;
  u uuid;
  j jsonb;
begin
  select count(*) into n from prive.programmes_de_base;
  r := r || format('programmes : %s | ', n);
  select count(*) into n from prive.seances_de_base where prudent;
  r := r || format('versions prudentes : %s | ', n);
  -- 0. Chaque séance donnée porte le nom d'une séance du modèle (sinon l'app n'y trouve aucun exercice).
  select count(*) into n from prive.seances_de_base d join prive.programmes_de_base p using (cle)
   where not (p.modele -> 'seances' ? d.seance);
  r := r || format('séances sans nom du modèle : %s %s | ', n, case when n = 0 then 'OK' else 'ÉCHEC' end);

  -- 1. Fiches interdites (exercice ou variante), variante « modérée » sur une « faible », plus de 2 « modérée ».
  select count(*) into n
    from prive.seances_de_base d, jsonb_array_elements(d.blocs) b, jsonb_array_elements(b -> 'exercices') ex,
         lateral (select ex union all select ex -> s from unnest(array['facile', 'dure']) s where jsonb_typeof(ex -> s) = 'object') y(x)
   where d.prudent
     and not exists (select 1 from public.exercices e where e.numero = (x ->> 'numero')::integer and e.vigilance in ('faible', 'moderee'));
  r := r || format('fiches interdites : %s %s | ', n, case when n = 0 then 'OK' else 'ÉCHEC' end);
  select count(*) into n
    from prive.seances_de_base d, jsonb_array_elements(d.blocs) b, jsonb_array_elements(b -> 'exercices') ex,
         lateral (select ex -> s from unnest(array['facile', 'dure']) s where jsonb_typeof(ex -> s) = 'object') y(x),
         public.exercices ev, public.exercices eb
   where d.prudent and ev.numero = (x ->> 'numero')::integer and eb.numero = (ex ->> 'numero')::integer
     and ev.vigilance = 'moderee' and eb.vigilance = 'faible';
  r := r || format('variantes plus risquées : %s %s | ', n, case when n = 0 then 'OK' else 'ÉCHEC' end);
  select count(*) into n from (
    select d.cle, d.seance, d.niveau, d.bloc
      from prive.seances_de_base d, jsonb_array_elements(d.blocs) b, jsonb_array_elements(b -> 'exercices') ex, public.exercices e
     where d.prudent and e.numero = (ex ->> 'numero')::integer and e.vigilance = 'moderee'
     group by 1, 2, 3, 4 having count(*) > 2
  ) t;
  r := r || format('séances à plus de 2 « modérée » : %s %s | ', n, case when n = 0 then 'OK' else 'ÉCHEC' end);

  -- 2. La barrière.
  select numero into x1 from public.exercices where vigilance = 'forte' order by numero limit 1;
  begin
    insert into prive.seances_de_base values ('force', 'ESSAI', 'debut', 1, true,
      jsonb_build_array(jsonb_build_object('titre', 't', 'exercices', jsonb_build_array(jsonb_build_object('numero', x1, 'nom', 'x')))));
    r := r || 'barrière prudente : ÉCHEC (acceptée) | ';
  exception when others then
    r := r || case when sqlerrm like 'BetterU%' then 'barrière prudente : refusée OK | ' else 'barrière : AUTRE ERREUR ' || sqlerrm || ' | ' end;
  end;
  begin
    insert into prive.seances_de_base values ('force', 'ESSAI', 'debut', 1, false,
      jsonb_build_array(jsonb_build_object('titre', 't', 'exercices', jsonb_build_array(jsonb_build_object('numero', x1, 'nom', 'x')))));
    r := r || 'version normale : acceptée OK | ';
  exception when others then r := r || 'version normale : ÉCHEC ' || sqlerrm || ' | ';
  end;

  -- 3. Accès.
  r := r || format('lecture directe interdite : %s | ',
    case when not has_table_privilege('authenticated', 'prive.seances_de_base', 'select')
          and not has_table_privilege('anon', 'prive.programmes_de_base', 'select') then 'OK' else 'ÉCHEC' end);
  select p.id into u from public.profils p join prive.comptes_autorises c on c.prenom = p.prenom where c.prudence limit 1;
  if u is null then
    r := r || 'fonction : pas de profil prudent pour l''essai | ';
  else
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    j := public.programme_de_base('force', 'confirme');
    select count(*) into n
      from jsonb_array_elements(j -> 'donnees') d, jsonb_array_elements(d -> 'blocs') b, jsonb_array_elements(b -> 'exercices') ex,
           lateral (select ex union all select ex -> s from unnest(array['facile', 'dure']) s where jsonb_typeof(ex -> s) = 'object') y(x)
     where not exists (select 1 from public.exercices e where e.numero = (x ->> 'numero')::integer and e.vigilance in ('faible', 'moderee'));
    r := r || format('fonction, profil prudent : prudent=%s, %s séances, %s fiche interdite, détail brut caché=%s %s | ',
      j ->> 'prudent', jsonb_array_length(j -> 'donnees'), n, not (j -> 'seances' -> 'A' ? 'blocs'),
      case when (j ->> 'prudent')::boolean and n = 0 and jsonb_array_length(j -> 'donnees') > 0 and not (j -> 'seances' -> 'A' ? 'blocs') then 'OK' else 'ÉCHEC' end);
  end if;

  raise exception 'ANNULÉ VOLONTAIREMENT — %', r;
end $$;
