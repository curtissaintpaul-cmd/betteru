// Les séances que l'app peut ouvrir : celles du programme de 4 semaines (préparation hebdomadaire)
// et, tant qu'aucun programme n'est arrivé, une séance d'exemple : la séance T01 reçue par Curtis
// (« mini circuit genoux »), telle qu'elle est écrite, rien d'ajouté. Chaque exercice renvoie à sa
// fiche de la bibliothèque (numéro), dont le contenu vit dans le casier commun, pas ici.
import { TYPE_A_PLUSIEURS } from '../regles/ensemble';
import type { Programme, SeancePrevue } from '../regles/programme';

export type Seance = SeancePrevue & { exemple: boolean };

export const SEANCE_EXEMPLE: Seance = {
  id: 't01',
  jour: '',
  nature: 'open-gym',
  titre: 'Mini circuit genoux',
  objectif: null,
  duree_min: null,
  cle: false,
  exemple: true,
  blocs: [
    {
      titre: 'Circuit',
      format: null,
      finisher: false,
      theme: null,
      exercices: [
        { id: 't01-1', nom: 'Demi-fente avec montée sur la pointe', numero: 1, volume: '3 × 10', repos: null, note: null, source: 'T01' },
        { id: 't01-2', nom: 'Step-down, talon au sol', numero: 2, volume: '3 × 10', repos: null, note: null, source: 'T01' },
        { id: 't01-3', nom: 'Sissy squat', numero: 3, volume: '3 × 10', repos: null, note: null, source: 'T01' },
      ],
    },
  ],
};

export function trouverSeance(id: string | undefined, programme: Programme | null): Seance | undefined {
  const prevue = programme?.seances.find((s) => s.id === id && s.nature === 'open-gym');
  if (prevue) return { ...prevue, exemple: false };
  return id === SEANCE_EXEMPLE.id ? SEANCE_EXEMPLE : undefined;
}

// Ce que la vitrine Duo montre à l'autre : le type, connu ; la durée réelle n'est pas encore notée,
// donc rien plutôt qu'une durée prévue présentée comme faite. Une séance faite à plusieurs est
// reconnue par le compteur « faits ensemble » grâce à son type.
export function pourLaVitrine(seance: Seance): { type?: string; dureeMin?: number } {
  if (seance.exemple) return { type: undefined, dureeMin: undefined };
  return { type: seance.aPlusieurs ? TYPE_A_PLUSIEURS : 'Open gym', dureeMin: undefined };
}
