// Charges notées pendant la séance (PRD, sections 7 et 11). Fonctions pures, testées.
//
// On note tour par tour (ou série par série), juste après l'avoir fait (Curtis, 28/11 : en
// circuit, on fait les 3 tours d'affilée, une seule note à la fin ne disait pas où on avait baissé).
// Pour chaque tour : le poids en kg (vide = poids du corps) et « toutes les reps ? » oui ou non.
// L'exercice se coche tout seul quand le dernier tour prévu est noté.
// Tout est facultatif et privé (jamais dans la vitrine Duo). Rien n'est proposé tant que rien n'a
// été noté : « la dernière fois » ne montre que ce qui a vraiment été fait.
import type { Exercice } from './bibliotheque';
import type { Bloc, ExercicePrevu, NiveauVariante } from './programme';

// « J'en ai fait plus / moins » (#90) et « secondes tenues ? » (#89), tour par tour (Curtis, 11/12).
// tout_fait reste écrit (false = moins) : la préparation et le casier le lisent depuis le 28/11.
export type Ecart = 'moins' | 'plus';

export type Serie = {
  poids_kg: number | null; // null = poids du corps
  tout_fait: boolean;
  ecart?: Ecart; // absent : comme prévu
  reps?: number; // facultatif : les reps vraiment faites
  secondes?: number; // facultatif, exercice en temps : les secondes vraiment tenues
};

export type Charge = {
  exercice_id: string;
  numero: number | null;
  nom: string;
  series: readonly Serie[]; // dans l'ordre : tour 1, tour 2…
  variante?: NiveauVariante; // faite en variante (#91) : numero et nom sont alors ceux de la variante
};

export const POIDS_MAX = 300;
export const SERIES_MAX = 20;
export const REEL_MAX = 999; // reps ou secondes
const TITRES_SANS_CHARGE = /échauffement|retour au calme|étirement|mobilité/i;

// À noter : un exercice de travail ou du finisher, hors mobilité et cardio (pas de kg qui ait du sens).
// Bloc de travail : tout sauf l'échauffement, le retour au calme et les étirements (le finisher compte).
export function estBlocDeTravail(bloc: Pick<Bloc, 'titre' | 'finisher'>): boolean {
  return bloc.finisher || !TITRES_SANS_CHARGE.test(bloc.titre);
}

export function aNoter(
  exercice: Pick<ExercicePrevu, 'numero'>,
  bloc: Pick<Bloc, 'titre' | 'finisher'>,
  famille: Exercice['famille'] | undefined,
): boolean {
  if (!estBlocDeTravail(bloc)) return false;
  if (exercice.numero === null) return true;
  return famille !== 'mobilite' && famille !== 'cardio';
}

// Tours (ou séries) prévus : « 3 × 10 » → 3 séries ; sinon le format du bloc (« 3 tours »,
// « 3 à 4 tours ») ; sinon inconnu (null, par exemple un AMRAP : autant de tours que possible).
export type Prevu = { min: number; max: number; unite: 'tour' | 'série' } | null;

export function seriesPrevues(exercice: Pick<ExercicePrevu, 'volume'>, bloc: Pick<Bloc, 'format'>): Prevu {
  const parVolume = exercice.volume?.match(/^\s*(\d+)\s*×/);
  if (parVolume) return { min: Number(parVolume[1]), max: Number(parVolume[1]), unite: 'série' };
  // « 1 tour » au singulier aussi : c'est ce que donne une version allégée de « 2 tours ».
  const parFormat = bloc.format?.match(/(\d+)(?:\s*à\s*(\d+))?\s*(tours?|séries?)\b/);
  if (parFormat) {
    const min = Number(parFormat[1]);
    return { min, max: Number(parFormat[2] ?? min), unite: parFormat[3].startsWith('tour') ? 'tour' : 'série' };
  }
  return null;
}

// Personne n'a écrit combien de tours : un AMRAP ou un EMOM, ou un bloc de travail sans format (programmes de base).
// L'échauffement et le retour au calme sans format se font une fois.
export function sansFin(bloc: Pick<Bloc, 'titre' | 'finisher' | 'format'>): boolean {
  return bloc.format ? /\b(AMRAP|EMOM)\b/i.test(bloc.format) : estBlocDeTravail(bloc);
}

// Un exercice en temps (« 45 s », « 30 s par côté », « 3 × 30 s », « 1 min ») : on demande les
// secondes tenues plutôt que les reps.
export function enTemps(volume: string | null): boolean {
  return /\d\s*(s|sec|secondes?|min|minutes?)\b/i.test(volume ?? '');
}

// Le nom d'un tour, au singulier : « Tour 2 », « Série 3 ».
export function nomSerie(prevu: Prevu, rang: number): string {
  return `${prevu?.unite === 'série' ? 'Série' : 'Tour'} ${rang}`;
}

// Combien de tours on peut encore noter : jusqu'au maximum prévu (ou 20 si inconnu).
export function maxSeries(prevu: Prevu): number {
  return prevu ? prevu.max : SERIES_MAX;
}

// L'exercice est fait quand le minimum prévu est noté (un AMRAP : dès le premier tour).
export function seriesCompletes(nombre: number, prevu: Prevu): boolean {
  return nombre >= (prevu ? prevu.min : 1);
}

// « 12,5 » ou « 12.5 » → 12.5 ; vide → null (poids du corps) ; illisible → undefined.
export function lirePoids(saisie: string): number | null | undefined {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(texte)) return undefined;
  const n = Number(texte);
  return n > 0 && n <= POIDS_MAX ? Math.round(n * 100) / 100 : undefined;
}

// « 12 » → 12 ; vide → undefined (pas dit) ; illisible → null.
export function lireReel(saisie: string): number | undefined | null {
  const texte = saisie.trim();
  if (texte === '') return undefined;
  const n = Number(texte);
  return /^\d{1,3}$/.test(texte) && n >= 1 && n <= REEL_MAX ? n : null;
}

const reelOk = (n: unknown) => n === undefined || (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= REEL_MAX);

export function serieValide(s: Serie): boolean {
  const poidsOk = s.poids_kg === null || (Number.isFinite(s.poids_kg) && s.poids_kg > 0 && s.poids_kg <= POIDS_MAX);
  const ecartOk = s.ecart === undefined || s.ecart === 'moins' || s.ecart === 'plus';
  return poidsOk && typeof s.tout_fait === 'boolean' && ecartOk && reelOk(s.reps) && reelOk(s.secondes);
}

export function chargeValide(c: Charge): boolean {
  const varianteOk = c.variante === undefined || c.variante === 'facile' || c.variante === 'dure';
  return Boolean(c.exercice_id) && varianteOk && c.series.length >= 1 && c.series.length <= SERIES_MAX && c.series.every(serieValide);
}

function kg(n: number | null): string {
  return n === null ? 'poids du corps' : `${String(n).replace('.', ',')} kg`;
}
// « Sans poids » : vrai pour des pompes comme pour un curl pas encore chargé.
export const poidsEnClair = (n: number | null) => (n === null ? 'Sans poids' : kg(n));

// Ce qui a été fait en plus du poids : « plus, 12 reps », « moins, 40 s », « 12 reps ».
export function ecartEnClair(x: Serie): string {
  const chiffre = x.reps !== undefined ? `${x.reps} reps` : x.secondes !== undefined ? `${x.secondes} s` : '';
  const mot = x.ecart ?? (x.tout_fait ? '' : 'pas tout fait');
  return [mot, chiffre].filter(Boolean).join(', ');
}

// En clair, pour la séance et « la dernière fois » :
//   « 3 tours · 12 kg · tout fait »
//   « T1 12 kg · T2 12 kg, plus, 12 reps · T3 10 kg, pas tout fait »
// Sans le nombre (avecNombre = false) quand l'écran l'affiche déjà : « 1 sur 3 · 12 kg · tout fait ».
export function resumeCharge(c: Charge, prevu: Prevu = null, avecNombre = true): string {
  const s = c.series;
  if (s.length === 0) return '';
  const lettre = prevu?.unite === 'série' ? 'S' : 'T';
  const nom = prevu?.unite === 'série' ? 'série' : 'tour';
  const memePoids = s.every((x) => x.poids_kg === s[0].poids_kg);
  if (memePoids && s.every((x) => x.tout_fait && !ecartEnClair(x))) {
    const poids = kg(s[0].poids_kg);
    const nombre = avecNombre ? `${s.length} ${nom}${s.length > 1 ? 's' : ''} · ` : '';
    return `${nombre}${avecNombre ? poids : poids.charAt(0).toUpperCase() + poids.slice(1)} · tout fait`;
  }
  return s.map((x, i) => [`${lettre}${i + 1} ${kg(x.poids_kg)}`, ecartEnClair(x)].filter(Boolean).join(', ')).join(' · ');
}

// Le poids proposé pour le tour suivant : celui du tour d'avant dans la séance ; sinon celui du
// même tour la dernière fois ; sinon rien (vide). Jamais un poids inventé.
export function poidsPropose(enCours: readonly Serie[], derniere: Charge | undefined): number | null | undefined {
  if (enCours.length > 0) return enCours[enCours.length - 1].poids_kg;
  if (derniere && derniere.series.length > 0) return derniere.series[0].poids_kg;
  return undefined;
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
      if (c.numero === numero && c.series?.length > 0 && (!trouvee || v.noteeLe > trouvee.le)) trouvee = { charge: c, le: v.noteeLe };
    }
  }
  return trouvee?.charge;
}

// Une note relue (poche, brouillon, casier) : on ne garde que ce qui a la forme d'aujourd'hui.
// Les notes d'essai de l'ancienne forme (une seule note par exercice, 28/11) sont ignorées.
export function chargesLues(valeur: unknown): Charge[] {
  if (!Array.isArray(valeur)) return [];
  return valeur.filter(estCharge);
}

export function estCharge(c: unknown): c is Charge {
  if (typeof c !== 'object' || c === null) return false;
  const x = c as Partial<Charge>;
  return (
    typeof x.exercice_id === 'string' &&
    typeof x.nom === 'string' &&
    (x.numero === null || typeof x.numero === 'number') &&
    Array.isArray(x.series) &&
    chargeValide(x as Charge)
  );
}

// Durée de la séance, de « Ouvrir ma séance » à « Terminer ». Au-delà de 4 h, l'app est sans doute
// restée ouverte : on ne prétend rien (null).
export function dureeMesuree(debut: string | null, fin: Date): number | null {
  if (!debut) return null;
  const minutes = Math.round((fin.getTime() - new Date(debut).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) return null;
  return minutes;
}
