-- BetterU · marche 1B : la séance du jour expliquée (PRD, section 7 « Avant »).
--
-- Le coach écrit la difficulté de chaque open gym à la préparation : facile, moyenne ou soutenue.
-- Un cours ou une course n'en a pas (leur contenu n'est pas préparé ici). La colonne reste vide
-- tant qu'elle n'est pas remplie ; le contrôle du Mac l'exige pour tout nouveau programme.
-- Les muscles et « à quoi sert » viennent des fiches de la bibliothèque : rien à ajouter ici.

alter table public.seances_prevues
  add column difficulte text check (difficulte in ('facile', 'moyenne', 'soutenue')),
  add constraint difficulte_open_gym_seulement check (difficulte is null or nature = 'open-gym');
