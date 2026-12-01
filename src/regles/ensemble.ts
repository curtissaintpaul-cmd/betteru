// « On y va ensemble » (marche 3, case 2 ; choix de Curtis, 01/12). Fonctions pures, testées.
//
// - La séance à plusieurs n'ajoute jamais de séance : elle prend la place d'un open gym déjà prévu
//   (celui du jour, ou un open gym de la semaine ramené à ce jour par un déplacement habituel).
// - Chaque personne a ses deux séances communes de la semaine, A et B, préparées le dimanche à son
//   niveau. La première sortie à plusieurs de la semaine prend A, la deuxième B.
// - Qui y va se déduit des gestes du jour : à 2 comme à 5 (le Duo deviendra des groupes de 4-5).
// - Une proposition vaut jusqu'à minuit ; « Finalement chacun la sienne » tant que la séance n'est pas
//   ouverte.
import type { Activite } from './duo';
import type { Programme, SeancePrevue } from './programme';

// Les règles n'importent que des types (elles tournent aussi telles quelles dans les tests du Mac).
function lundiDe(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export type Geste = 'propose' | 'rejoint' | 'decline' | 'retire';
export type Lettre = 'a' | 'b';
export const LETTRES: readonly Lettre[] = ['a', 'b'];

export type GesteEnsemble = {
  id: string;
  de: string;
  jour: string; // AAAA-MM-JJ
  geste: Geste;
  commune: Lettre | null; // seulement pour « propose »
  remplace: string | null; // l'open gym remplacé : « propose » et « rejoint »
  noteLe: string;
};

// Ce que la vitrine Duo montre d'une séance faite à plusieurs (et que le compteur reconnaît).
export const TYPE_A_PLUSIEURS = 'Open gym à plusieurs';

export type EtatDuJour = {
  proposeur: string | null; // le premier à avoir proposé
  commune: Lettre | null; // celle de la première proposition
  participants: string[]; // dernier geste « propose » ou « rejoint », dans l'ordre d'arrivée
  declinent: string[]; // dernier geste « decline »
  lieu: boolean; // au moins deux y vont : la séance à plusieurs a lieu
  ouverte: boolean; // au moins une personne y va encore : on peut la rejoindre
  monGeste: Geste | null;
  remplace: string | null; // l'open gym que JE remplace, si j'y vais
};

const ETAT_VIDE: EtatDuJour = {
  proposeur: null,
  commune: null,
  participants: [],
  declinent: [],
  lieu: false,
  ouverte: false,
  monGeste: null,
  remplace: null,
};

function dansLOrdre(gestes: readonly GesteEnsemble[], jour: string): GesteEnsemble[] {
  return gestes.filter((g) => g.jour === jour).sort((a, b) => a.noteLe.localeCompare(b.noteLe) || a.id.localeCompare(b.id));
}

export function etatDuJour(gestes: readonly GesteEnsemble[], jour: string, moi: string): EtatDuJour {
  const duJour = dansLOrdre(gestes, jour);
  const premiere = duJour.find((g) => g.geste === 'propose');
  if (!premiere) return ETAT_VIDE;
  const dernier = new Map<string, GesteEnsemble>();
  const arrivee = new Map<string, string>(); // première fois où la personne y est allée
  for (const g of duJour) {
    dernier.set(g.de, g);
    if ((g.geste === 'propose' || g.geste === 'rejoint') && !arrivee.has(g.de)) arrivee.set(g.de, g.noteLe);
  }
  const vaY = (g: GesteEnsemble) => g.geste === 'propose' || g.geste === 'rejoint';
  const participants = [...dernier.values()]
    .filter(vaY)
    .sort((a, b) => (arrivee.get(a.de) ?? '').localeCompare(arrivee.get(b.de) ?? ''))
    .map((g) => g.de);
  const mien = dernier.get(moi);
  return {
    proposeur: premiere.de,
    commune: premiere.commune,
    participants,
    declinent: [...dernier.values()].filter((g) => g.geste === 'decline').map((g) => g.de),
    lieu: participants.length >= 2,
    ouverte: participants.length >= 1,
    monGeste: mien?.geste ?? null,
    remplace: mien && vaY(mien) ? mien.remplace : null,
  };
}

// La séance commune que j'utiliserais en proposant aujourd'hui : A si je n'ai pas encore fait de
// séance à plusieurs cette semaine, B si j'en ai fait une, rien au-delà (deux open gym par semaine).
export function lettreAProposer(gestes: readonly GesteEnsemble[], aujourdhui: string, moi: string): Lettre | null {
  const lundi = lundiDe(aujourdhui);
  const jours = new Set(gestes.filter((g) => g.jour >= lundi && g.jour < aujourdhui).map((g) => g.jour));
  const faites = [...jours].filter((j) => {
    const e = etatDuJour(gestes, j, moi);
    return e.lieu && e.participants.includes(moi);
  }).length;
  return LETTRES[faites] ?? null;
}

export function idCommune(lettre: Lettre, jour: string): string {
  return `commune-${lettre}-${lundiDe(jour)}`;
}

export function communeDe(p: Programme | null, lettre: Lettre | null, jour: string): SeancePrevue | undefined {
  if (!p || !lettre) return undefined;
  const id = idCommune(lettre, jour);
  return p.seances.find((s) => s.id === id && s.nature === 'commune');
}

// Le programme tel qu'on le vit aujourd'hui : si la séance à plusieurs a lieu et que j'y vais, l'open
// gym que je remplace prend le contenu de ma séance commune. Il garde son identifiant et son jour :
// la validation, le compteur « 1 sur 2 », le rappel et la semaine restent justes sans rien savoir de plus.
export function appliquerEnsemble(p: Programme, etat: EtatDuJour, jour: string): Programme {
  if (!etat.lieu || !etat.remplace) return p;
  const commune = communeDe(p, etat.commune, jour);
  if (!commune) return p;
  return {
    ...p,
    seances: p.seances.map((s) =>
      s.id === etat.remplace && s.nature === 'open-gym' && s.jour === jour
        ? {
            ...s,
            titre: commune.titre,
            objectif: commune.objectif,
            duree_min: commune.duree_min,
            difficulte: commune.difficulte ?? null,
            blocs: commune.blocs,
            aPlusieurs: true,
          }
        : s,
    ),
  };
}

// ───────────── Ce que la carte d'Aujourd'hui propose ─────────────

export type CarteEnsemble =
  | { type: 'rien' }
  | { type: 'proposer'; lettre: Lettre; remplace: string } // mon open gym du jour, pas encore commencé
  | { type: 'en-attente'; declinent: string[]; peutRetirer: boolean } // j'ai proposé, personne n'a encore dit oui
  | { type: 'a-lieu'; avec: string[]; peutRetirer: boolean }
  | {
      type: 'invite';
      de: string;
      // Comment je viens : mon open gym du jour, ou un open gym de ma semaine ramené à aujourd'hui.
      rejoindre: { remplace: string; ramene: string | null } | null;
      raison: string | null; // pourquoi je ne peux pas venir
    };

export type EntreeCarte = {
  etat: EtatDuJour;
  moi: string;
  autres: number; // nombre d'autres personnes dans le groupe
  programme: Programme | null; // déplacements appliqués, séance commune pas encore appliquée
  valides: ReadonlySet<string>; // séances déjà validées (faites ou non)
  aujourdhui: string;
  lettre: Lettre | null; // lettreAProposer()
  commencee: (seanceId: string) => boolean; // la séance a été ouverte et commencée
  // null : la séance commune peut prendre la place de cet open gym aujourd'hui ; sinon la raison.
  raison: (commune: SeancePrevue, remplace: SeancePrevue) => string | null;
};

export function carteEnsemble(e: EntreeCarte): CarteEnsemble {
  const { etat, moi, programme: p, aujourdhui } = e;
  const mien = p?.seances.find((s) => s.nature === 'open-gym' && s.jour === aujourdhui);
  const libre = (s: SeancePrevue) => !e.valides.has(s.id) && !e.commencee(s.id);

  if (etat.participants.includes(moi)) {
    const peutRetirer = etat.remplace !== null && !e.valides.has(etat.remplace) && !e.commencee(etat.remplace);
    return etat.lieu
      ? { type: 'a-lieu', avec: etat.participants.filter((q) => q !== moi), peutRetirer }
      : { type: 'en-attente', declinent: etat.declinent, peutRetirer };
  }

  if (etat.ouverte) {
    if (etat.monGeste === 'decline' || etat.monGeste === 'retire') return { type: 'rien' };
    const de = etat.proposeur && etat.participants.includes(etat.proposeur) ? etat.proposeur : etat.participants[0];
    const commune = communeDe(p, etat.commune, aujourdhui);
    const non = (raison: string): CarteEnsemble => ({ type: 'invite', de, rejoindre: null, raison });
    if (!p || !commune) return non('Ta séance commune n’est pas prête cette semaine.');
    if (mien) {
      if (!libre(mien)) return non('Ton open gym d’aujourd’hui est déjà commencé ou noté.');
      const raison = e.raison(commune, mien);
      return raison ? non(raison) : { type: 'invite', de, rejoindre: { remplace: mien.id, ramene: null }, raison: null };
    }
    // Pas d'open gym aujourd'hui : le plus proche de la semaine qui peut venir (jamais une séance de plus).
    const lundi = lundiDe(aujourdhui);
    const candidats = p.seances
      .filter((s) => s.nature === 'open-gym' && s.jour > aujourdhui && lundiDe(s.jour) === lundi && libre(s))
      .sort((a, b) => a.jour.localeCompare(b.jour));
    const possible = candidats.find((s) => e.raison(commune, s) === null);
    if (possible) return { type: 'invite', de, rejoindre: { remplace: possible.id, ramene: possible.jour }, raison: null };
    return non(candidats.length ? (e.raison(commune, candidats[0]) ?? 'Pas possible aujourd’hui.') : 'Plus d’open gym à ramener cette semaine.');
  }

  if (etat.monGeste === null && e.autres > 0 && mien && libre(mien) && e.lettre) {
    const commune = communeDe(p, e.lettre, aujourdhui);
    if (commune && e.raison(commune, mien) === null) return { type: 'proposer', lettre: e.lettre, remplace: mien.id };
  }
  return { type: 'rien' };
}

// Compteur « faits ensemble » (P13) : les jours où j'ai fait la séance à plusieurs avec au moins une
// autre personne du groupe. Jamais de « raté ».
export function faitsEnsemble(fil: readonly Activite[], moi: string): number {
  const parJour = new Map<string, Set<string>>();
  for (const a of fil) {
    if (!a.faite || a.type !== TYPE_A_PLUSIEURS) continue;
    parJour.set(a.jour, (parJour.get(a.jour) ?? new Set()).add(a.proprietaire));
  }
  return [...parJour.values()].filter((qui) => qui.has(moi) && qui.size >= 2).length;
}

// « Malaurie », « Malaurie et Curtis », « Malaurie, Curtis et Léa ».
export function listeDePrenoms(prenoms: readonly string[]): string {
  if (prenoms.length <= 1) return prenoms[0] ?? '';
  return `${prenoms.slice(0, -1).join(', ')} et ${prenoms[prenoms.length - 1]}`;
}

export function gesteValide(v: unknown): v is GesteEnsemble {
  if (typeof v !== 'object' || v === null) return false;
  const g = v as Partial<GesteEnsemble>;
  return (
    typeof g.id === 'string' &&
    typeof g.de === 'string' &&
    typeof g.jour === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(g.jour) &&
    (g.geste === 'propose' || g.geste === 'rejoint' || g.geste === 'decline' || g.geste === 'retire') &&
    (g.commune === null || g.commune === 'a' || g.commune === 'b') &&
    (g.remplace === null || typeof g.remplace === 'string') &&
    typeof g.noteLe === 'string'
  );
}
