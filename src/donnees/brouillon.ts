// La séance en cours, gardée sur l'iPhone : heure de début, exercices faits, charges notées tour par tour, et où on en est.
//
// Partagée entre la page de la séance, l'écran « pendant l'effort » et la note d'un poids (un seul brouillon), et
// rangée dans la poche à chaque changement : si Expo Go se ferme en pleine séance, on reprend là
// où on en était. Un brouillon par profil, par séance et par jour. Effacé à la validation.
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { estCharge, type Charge } from '../regles/charges';
import { cleEtape } from '../regles/deroule';
import type { NiveauVariante } from '../regles/programme';
import { effacerBrouillon, lireBrouillon, rangerBrouillon } from './poche';

export type Brouillon = {
  commenceLe: string | null; // « Ouvrir ma séance » (ISO) ; null tant que la séance n'a pas commencé
  cochees: readonly string[]; // identifiants d'exercices
  charges: Readonly<Record<string, Charge>>; // par identifiant d'exercice
  // Variante choisie (#91), par identifiant d'exercice. La dure est signée : on n'en revient pas.
  variantes: Readonly<Record<string, NiveauVariante>>;
  douleurs: readonly string[]; // exercices arrêtés pour une vraie douleur : elle passe avant le pacte
  bureau: boolean; // version bureau choisie (open gym qui en a une, Curtis 18/12) ; sinon la salle
  // Le déroulé (regles/deroule.ts), en clés « exercice|tour » : les tours faits, ceux qui ont une note, et où on en est.
  faites: readonly string[];
  notees: readonly string[];
  position: string | null;
};

export const BROUILLON_VIDE: Brouillon = {
  commenceLe: null, cochees: [], charges: {}, variantes: {}, douleurs: [], bureau: false, faites: [], notees: [], position: null,
};

// Ouverte pour voir : rien de fait ni de noté.
export const rienFait = (b: Brouillon) => b.cochees.length === 0 && b.faites.length === 0 && Object.keys(b.charges).length === 0;

const memoire = new Map<string, Brouillon>();
const lus = new Set<string>();
const abonnes = new Set<() => void>();

export function cleBrouillon(compte: string, seanceId: string, jour: string): string {
  return `${compte}|${seanceId}|${jour}`;
}

function notifier() {
  abonnes.forEach((f) => f());
}

function abonner(f: () => void) {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

const textes = (v: unknown): string[] => (Array.isArray(v) ? v.filter((c) => typeof c === 'string') : []);

function lireTexte(texte: string): Brouillon | null {
  try {
    const b = JSON.parse(texte) as Partial<Brouillon>;
    // Une note d'essai de l'ancienne forme (une seule par exercice, 28/11) est ignorée.
    const charges: Record<string, Charge> =
      b.charges && typeof b.charges === 'object' ? Object.fromEntries(Object.entries(b.charges).filter(([, c]) => estCharge(c))) : {};
    // Une séance commencée avant la refonte (22/12) n'a pas de déroulé : ses tours notés sont les premiers, et ils sont faits.
    const anciennes = Object.values(charges).flatMap((c) => c.series.map((_, i) => cleEtape({ exercice: c.exercice_id, tour: i + 1 })));
    return {
      commenceLe: typeof b.commenceLe === 'string' ? b.commenceLe : null,
      cochees: textes(b.cochees),
      charges,
      variantes:
        b.variantes && typeof b.variantes === 'object'
          ? Object.fromEntries(Object.entries(b.variantes).filter(([, v]) => v === 'facile' || v === 'dure'))
          : {},
      douleurs: textes(b.douleurs),
      bureau: b.bureau === true,
      faites: b.faites ? textes(b.faites) : anciennes,
      notees: b.notees ? textes(b.notees) : anciennes,
      position: typeof b.position === 'string' ? b.position : null,
    };
  } catch {
    return null;
  }
}

async function charger(cle: string) {
  if (lus.has(cle)) return;
  lus.add(cle);
  try {
    const texte = await lireBrouillon(cle);
    const b = texte ? lireTexte(texte) : null;
    // Si l'écran a déjà changé quelque chose entre-temps, c'est le plus récent : on le garde.
    if (b && !memoire.has(cle)) {
      memoire.set(cle, b);
      notifier();
    }
  } catch (erreur) {
    console.warn(`Séance en cours illisible : ${String(erreur)}`);
  }
}

export function useBrouillon(cle: string | null): [Brouillon, (maj: (avant: Brouillon) => Brouillon) => void] {
  useEffect(() => {
    if (cle) void charger(cle);
  }, [cle]);
  const brouillon = useSyncExternalStore(abonner, () => (cle ? memoire.get(cle) : undefined) ?? BROUILLON_VIDE);
  const modifier = useCallback(
    (maj: (avant: Brouillon) => Brouillon) => {
      if (!cle) return;
      const nouveau = maj(memoire.get(cle) ?? BROUILLON_VIDE);
      memoire.set(cle, nouveau);
      notifier();
      rangerBrouillon(cle, JSON.stringify(nouveau)).catch((erreur: unknown) =>
        console.warn(`Séance en cours non gardée sur l'iPhone : ${String(erreur)}`),
      );
    },
    [cle],
  );
  return [brouillon, modifier];
}

export function lireBrouillonEnMemoire(cle: string): Brouillon {
  return memoire.get(cle) ?? BROUILLON_VIDE;
}

export async function oublierBrouillon(cle: string): Promise<void> {
  memoire.set(cle, BROUILLON_VIDE);
  notifier();
  await effacerBrouillon(cle);
}
