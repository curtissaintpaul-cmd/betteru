// Charges notées pendant la séance (PRD, sections 7 et 11). Fonctions pures, testées.
//
// Pour chaque exercice du travail principal (et du finisher), on peut noter :
//   - le poids, en kg (vide = au poids du corps) ;
//   - « toutes les reps ? » oui ou non ;
//   - si non : à quelle série on a dû baisser, et à combien de kg (facultatif).
// Tout est facultatif et privé (jamais dans la vitrine Duo). Rien n'est proposé tant que rien n'a
// été noté : « la dernière fois » ne montre que ce qui a vraiment été fait.
import type { Exercice } from './bibliotheque';
import type { Bloc, ExercicePrevu } from './programme';

export type Charge = {
  exercice_id: string;
  numero: number | null;
  nom: string;
  poids_kg: number | null; // null = poids du corps
  tout_fait: boolean;
  baisse_serie: number | null; // seulement si pas tout fait
  baisse_kg: number | null; // seulement si pas tout fait, facultatif
};

export const POIDS_MAX = 300;
const TITRES_SANS_CHARGE = /échauffement|retour au calme|étirement|mobilité/i;

// À noter : un exercice de travail ou du finisher, hors mobilité et cardio (pas de kg qui ait du sens).
export function aNoter(
  exercice: Pick<ExercicePrevu, 'numero'>,
  bloc: Pick<Bloc, 'titre' | 'finisher'>,
  famille: Exercice['famille'] | undefined,
): boolean {
  if (!bloc.finisher && TITRES_SANS_CHARGE.test(bloc.titre)) return false;
  if (exercice.numero === null) return true;
  return famille !== 'mobilite' && famille !== 'cardio';
}

// Nombre de séries (ou de tours) : « 3 × 10 » → 3 ; sinon le format du bloc (« 3 tours ») ;
// sinon inconnu (null) et l'écran propose 1 à 5.
export function nombreSeries(exercice: Pick<ExercicePrevu, 'volume'>, bloc: Pick<Bloc, 'format'>): number | null {
  const parVolume = exercice.volume?.match(/^\s*(\d+)\s*×/);
  if (parVolume) return Number(parVolume[1]);
  const parFormat = bloc.format?.match(/(\d+)(?:\s*à\s*(\d+))?\s*(tours|séries)/);
  if (parFormat) return Number(parFormat[2] ?? parFormat[1]);
  return null;
}

// « 12,5 » ou « 12.5 » → 12.5 ; vide → null (poids du corps) ; illisible → undefined.
export function lirePoids(saisie: string): number | null | undefined {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(texte)) return undefined;
  const n = Number(texte);
  return n > 0 && n <= POIDS_MAX ? Math.round(n * 100) / 100 : undefined;
}

export function chargeValide(c: Charge, series: number | null): boolean {
  const poidsOk = (p: number | null) => p === null || (Number.isFinite(p) && p > 0 && p <= POIDS_MAX);
  if (!poidsOk(c.poids_kg) || !c.exercice_id) return false;
  if (c.tout_fait) return c.baisse_serie === null && c.baisse_kg === null;
  const max = series ?? 5;
  if (c.baisse_serie === null || !Number.isInteger(c.baisse_serie) || c.baisse_serie < 1 || c.baisse_serie > max) return false;
  if (!poidsOk(c.baisse_kg)) return false;
  // « Baisser » : le nouveau poids est plus léger que le premier.
  return c.baisse_kg === null || c.poids_kg === null || c.baisse_kg < c.poids_kg;
}

function kg(n: number): string {
  return `${String(n).replace('.', ',')} kg`;
}

// « 20 kg · tout fait », « Poids du corps · tout fait », « 20 kg · baissé à 16 kg à la série 3 ».
export function resumeCharge(c: Charge): string {
  const poids = c.poids_kg === null ? 'Poids du corps' : kg(c.poids_kg);
  if (c.tout_fait) return `${poids} · tout fait`;
  if (c.baisse_kg !== null) return `${poids} · baissé à ${kg(c.baisse_kg)} à la série ${c.baisse_serie}`;
  return `${poids} · pas tout fait, à partir de la série ${c.baisse_serie}`;
}

// La dernière note du même exercice (même fiche), parmi les séances faites. Rien d'inventé.
export function derniereCharge(
  historique: readonly { faite: boolean; noteeLe: string; charges?: readonly Charge[] }[],
  numero: number | null,
): Charge | undefined {
  if (numero === null) return undefined;
  let trouvee: { charge: Charge; le: string } | undefined;
  for (const v of historique) {
    if (!v.faite) continue;
    for (const c of v.charges ?? []) {
      if (c.numero === numero && (!trouvee || v.noteeLe > trouvee.le)) trouvee = { charge: c, le: v.noteeLe };
    }
  }
  return trouvee?.charge;
}

// Durée de la séance, de « Ouvrir ma séance » à « Terminer ». Au-delà de 4 h, l'app est sans doute
// restée ouverte : on ne prétend rien (null).
export function dureeMesuree(debut: string | null, fin: Date): number | null {
  if (!debut) return null;
  const minutes = Math.round((fin.getTime() - new Date(debut).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) return null;
  return minutes;
}
