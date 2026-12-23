// Ce qui part dans le casier commun, et ce que l'autre profil a le droit de voir (PRD, section 9).
// Fonctions pures : la règle de confidentialité est écrite ici une seule fois, et testée.
//
//   séance faite (privée)  : tout, y compris la raison d'une absence, le ressenti, les problèmes,
//                            les charges notées, la durée, la distance et les notes libres ;
//   vitrine Duo (partagée) : faite ou non, jour, type, durée, bien passée. RIEN d'autre.
import type { Charge } from './charges';
import type { Probleme, RaisonNonFaite, Ressenti, Validation } from './validation';

// Une validation telle qu'elle est gardée sur l'iPhone : un identifiant créé sur place (pour qu'un
// envoi en double ne crée jamais de doublon), le moment exact, et ce que la séance dit d'elle-même.
export type Enregistrement = Validation & {
  id: string;
  noteeLe: string; // date et heure ISO de la validation
  type?: string; // type de séance, seulement s'il est connu
  dureeMin?: number; // durée mesurée (« Ouvrir ma séance » → « Terminer »), seulement si elle est connue
  charges?: readonly Charge[]; // charges notées pendant la séance (privées)
  distanceKm?: number; // distance courue (privée)
  notes?: string; // notes libres (privées)
};

// Colonnes de la table privée « seances_faites ». Le propriétaire n'est pas envoyé : la base le
// déduit du compte connecté (impossible d'écrire au nom de l'autre).
export type LigneSeance = {
  id: string;
  seance_id: string;
  jour: string;
  faite: boolean;
  raison: RaisonNonFaite | null;
  ressenti: Ressenti | null;
  bien_passee: boolean | null;
  problemes: Probleme[];
  notee_le: string;
  charges: Charge[];
  duree_min: number | null;
  distance_km: number | null;
  notes: string | null;
};

// Colonnes de la vitrine partagée « duo ».
export type LigneDuo = {
  id: string;
  jour: string;
  faite: boolean;
  type: string | null;
  duree_min: number | null;
  bien_passee: boolean | null;
  notee_le: string;
};

export function versLigneSeance(e: Enregistrement): LigneSeance {
  return {
    id: e.id,
    seance_id: e.seanceId,
    jour: e.date,
    faite: e.faite,
    raison: e.faite ? null : (e.raison ?? null),
    ressenti: e.faite ? (e.ressenti ?? null) : null,
    bien_passee: e.faite ? (e.bienPassee ?? null) : null,
    problemes: e.faite && e.bienPassee === false ? [...(e.problemes ?? [])] : [],
    notee_le: e.noteeLe,
    // Pas faite : ni charge ni durée, même si l'écran en avait gardé.
    charges: e.faite ? [...(e.charges ?? [])] : [],
    duree_min: e.faite ? (e.dureeMin ?? null) : null,
    distance_km: e.faite ? (e.distanceKm ?? null) : null,
    notes: e.notes ?? null,
  };
}

// Volontairement construite champ par champ : aucune donnée privée ne peut s'y glisser par erreur.
export function versLigneDuo(e: Enregistrement): LigneDuo {
  return {
    id: e.id,
    jour: e.date,
    faite: e.faite,
    type: e.type ?? null,
    duree_min: e.faite ? (e.dureeMin ?? null) : null,
    bien_passee: e.faite ? (e.bienPassee ?? null) : null,
    notee_le: e.noteeLe,
  };
}

// Dans l'autre sens : une ligne reçue du casier (ses propres séances, sur un autre iPhone).
export function depuisLigneSeance(l: LigneSeance): Enregistrement {
  const base = { id: l.id, seanceId: l.seance_id, date: l.jour, noteeLe: l.notee_le, ...(l.notes ? { notes: l.notes } : {}) };
  if (!l.faite) return { ...base, faite: false, raison: l.raison ?? undefined };
  return {
    ...base,
    faite: true,
    // Seulement si la séance en a : une séance sans charge revient exactement comme elle est partie.
    ...(chargesLues(l.charges).length > 0 ? { charges: chargesLues(l.charges) } : {}),
    ...(l.duree_min ? { dureeMin: l.duree_min } : {}),
    ...(l.distance_km ? { distanceKm: Number(l.distance_km) } : {}),
    ressenti: l.ressenti ?? undefined,
    bienPassee: l.bien_passee ?? undefined,
    problemes: l.bien_passee === false ? l.problemes : undefined,
  };
}

// Les charges reçues du casier : on ne garde que ce qui a la forme d'aujourd'hui (un poids par
// tour). La base vérifie déjà tout ; ceci au cas où. (Pas d'import de « charges » à l'exécution :
// les tests chargent ce fichier tel quel.)
function chargesLues(valeur: unknown): Charge[] {
  if (!Array.isArray(valeur)) return [];
  return valeur.filter(
    (c): c is Charge =>
      typeof c === 'object' &&
      c !== null &&
      typeof (c as Charge).exercice_id === 'string' &&
      Array.isArray((c as Charge).series) &&
      (c as Charge).series.length > 0 &&
      (c as Charge).series.every((x) => typeof x === 'object' && x !== null && typeof x.tout_fait === 'boolean'),
  );
}
