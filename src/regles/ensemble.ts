// « On y va ensemble » (marche 3, case 2 ; choix de Curtis, 01/12). Fonctions pures, testées.
//
// - La séance à plusieurs n'ajoute jamais de séance : elle prend la place d'un open gym déjà prévu
//   (celui du jour, ou un open gym de la semaine ramené à ce jour par un déplacement habituel).
// - Chaque personne a ses deux séances communes de la semaine, A et B, préparées le dimanche à son
//   niveau. La première sortie à plusieurs de la semaine prend A, la deuxième B.
// - Qui y va se déduit des gestes du jour : à 2 comme à 5 (le Duo deviendra des groupes de 4-5).
// - Une proposition vaut jusqu'à minuit ; « Finalement chacun la sienne » tant que la séance n'est pas
//   ouverte.
// - On peut revenir sur « Chacun la sienne » ou « Finalement chacun la sienne » tant que son open gym du
//   jour n'est pas commencé : la carte repropose, ou invite à rejoindre (choix de Curtis, 04/12).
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
  proposeur: string | null; // l'auteur de la proposition en cours
  commune: Lettre | null; // celle de la proposition en cours
  participants: string[]; // dernier geste « propose » ou « rejoint », dans l'ordre d'arrivée
  declinent: string[]; // dernier geste « decline »
  lieu: boolean; // au moins deux y vont : la séance à plusieurs a lieu
  ouverte: boolean; // au moins une personne y va encore : on peut la rejoindre
  monGeste: Geste | null;
  jaiDitNon: boolean; // j'ai décliné la proposition en cours, ou je m'en suis retiré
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
  jaiDitNon: false,
  remplace: null,
};

function dansLOrdre(gestes: readonly GesteEnsemble[], jour: string): GesteEnsemble[] {
  return gestes.filter((g) => g.jour === jour).sort((a, b) => a.noteLe.localeCompare(b.noteLe) || a.id.localeCompare(b.id));
}

// Une proposition court tant qu'au moins une personne y va. Quand tout le monde s'est retiré, la
// suivante repart de zéro : nouvel auteur, nouvelle séance commune, et les « non » d'avant sont oubliés.
export function etatDuJour(gestes: readonly GesteEnsemble[], jour: string, moi: string): EtatDuJour {
  const duJour = dansLOrdre(gestes, jour);
  let proposition: GesteEnsemble | null = null;
  const vont = new Map<string, GesteEnsemble>(); // dans l'ordre d'arrivée
  const non = new Map<string, Geste>(); // « decline » ou « retire » pour la proposition en cours
  let monGeste: Geste | null = null;
  for (const g of duJour) {
    if (g.de === moi) monGeste = g.geste;
    if (g.geste === 'propose' || g.geste === 'rejoint') {
      if (vont.size === 0 && g.geste === 'propose') {
        proposition = g;
        non.clear();
      }
      if (!proposition) continue; // « rejoint » sans aucune proposition : rien à rejoindre
      vont.set(g.de, g);
      non.delete(g.de);
    } else {
      vont.delete(g.de);
      non.set(g.de, g.geste);
    }
  }
  if (!proposition) return { ...ETAT_VIDE, monGeste };
  const participants = [...vont.keys()];
  return {
    proposeur: proposition.de,
    commune: proposition.commune,
    participants,
    declinent: [...non].filter(([, geste]) => geste === 'decline').map(([qui]) => qui),
    lieu: participants.length >= 2,
    ouverte: participants.length >= 1,
    monGeste,
    jaiDitNon: non.has(moi),
    remplace: vont.get(moi)?.remplace ?? null,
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
    }
  // J'ai dit non (ou je me suis retiré) mais d'autres y vont encore : je peux revenir sur ma décision.
  | { type: 'revenir'; de: string; avec: string[]; rejoindre: { remplace: string; ramene: string | null } };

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
    const de = etat.proposeur && etat.participants.includes(etat.proposeur) ? etat.proposeur : etat.participants[0];
    const commune = communeDe(p, etat.commune, aujourdhui);
    const venir = ((): { remplace: string; ramene: string | null } | string => {
      if (!p || !commune) return 'Ta séance commune n’est pas prête cette semaine.';
      if (mien) {
        if (!libre(mien)) return 'Ton open gym d’aujourd’hui est déjà commencé ou noté.';
        return e.raison(commune, mien) ?? { remplace: mien.id, ramene: null };
      }
      // Pas d'open gym aujourd'hui : le plus proche de la semaine qui peut venir (jamais une séance de plus).
      const lundi = lundiDe(aujourdhui);
      const candidats = p.seances
        .filter((s) => s.nature === 'open-gym' && s.jour > aujourdhui && lundiDe(s.jour) === lundi && libre(s))
        .sort((a, b) => a.jour.localeCompare(b.jour));
      const possible = candidats.find((s) => e.raison(commune, s) === null);
      if (possible) return { remplace: possible.id, ramene: possible.jour };
      return candidats.length ? (e.raison(commune, candidats[0]) ?? 'Pas possible aujourd’hui.') : 'Plus d’open gym à ramener cette semaine.';
    })();
    if (etat.jaiDitNon) return typeof venir === 'string' ? { type: 'rien' } : { type: 'revenir', de, avec: etat.participants, rejoindre: venir };
    return typeof venir === 'string' ? { type: 'invite', de, rejoindre: null, raison: venir } : { type: 'invite', de, rejoindre: venir, raison: null };
  }

  // Personne n'y va (encore, ou plus) : je peux proposer, y compris après m'être retiré.
  if (e.autres > 0 && mien && libre(mien) && e.lettre) {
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
