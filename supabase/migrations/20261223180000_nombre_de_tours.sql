-- Programmes de base : chaque bloc donne aussi son format (« 3 séries », « 1 fois »…), déjà écrit dans le modèle.
-- Sans lui, le téléphone d'un proche proposait des tours sans fin. Les exercices ne changent pas.
update prive.seances_de_base d
   set blocs = (
     select jsonb_agg(b.v || jsonb_build_object('format', m.modele -> 'seances' -> d.seance -> 'blocs' -> (b.i - 1)::integer ->> 'format') order by b.i)
       from jsonb_array_elements(d.blocs) with ordinality b(v, i)
   )
  from prive.programmes_de_base m
 where m.cle = d.cle and jsonb_array_length(d.blocs) > 0;
