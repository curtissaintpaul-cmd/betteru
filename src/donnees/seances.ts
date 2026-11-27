// Séances disponibles. Pendant le prototype de mouvement (marche 1A), une seule séance d'exemple
// aux exercices neutres : on juge le mouvement, pas le contenu. Aucune donnée sportive inventée.
// Les vraies séances arrivent en 1B.

export type Exercice = { id: string; nom: string };

export type Seance = {
  id: string;
  titre: string;
  exemple: boolean; // affiché « Exemple » à l'écran
  exercices: readonly Exercice[];
};

export const SEANCES: readonly Seance[] = [
  {
    id: 'exemple',
    titre: 'Séance d’exemple',
    exemple: true,
    exercices: [
      { id: 'e1', nom: 'Exercice 1' },
      { id: 'e2', nom: 'Exercice 2' },
      { id: 'e3', nom: 'Exercice 3' },
    ],
  },
];

export function trouverSeance(id: string | undefined): Seance | undefined {
  return SEANCES.find((seance) => seance.id === id);
}
