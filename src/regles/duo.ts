// L'onglet Duo (PRD, section 9 ; choix de Curtis, 30/11). Fonctions pures, testées.
//
// - On ne montre de l'autre que ce qui est FAIT : une séance pas faite n'apparaît nulle part (pas de
//   « pas faite », pas de raison). Le Duo motive sans culpabiliser.
// - Ce qui vient de la vitrine : jour, type, durée, bien passée. Rien d'autre n'existe ici.
// - Avant le 30/11 (début du vrai programme), la vitrine ne contient que des essais : masqués.
// - Encouragements : phrases prêtes ou texte libre, 140 signes au plus. « Vu » se garde sur l'iPhone.

// Premier jour du vrai programme : ce qui est avant est un essai du 28/11 (choix de Curtis, 30/11).
export const DEBUT_DUO = '2026-11-30';

export const LONGUEUR_MAX = 140;

// Les phrases prêtes, en un geste. Courtes, sans reproche, sans accord au féminin ou au masculin
// (elles servent aux deux).
export const PHRASES_PRETES: readonly string[] = [
  'Bien joué',
  'Courage pour ta séance',
  'Bravo, une de plus',
  'On lâche rien',
  'Repose-toi bien',
  'Trop bien ce matin',
];

// Une ligne de la vitrine, telle que l'écran la lit.
export type Activite = {
  id: string;
  proprietaire: string;
  jour: string; // AAAA-MM-JJ
  faite: boolean;
  type: string | null;
  dureeMin: number | null;
  bienPassee: boolean | null;
  noteeLe: string;
};

export type Encouragement = {
  id: string;
  de: string;
  pour: string;
  texte: string;
  envoyeLe: string;
  enAttente?: boolean; // écrit sur cet iPhone, pas encore arrivé au casier
};

function versDate(jour: string): Date {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j));
}

function plusJours(jour: string, n: number): string {
  const d = versDate(jour);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function lundiDeLaSemaine(jour: string): string {
  return plusJours(jour, -((versDate(jour).getUTCDay() + 6) % 7));
}

// Le fil : séances FAITES seulement, depuis le début du programme, la plus récente d'abord.
// Une même séance envoyée deux fois (même identifiant) ou validée deux fois le même jour avec le
// même type ne compte qu'une fois : la plus récente.
export function filActivite(lignes: readonly Activite[], depuis = DEBUT_DUO): Activite[] {
  const parCle = new Map<string, Activite>();
  for (const l of lignes) {
    if (!l.faite || l.jour < depuis) continue;
    const cle = `${l.proprietaire}|${l.jour}|${l.type ?? ''}`;
    const deja = parCle.get(cle);
    if (!deja || l.noteeLe > deja.noteeLe) parCle.set(cle, l);
  }
  return [...parCle.values()].sort((a, b) => (a.jour === b.jour ? b.noteeLe.localeCompare(a.noteeLe) : b.jour.localeCompare(a.jour)));
}

export type JourDuo = { date: string; lettre: string; aujourdhui: boolean; faite: boolean };

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// Les 7 jours de la semaine de « aujourdhui » pour un profil : fait ou rien (jamais « pas fait »).
export function semaineDe(fil: readonly Activite[], proprietaire: string, aujourdhui: string): { jours: JourDuo[]; faites: number } {
  const lundi = lundiDeLaSemaine(aujourdhui);
  const jours = LETTRES.map((lettre, i) => {
    const date = plusJours(lundi, i);
    return { date, lettre, aujourdhui: date === aujourdhui, faite: fil.some((a) => a.proprietaire === proprietaire && a.jour === date) };
  });
  const faites = fil.filter((a) => a.proprietaire === proprietaire && a.jour >= lundi && a.jour <= plusJours(lundi, 6)).length;
  return { jours, faites };
}

// « Open gym · 52 min · bien passée »
export function detailActivite(a: Pick<Activite, 'type' | 'dureeMin' | 'bienPassee'>): string {
  return [
    a.type ?? 'Séance',
    a.dureeMin ? `${a.dureeMin} min` : undefined,
    a.bienPassee === true ? 'bien passée' : a.bienPassee === false ? 'moins bien passée' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

// Le texte tel qu'il partira : espaces en trop retirés ; null s'il est vide ou trop long.
export function texteEnvoyable(texte: string): string | null {
  const propre = texte.replace(/\s+/g, ' ').trim();
  return propre.length >= 1 && propre.length <= LONGUEUR_MAX ? propre : null;
}

// Les encouragements reçus que cet iPhone n'a pas encore montrés, le plus récent d'abord.
export function nonVus(liste: readonly Encouragement[], moi: string, vuJusquA: string | null): Encouragement[] {
  return liste
    .filter((e) => e.pour === moi && e.de !== moi && (vuJusquA === null || e.envoyeLe > vuJusquA))
    .sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe));
}

// Reçus et envoyés mêlés, le plus récent d'abord, sans doublon (un message en attente qui vient
// d'arriver au casier n'apparaît qu'une fois, sous sa forme arrivée).
export function conversation(liste: readonly Encouragement[]): Encouragement[] {
  const parId = new Map<string, Encouragement>();
  for (const e of liste) {
    const deja = parId.get(e.id);
    if (!deja || (deja.enAttente && !e.enAttente)) parId.set(e.id, e);
  }
  return [...parId.values()].sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe));
}

// « à l'instant », « il y a 5 min », « il y a 3 h », « hier », « lundi 30 nov. »
export function quandEnClair(iso: string, maintenant: Date): string {
  const ecart = (maintenant.getTime() - new Date(iso).getTime()) / 60000;
  if (ecart < 1) return 'à l’instant';
  if (ecart < 60) return `il y a ${Math.floor(ecart)} min`;
  const date = new Date(iso);
  const memeJour = date.toDateString() === maintenant.toDateString();
  if (memeJour) return `il y a ${Math.floor(ecart / 60)} h`;
  const hier = new Date(maintenant);
  hier.setDate(hier.getDate() - 1);
  if (date.toDateString() === hier.toDateString()) return 'hier';
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  return `${JOURS[date.getDay()]} ${date.getDate()} ${MOIS[date.getMonth()]}`;
}

// Sous le prénom, dans le Duo : « Open gym, il y a 3 h ». Rien de fait ne se dit pas comme un reproche.
export function dernierFait(fil: readonly Activite[], proprietaire: string, maintenant: Date): string {
  const derniere = fil.find((a) => a.proprietaire === proprietaire);
  return derniere ? `${derniere.type ?? 'Séance'}, ${quandEnClair(derniere.noteeLe, maintenant)}` : 'Rien pour l’instant';
}

// Les bulles au-dessus des têtes : le dernier mot reçu, et le mien seulement s'il lui répond.
export function dernieresBulles(messages: readonly Encouragement[], moi: string): { recu: Encouragement | null; envoye: Encouragement | null } {
  const recu = messages.find((m) => m.de !== moi) ?? null;
  const envoye = messages.find((m) => m.de === moi) ?? null;
  return { recu, envoye: envoye && (!recu || envoye.envoyeLe > recu.envoyeLe) ? envoye : null };
}

// ───── Le bloc « Malaurie a fait son open gym » en haut d'Aujourd'hui (choix de Curtis, 01/12) ─────
// Il pousse à encourager : phrases en un geste, ou « Écrire un mot ». Il reste jusqu'au lendemain soir
// (une séance du soir se voit encore le matin), et disparaît dès qu'on a encouragé après la séance,
// ou avec la croix (gardé sur l'iPhone).

// Les phrases prêtes qui vont après une séance faite (pas « Courage pour ta séance »).
export const PHRASES_APRES_SEANCE: readonly string[] = ['Bien joué', 'Bravo, une de plus', 'Repose-toi bien'];

// La dernière séance faite par l'autre, aujourd'hui ou hier, pas encore encouragée ni écartée.
export function seanceAEncourager(
  fil: readonly Activite[],
  messages: readonly Encouragement[],
  moi: string,
  autre: string,
  aujourdhui: string,
  ecartee: string | null,
): Activite | null {
  const veille = plusJours(aujourdhui, -1);
  const derniere = fil.find((a) => a.proprietaire === autre && a.faite && a.jour >= veille && a.jour <= aujourdhui);
  if (!derniere || derniere.id === ecartee) return null;
  const apres = Date.parse(derniere.noteeLe);
  const dejaEncouragee = messages.some((m) => m.de === moi && m.pour === autre && Date.parse(m.envoyeLe) > apres);
  return dejaEncouragee ? null : derniere;
}
