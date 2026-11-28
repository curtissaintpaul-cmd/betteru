// La poche de l'iPhone (PRD, section 13 : « séance enregistrée sur place, envoyée au retour du réseau »).
//
// Une petite base SQLite sur l'iPhone. Chaque validation y est écrite D'ABORD, avec deux cases :
// « séance envoyée » et « vitrine envoyée ». Tant qu'une case n'est pas cochée, la validation est
// dans la file d'envoi. Une ligne n'est jamais modifiée ni effacée, seules ces cases changent.
import * as SQLite from 'expo-sqlite';

import type { Enregistrement } from '../regles/partage';
import type { Probleme, RaisonNonFaite, Ressenti } from '../regles/validation';

export type EnAttente = Enregistrement & { seanceEnvoyee: boolean; duoEnvoye: boolean };

type Ligne = {
  id: string;
  seance_id: string;
  jour: string;
  faite: number;
  raison: string | null;
  ressenti: string | null;
  bien_passee: number | null;
  problemes: string;
  notee_le: string;
  type: string | null;
  duree_min: number | null;
  seance_envoyee: number;
  duo_envoye: number;
};

const STRUCTURE = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS validations (
  id              TEXT PRIMARY KEY NOT NULL,
  proprietaire    TEXT NOT NULL,             -- identifiant du compte dans le casier
  seance_id       TEXT NOT NULL,
  jour            TEXT NOT NULL,             -- AAAA-MM-JJ
  faite           INTEGER NOT NULL,
  raison          TEXT,
  ressenti        TEXT,
  bien_passee     INTEGER,
  problemes       TEXT NOT NULL DEFAULT '[]',
  notee_le        TEXT NOT NULL,
  type            TEXT,
  duree_min       INTEGER,
  seance_envoyee  INTEGER NOT NULL DEFAULT 0,
  duo_envoye      INTEGER NOT NULL DEFAULT 0,
  derniere_erreur TEXT
);
CREATE INDEX IF NOT EXISTS validations_proprietaire ON validations (proprietaire, jour);
-- Dernière bibliothèque reçue du casier, par profil (ce que la base a accepté de lui envoyer).
-- Remplacée en entier à chaque réception : c'est une copie de référence, pas un enregistrement.
CREATE TABLE IF NOT EXISTS bibliotheque (
  proprietaire TEXT PRIMARY KEY NOT NULL,
  contenu      TEXT NOT NULL,                -- JSON : exercices et prudences
  recue_le     TEXT NOT NULL
);
`;

let ouverture: Promise<SQLite.SQLiteDatabase> | undefined;

function base(): Promise<SQLite.SQLiteDatabase> {
  ouverture ??= (async () => {
    const db = await SQLite.openDatabaseAsync('betteru.db');
    await db.execAsync(STRUCTURE);
    return db;
  })().catch((erreur: unknown) => {
    ouverture = undefined; // on retentera à la prochaine demande
    throw erreur;
  });
  return ouverture;
}

function depuisLigne(l: Ligne): EnAttente {
  const problemes = JSON.parse(l.problemes) as Probleme[];
  return {
    id: l.id,
    seanceId: l.seance_id,
    date: l.jour,
    faite: l.faite === 1,
    raison: (l.raison ?? undefined) as RaisonNonFaite | undefined,
    ressenti: (l.ressenti ?? undefined) as Ressenti | undefined,
    bienPassee: l.bien_passee === null ? undefined : l.bien_passee === 1,
    problemes: problemes.length > 0 ? problemes : undefined,
    noteeLe: l.notee_le,
    type: l.type ?? undefined,
    dureeMin: l.duree_min ?? undefined,
    seanceEnvoyee: l.seance_envoyee === 1,
    duoEnvoye: l.duo_envoye === 1,
  };
}

// « dejaEnvoyee » : la ligne vient du casier lui-même (rapatriée), rien à renvoyer.
// INSERT OR IGNORE : si l'identifiant existe déjà, la ligne gardée n'est pas touchée.
export async function ranger(proprietaire: string, e: Enregistrement, dejaEnvoyee = false): Promise<void> {
  const db = await base();
  await db.runAsync(
    `INSERT OR IGNORE INTO validations
       (id, proprietaire, seance_id, jour, faite, raison, ressenti, bien_passee, problemes, notee_le, type, duree_min, seance_envoyee, duo_envoye)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    e.id,
    proprietaire,
    e.seanceId,
    e.date,
    e.faite ? 1 : 0,
    e.raison ?? null,
    e.ressenti ?? null,
    e.bienPassee === undefined ? null : e.bienPassee ? 1 : 0,
    JSON.stringify(e.problemes ?? []),
    e.noteeLe,
    e.type ?? null,
    e.dureeMin ?? null,
    dejaEnvoyee ? 1 : 0,
    dejaEnvoyee ? 1 : 0,
  );
}

export async function lire(proprietaire: string): Promise<EnAttente[]> {
  const db = await base();
  const lignes = await db.getAllAsync<Ligne>(
    'SELECT * FROM validations WHERE proprietaire = ? ORDER BY notee_le',
    proprietaire,
  );
  return lignes.map(depuisLigne);
}

export async function fileDEnvoi(proprietaire: string): Promise<EnAttente[]> {
  const db = await base();
  const lignes = await db.getAllAsync<Ligne>(
    'SELECT * FROM validations WHERE proprietaire = ? AND (seance_envoyee = 0 OR duo_envoye = 0) ORDER BY notee_le',
    proprietaire,
  );
  return lignes.map(depuisLigne);
}

export async function cocherEnvoi(id: string, quoi: 'seance' | 'duo'): Promise<void> {
  const db = await base();
  const colonne = quoi === 'seance' ? 'seance_envoyee' : 'duo_envoye';
  await db.runAsync(`UPDATE validations SET ${colonne} = 1, derniere_erreur = NULL WHERE id = ?`, id);
}

export async function noterErreur(id: string, message: string): Promise<void> {
  const db = await base();
  await db.runAsync('UPDATE validations SET derniere_erreur = ? WHERE id = ?', message.slice(0, 300), id);
}

// ───────────── Bibliothèque gardée sur l'iPhone (pour marcher sans réseau) ─────────────

export type BibliothequeGardee = { contenu: string; recueLe: string };

export async function lireBibliotheque(proprietaire: string): Promise<BibliothequeGardee | null> {
  const db = await base();
  const ligne = await db.getFirstAsync<{ contenu: string; recue_le: string }>(
    'SELECT contenu, recue_le FROM bibliotheque WHERE proprietaire = ?',
    proprietaire,
  );
  return ligne ? { contenu: ligne.contenu, recueLe: ligne.recue_le } : null;
}

export async function rangerBibliotheque(proprietaire: string, contenu: string, recueLe: string): Promise<void> {
  const db = await base();
  await db.runAsync(
    'INSERT OR REPLACE INTO bibliotheque (proprietaire, contenu, recue_le) VALUES (?, ?, ?)',
    proprietaire,
    contenu,
    recueLe,
  );
}
