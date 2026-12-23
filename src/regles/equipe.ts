// L'Équipe (#42, maquette validée par Curtis le 23/12) : de 2 à 10 personnes. Fonctions pures, testées.
//
// - On ne montre des autres que ce qui est FAIT : le jour et le type de séance. Une séance pas faite n'apparaît nulle
//   part. Aucun classement : l'objectif de la semaine, le défi et les semaines gagnées sont à tout le monde.
// - Les mots : phrases prêtes ou texte libre, 140 signes au plus, à une personne ou à toute l'équipe. « Vu » se garde
//   sur l'iPhone.

export const LONGUEUR_MAX = 140;
export const NOM_MAX = 10; // lettres du nom de l'équipe
export const PLACES = 10;
export const SEMAINES_STATUE = 4; // semaines gagnées d'affilée qui donnent sa statue à l'équipe

// Les phrases prêtes, en un geste. Courtes, sans reproche, sans accord au féminin ou au masculin.
export const PHRASES_PRETES: readonly string[] = ['Bien joué', 'Courage pour ta séance', 'Bravo, une de plus', 'On lâche rien', 'Repose-toi bien', 'Trop bien ce matin'];
export const PHRASES_A_TOUS: readonly string[] = ['Bravo à tous', 'On lâche rien', 'Belle semaine'];
export const PHRASES_APRES_SEANCE: readonly string[] = ['Bien joué', 'Bravo, une de plus'];

export type SeanceFaite = { id: string; jour: string; type: string | null; le: string }; // jour AAAA-MM-JJ ; le : date et heure de la note
export type StatueDe = { cle: string; le: string };
export type Membre = {
  id: string;
  prenom: string;
  proche: boolean; // false : Curtis ou Malaurie
  sexe: 'homme' | 'femme';
  sport?: 'muscu' | 'route' | 'trail' | 'hybride';
  portrait?: string | null;
  seances: SeanceFaite[]; // la plus récente d'abord
  statues: StatueDe[];
};
export type Equipe = {
  nom: string;
  but: number; // séances à faire cette semaine, à vous tous
  suite: number; // semaines gagnées d'affilée, en ce moment
  record: number; // et la plus longue suite de l'équipe
  invite: boolean; // j'ai créé l'équipe : c'est moi qui donne le code
  membres: Membre[];
};

export type Encouragement = {
  id: string;
  de: string;
  pour: string;
  texte: string;
  envoyeLe: string;
  enAttente?: boolean; // écrit sur cet iPhone, pas encore arrivé au casier
};

const FORMAT_JOUR = /^\d{4}-\d{2}-\d{2}$/;
const objet = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
const liste = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(objet) : []);

function versDate(jour: string): Date {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j));
}

function plusJours(jour: string, n: number): string {
  const d = versDate(jour);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const rangDuJour = (jour: string) => (versDate(jour).getUTCDay() + 6) % 7; // 0 : lundi
const lundiDe = (jour: string) => plusJours(jour, -rangDuJour(jour));

// Une même séance envoyée deux fois, ou notée deux fois le même jour avec le même type, ne compte qu'une fois : la plus
// récente. Le casier compte pareil (mon_equipe).
export function seancesFaites(seances: readonly SeanceFaite[]): SeanceFaite[] {
  const parCle = new Map<string, SeanceFaite>();
  for (const s of seances) {
    const cle = `${s.jour}|${s.type ?? ''}`;
    const deja = parCle.get(cle);
    if (!deja || s.le > deja.le) parCle.set(cle, s);
  }
  return [...parCle.values()].sort((a, b) => b.jour.localeCompare(a.jour) || b.le.localeCompare(a.le));
}

// Ce que le casier (ou l'iPhone, hors ligne) a donné : une ligne abîmée est ignorée, jamais devinée.
export function equipeLue(valeur: unknown): Equipe | null {
  const e = objet(valeur);
  if (typeof e.nom !== 'string' || typeof e.but !== 'number' || e.but < 1) return null;
  return {
    nom: e.nom,
    but: e.but,
    suite: typeof e.suite === 'number' ? e.suite : 0,
    record: typeof e.record === 'number' ? e.record : 0,
    invite: e.invite === true,
    membres: liste(e.membres).filter((m) => typeof m.id === 'string' && typeof m.prenom === 'string').map((m) => ({
      id: m.id as string,
      prenom: m.prenom as string,
      proche: m.proche === true,
      sexe: m.sexe === 'f' || m.sexe === 'femme' || (!m.sexe && !m.proche && m.prenom === 'Malaurie') ? 'femme' : 'homme',
      sport: (m.sport as Membre['sport']) ?? undefined,
      portrait: typeof m.portrait === 'string' ? m.portrait : null,
      seances: seancesFaites(
        liste(m.seances)
          .filter((s) => typeof s.id === 'string' && typeof s.jour === 'string' && FORMAT_JOUR.test(s.jour) && typeof s.le === 'string')
          .map((s) => ({ id: s.id as string, jour: s.jour as string, type: typeof s.type === 'string' ? s.type : null, le: s.le as string })),
      ),
      statues: liste(m.statues).filter((s) => typeof s.cle === 'string' && typeof s.le === 'string').map((s) => ({ cle: s.cle as string, le: s.le as string })),
    })),
  };
}

// Moi d'abord, avec mes séances de l'iPhone pas encore arrivées au casier : elles comptent tout de suite.
export function avecMesSeances(equipe: Equipe, moi: string, miennes: readonly SeanceFaite[]): Equipe {
  const m = equipe.membres.find((x) => x.id === moi);
  if (!m) return equipe;
  return { ...equipe, membres: [{ ...m, seances: seancesFaites([...m.seances, ...miennes]) }, ...equipe.membres.filter((x) => x.id !== moi)] };
}

export type JourDePoints = { date: string; aujourdhui: boolean; faite: boolean };

// Les 7 jours de la semaine d'une personne : fait ou rien, jamais « pas fait ».
export function pointsDe(m: Pick<Membre, 'seances'>, aujourdhui: string): JourDePoints[] {
  const lundi = lundiDe(aujourdhui);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const date = plusJours(lundi, i);
    return { date, aujourdhui: date === aujourdhui, faite: m.seances.some((s) => s.jour === date) };
  });
}

// L'objectif commun de la semaine.
export function faitesCetteSemaine(membres: readonly Pick<Membre, 'seances'>[], aujourdhui: string): number {
  const lundi = lundiDe(aujourdhui);
  const dimanche = plusJours(lundi, 6);
  return membres.reduce((n, m) => n + m.seances.filter((s) => s.jour >= lundi && s.jour <= dimanche).length, 0);
}

export function tempsRestant(aujourdhui: string): string {
  const n = 7 - rangDuJour(aujourdhui);
  return n === 1 ? 'Dernier jour' : `Encore ${n} jours`;
}

// Le défi du moment : tout le monde bouge le même jour. Le meilleur jour de la semaine fait foi.
export function memeJour(membres: readonly Pick<Membre, 'seances'>[], aujourdhui: string): { jour: string | null; combien: number } {
  const lundi = lundiDe(aujourdhui);
  let mieux: { jour: string | null; combien: number } = { jour: null, combien: 0 };
  for (let i = 0; i < 7; i++) {
    const jour = plusJours(lundi, i);
    const combien = membres.filter((m) => m.seances.some((s) => s.jour === jour)).length;
    if (combien > 0 && combien >= mieux.combien) mieux = { jour, combien };
  }
  return mieux;
}

// Le texte tel qu'il partira : espaces en trop retirés ; null s'il est vide ou trop long.
export function texteEnvoyable(texte: string): string | null {
  const propre = texte.replace(/\s+/g, ' ').trim();
  return propre.length >= 1 && propre.length <= LONGUEUR_MAX ? propre : null;
}

// Le nom de l'équipe tel qu'il partira ; null s'il est vide ou trop long.
export function nomEnvoyable(nom: string): string | null {
  const propre = nom.replace(/\s+/g, ' ').trim();
  return propre.length >= 1 && propre.length <= NOM_MAX ? propre : null;
}

// Les mots reçus que cet iPhone n'a pas encore montrés, le plus récent d'abord.
export function nonVus(messages: readonly Encouragement[], moi: string, vuJusquA: string | null): Encouragement[] {
  return messages
    .filter((e) => e.pour === moi && e.de !== moi && (vuJusquA === null || e.envoyeLe > vuJusquA))
    .sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe));
}

// Reçus et envoyés mêlés, le plus récent d'abord. Un mot envoyé à toute l'équipe (même texte, même instant) ne se lit
// qu'une fois.
export type Mot = Encouragement & { aTous: boolean };
export function motsDe(messages: readonly Encouragement[], moi: string): Mot[] {
  const parCle = new Map<string, Mot>();
  for (const e of messages) {
    const cle = e.de === moi ? `${e.envoyeLe}|${e.texte}` : e.id;
    const deja = parCle.get(cle);
    parCle.set(cle, deja ? { ...deja, aTous: true, enAttente: deja.enAttente || e.enAttente } : { ...e, aTous: false });
  }
  return [...parCle.values()].sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe));
}

// Pour la statue « Supporter » : un mot à toute l'équipe compte une fois.
export const motsEnvoyes = (messages: readonly Encouragement[], moi: string): number => new Set(messages.filter((e) => e.de === moi).map((e) => e.envoyeLe)).size;

// « à l'instant », « il y a 5 min », « il y a 3 h », « hier », « lundi 30 nov. »
export function quandEnClair(iso: string, maintenant: Date): string {
  const ecart = (maintenant.getTime() - new Date(iso).getTime()) / 60000;
  if (ecart < 1) return 'à l’instant';
  if (ecart < 60) return `il y a ${Math.floor(ecart)} min`;
  const date = new Date(iso);
  const memeJourQue = date.toDateString() === maintenant.toDateString();
  if (memeJourQue) return `il y a ${Math.floor(ecart / 60)} h`;
  const hier = new Date(maintenant);
  hier.setDate(hier.getDate() - 1);
  if (date.toDateString() === hier.toDateString()) return 'hier';
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  return `${JOURS[date.getDay()]} ${date.getDate()} ${MOIS[date.getMonth()]}`;
}

// Sous le prénom : « Open gym, il y a 3 h ». Rien de fait ne se dit pas comme un reproche.
export function dernierFait(m: Pick<Membre, 'seances'>, maintenant: Date): string {
  const s = m.seances[0];
  return s ? `${s.type ?? 'Séance'}, ${quandEnClair(s.le, maintenant)}` : 'Rien pour l’instant';
}

// La dernière séance de quelqu'un, aujourd'hui ou hier, et si je l'ai déjà saluée depuis.
export function aSaluer(m: Pick<Membre, 'id' | 'seances'>, messages: readonly Encouragement[], moi: string, aujourdhui: string): 'oui' | 'fait' | 'non' {
  const s = m.seances[0];
  if (m.id === moi || !s || s.jour < plusJours(aujourdhui, -1)) return 'non';
  return messages.some((e) => e.de === moi && e.pour === m.id && Date.parse(e.envoyeLe) > Date.parse(s.le)) ? 'fait' : 'oui';
}

// En haut d'Aujourd'hui : qui vient de finir et attend un mot ; sinon la dernière personne à avoir bougé.
export function aLaUne(autres: readonly Membre[], messages: readonly Encouragement[], moi: string, aujourdhui: string): Membre | null {
  const parDate = [...autres].sort((a, b) => (b.seances[0]?.le ?? '').localeCompare(a.seances[0]?.le ?? ''));
  return parDate.find((m) => aSaluer(m, messages, moi, aujourdhui) === 'oui') ?? parDate[0] ?? null;
}

// La photo d'équipe : où se tient chacun (0 à 393, la largeur de l'écran) et à quel rang (0 devant). Moi d'abord, au
// centre devant ; chaque rang se glisse dans les trous du précédent.
const RANGS: Record<number, number[][]> = {
  1: [[196]],
  2: [[104, 288]],
  3: [[196, 78, 314]],
  4: [[138, 256], [44, 350]],
  5: [[140, 252], [196, 44, 348]],
  6: [[196, 84, 308], [140, 252], [196]],
  7: [[196, 84, 308], [140, 252, 32, 362]],
  8: [[196, 84, 308], [140, 252, 32, 362], [196]],
  9: [[196, 84, 308], [140, 252, 32, 362], [140, 252]],
  10: [[196, 84, 308], [140, 252, 32, 362], [196, 84, 308]],
};
export function placer(nombre: number): { x: number; rang: number }[] {
  return (RANGS[Math.min(PLACES, nombre)] ?? []).flatMap((rang, i) => rang.map((x) => ({ x, rang: i })));
}
