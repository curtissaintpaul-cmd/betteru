// La séance en cours, gardée sur l'iPhone : heure de début, cases cochées, charges notées tour par tour.
//
// Partagée entre l'écran de séance et le panneau de note (deux écrans, un seul brouillon), et
// rangée dans la poche à chaque changement : si Expo Go se ferme en pleine séance, on reprend là
// où on en était. Un brouillon par profil, par séance et par jour. Effacé à la validation.
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { estCharge, type Charge } from '../regles/charges';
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
};

export const BROUILLON_VIDE: Brouillon = { commenceLe: null, cochees: [], charges: {}, variantes: {}, douleurs: [], bureau: false };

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

function lireTexte(texte: string): Brouillon | null {
  try {
    const b = JSON.parse(texte) as Partial<Brouillon>;
    return {
      commenceLe: typeof b.commenceLe === 'string' ? b.commenceLe : null,
      cochees: Array.isArray(b.cochees) ? b.cochees.filter((c) => typeof c === 'string') : [],
      // Une note d'essai de l'ancienne forme (une seule par exercice, 28/11) est ignorée.
      charges:
        b.charges && typeof b.charges === 'object'
          ? Object.fromEntries(Object.entries(b.charges).filter(([, c]) => estCharge(c)))
          : {},
      variantes:
        b.variantes && typeof b.variantes === 'object'
          ? Object.fromEntries(Object.entries(b.variantes).filter(([, v]) => v === 'facile' || v === 'dure'))
          : {},
      douleurs: Array.isArray(b.douleurs) ? b.douleurs.filter((c) => typeof c === 'string') : [],
      bureau: b.bureau === true,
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
