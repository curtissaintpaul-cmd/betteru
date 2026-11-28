// Séances disponibles. En attendant la préparation hebdomadaire (étape suivante de la marche 1B),
// une seule séance d'exemple : la séance T01 reçue par Curtis (« mini circuit genoux »), telle
// qu'elle est écrite, rien d'ajouté. Chaque exercice renvoie à sa fiche de la bibliothèque
// (numéro), dont le contenu vit dans le casier commun, pas ici.

export type Exercice = {
  id: string;
  nom: string;
  numero?: number; // numéro de la fiche dans la bibliothèque, s'il y en a une
  volume?: string; // séries × répétitions, seulement s'il est connu
};

export type Seance = {
  id: string;
  titre: string;
  exemple: boolean; // affiché « Exemple » à l'écran
  exercices: readonly Exercice[];
  // Partagés avec l'autre profil (vitrine Duo) une fois la séance validée. Absents tant qu'ils ne
  // sont pas connus : la vitrine reste vide plutôt que d'inventer.
  type?: string;
  dureeMin?: number;
};

export const SEANCES: readonly Seance[] = [
  {
    id: 't01',
    titre: 'Mini circuit genoux',
    exemple: true,
    exercices: [
      { id: 't01-1', nom: 'Demi-fente avec montée sur la pointe', numero: 1, volume: '3 × 10' },
      { id: 't01-2', nom: 'Step-down, talon au sol', numero: 2, volume: '3 × 10' },
      { id: 't01-3', nom: 'Sissy squat', numero: 3, volume: '3 × 10' },
    ],
  },
];

export function trouverSeance(id: string | undefined): Seance | undefined {
  return SEANCES.find((seance) => seance.id === id);
}
