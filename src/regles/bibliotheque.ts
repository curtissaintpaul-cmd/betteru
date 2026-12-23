// Règles de la bibliothèque d'exercices (PRD, sections 5 et 6). Fonctions pures, testées.
//
// Chaque exercice porte un niveau de « vigilance » : faible, modérée, forte ou inconnue.
// Un profil « prudent » ne voit jamais forte ni inconnue, et une fiche modérée lui affiche un
// avertissement. La base applique déjà ce tri (elle n'envoie pas ces fiches) : l'app le refait
// ici, seconde barrière, au cas où.
// Le contenu des fiches (privé) vit dans le casier commun, jamais dans ce code.

export type Vigilance = 'faible' | 'moderee' | 'forte' | 'inconnue';

export type Famille =
  | 'jambes'
  | 'force'
  | 'corps-entier'
  | 'bras'
  | 'gainage'
  | 'dos'
  | 'sauts'
  | 'cardio'
  | 'mobilite';

// Une consigne et d'où elle vient : un guide, une séance (T01, V12…), ou « ajout du coach ».
export type Consigne = { texte: string; source: string };
export type Liste = { liste: string[]; source: string };
export type Variante = { nom: string; numero: number | null; type: string; source: string };

export type Fiche = {
  objectif: Consigne;
  etapes: Consigne[];
  points_cles: Consigne[];
  muscles: Liste;
  materiel: Liste;
  variantes: Variante[];
};

export type Exercice = {
  numero: number;
  nom: string;
  famille: Famille;
  vigilance: Vigilance;
  vigilance_pourquoi: string | null;
  fiche: Fiche;
  origines: string[];
  ajout_du_coach: boolean;
  lien: string | null;
};

export type Prudences = Record<string, boolean>; // prénom → prudent ?

// Ordre d'affichage des familles et leur nom à l'écran.
export const FAMILLES: readonly { id: Famille; nom: string }[] = [
  { id: 'jambes', nom: 'Jambes et genoux' },
  { id: 'force', nom: 'Force, barre et haltères' },
  { id: 'corps-entier', nom: 'Kettlebell, corps entier' },
  { id: 'bras', nom: 'Bras' },
  { id: 'dos', nom: 'Dos' },
  { id: 'gainage', nom: 'Pompes, burpees, gainage' },
  { id: 'sauts', nom: 'Sauts' },
  { id: 'cardio', nom: 'Cardio et machines' },
  { id: 'mobilite', nom: 'Mobilité et échauffement' },
];

// Prénom absent de la liste : prudent par défaut (en cas de doute, on protège).
export function estPrudent(prudences: Prudences, prenom: string): boolean {
  return prudences[prenom] ?? true;
}

export function permis(exercice: Pick<Exercice, 'vigilance'>, prudent: boolean): boolean {
  if (!prudent) return true;
  return exercice.vigilance === 'faible' || exercice.vigilance === 'moderee';
}

export function exercicesPermis<E extends Pick<Exercice, 'vigilance'>>(exercices: readonly E[], prudent: boolean): E[] {
  return exercices.filter((exercice) => permis(exercice, prudent));
}

export function avecAvertissement(exercice: Pick<Exercice, 'vigilance'>, prudent: boolean): boolean {
  return prudent && exercice.vigilance === 'moderee';
}

// Ce que vaut l'exercice pour un profil prudent (ligne « Pour … » vue par l'autre).
export type PourAutre = 'oui' | 'avec prudence' | 'jamais proposé';
export function pourUnProfilPrudent(exercice: Pick<Exercice, 'vigilance'>): PourAutre {
  if (exercice.vigilance === 'faible') return 'oui';
  if (exercice.vigilance === 'moderee') return 'avec prudence';
  return 'jamais proposé';
}

// Le casier écrit « KB » ; à l'écran, le mot entier.
export function kettlebellEnEntier<T>(contenu: T): T {
  return JSON.parse(JSON.stringify(contenu).replace(/\bdeux KB\b/g, 'deux kettlebells').replace(/\bKB\b/g, 'kettlebell')) as T;
}

// Recherche sans tenir compte des accents ni des majuscules, dans le nom et le numéro.
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function chercher<E extends Pick<Exercice, 'nom' | 'numero'>>(exercices: readonly E[], saisie: string): E[] {
  const mots = normaliser(saisie).split(' ').filter(Boolean).map((mot) => (mot === 'kb' ? 'kettlebell' : mot));
  if (mots.length === 0) return [...exercices];
  return exercices.filter((exercice) => {
    const cible = `${normaliser(exercice.nom)} ${exercice.numero}`;
    return mots.every((mot) => cible.includes(mot));
  });
}

export type Groupe<E> = { famille: Famille; nom: string; exercices: E[] };

export function grouperParFamille<E extends Pick<Exercice, 'famille' | 'nom'>>(exercices: readonly E[]): Groupe<E>[] {
  return FAMILLES.map(({ id, nom }) => ({
    famille: id,
    nom,
    exercices: exercices.filter((e) => e.famille === id).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  })).filter((groupe) => groupe.exercices.length > 0);
}

// Un nom de source lisible à l'écran (« T10 » → « Séance T10 »).
export function libelleSource(source: string): string {
  if (/^[TV]\d{2}$/.test(source)) return `Séance ${source}`;
  if (source === 'ajout du coach') return 'Ajout du coach';
  if (source === 'bibliothèque') return 'Bibliothèque';
  if (source === 'inconnu') return 'Inconnu';
  return source;
}

// D'où vient chaque conseil d'une fiche, une ligne par source : « Séance T10 », « étapes 1, 2, 4 · muscles ».
export function sourcesFiche(fiche: Fiche): { source: string; pour: string }[] {
  const parSource = new Map<string, string[]>();
  const noter = (source: string, quoi: string) => parSource.set(libelleSource(source), [...(parSource.get(libelleSource(source)) ?? []), quoi]);
  const numeros = (consignes: Consigne[], nom: string) => {
    for (const source of new Set(consignes.map((c) => c.source))) {
      const n = consignes.flatMap((c, i) => (c.source === source ? [i + 1] : []));
      noter(source, `${nom}${n.length > 1 ? 's' : ''} ${n.join(', ')}`);
    }
  };
  noter(fiche.objectif.source, 'objectif');
  numeros(fiche.etapes, 'étape');
  numeros(fiche.points_cles, 'conseil');
  noter(fiche.muscles.source, 'muscles');
  noter(fiche.materiel.source, 'matériel');
  return [...parSource].map(([source, quoi]) => ({ source, pour: quoi.join(' · ') }));
}

// Garde-fou à la lecture : une ligne du casier mal formée est écartée plutôt que d'afficher n'importe quoi.
const VIGILANCES: readonly Vigilance[] = ['faible', 'moderee', 'forte', 'inconnue'];
export function exerciceValide(valeur: unknown): valeur is Exercice {
  if (!valeur || typeof valeur !== 'object') return false;
  const e = valeur as Partial<Exercice>;
  const f = e.fiche as Partial<Fiche> | undefined;
  return (
    typeof e.numero === 'number' &&
    typeof e.nom === 'string' &&
    FAMILLES.some((famille) => famille.id === e.famille) &&
    VIGILANCES.includes(e.vigilance as Vigilance) &&
    !!f &&
    typeof f.objectif?.texte === 'string' &&
    Array.isArray(f.etapes) &&
    Array.isArray(f.points_cles) &&
    Array.isArray(f.muscles?.liste) &&
    Array.isArray(f.materiel?.liste) &&
    Array.isArray(f.variantes) &&
    Array.isArray(e.origines)
  );
}
