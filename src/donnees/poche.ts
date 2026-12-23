// La poche de l'iPhone (PRD, section 13 : « séance enregistrée sur place, envoyée au retour du réseau »).
//
// Une petite base SQLite sur l'iPhone. Chaque validation y est écrite D'ABORD, avec deux cases :
// « séance envoyée » et « vitrine envoyée ». Tant qu'une case n'est pas cochée, la validation est
// dans la file d'envoi. Une ligne n'est jamais modifiée ni effacée, seules ces cases changent.
import * as SQLite from 'expo-sqlite';

import { chargesLues } from '../regles/charges';
import { formeValide, type FormeDuJour } from '../regles/forme';
import type { Enregistrement } from '../regles/partage';
import type { Activite, Encouragement } from '../regles/duo';
import type { Deplacement } from '../regles/programme';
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
  charges: string | null;
  distance_km: number | null;
  notes: string | null;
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
  charges         TEXT NOT NULL DEFAULT '[]', -- JSON : charges notées pendant la séance
  seance_envoyee  INTEGER NOT NULL DEFAULT 0,
  duo_envoye      INTEGER NOT NULL DEFAULT 0,
  derniere_erreur TEXT,
  distance_km     REAL,
  notes           TEXT
);
CREATE INDEX IF NOT EXISTS validations_proprietaire ON validations (proprietaire, jour);
-- Dernière bibliothèque reçue du casier, par profil (ce que la base a accepté de lui envoyer).
-- Remplacée en entier à chaque réception : c'est une copie de référence, pas un enregistrement.
CREATE TABLE IF NOT EXISTS bibliotheque (
  proprietaire TEXT PRIMARY KEY NOT NULL,
  contenu      TEXT NOT NULL,                -- JSON : exercices et prudences
  recue_le     TEXT NOT NULL
);
-- Séance en cours (cases cochées, charges notées, heure de début) : si Expo Go se ferme en pleine
-- séance, on la retrouve. Effacée à la validation.
CREATE TABLE IF NOT EXISTS brouillons (
  cle        TEXT PRIMARY KEY NOT NULL,      -- compte | séance | jour
  contenu    TEXT NOT NULL,
  mis_a_jour TEXT NOT NULL
);
-- Réglages de cet iPhone, par profil (rappel du matin…). Valeur JSON.
CREATE TABLE IF NOT EXISTS reglages (
  cle    TEXT PRIMARY KEY NOT NULL,          -- « rappel|<compte> »
  valeur TEXT NOT NULL
);
-- Formes du jour (privées). On ajoute, on ne modifie pas : la plus récente du jour fait foi.
CREATE TABLE IF NOT EXISTS formes (
  id           TEXT PRIMARY KEY NOT NULL,
  proprietaire TEXT NOT NULL,
  jour         TEXT NOT NULL,                -- AAAA-MM-JJ
  contenu      TEXT NOT NULL,                -- JSON : la forme complète
  notee_le     TEXT NOT NULL,
  envoyee      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS formes_proprietaire ON formes (proprietaire, jour);
-- Open gym déplacés (écran Semaine). On ajoute, on ne modifie pas : le plus récent par séance fait foi.
CREATE TABLE IF NOT EXISTS deplacements (
  id           TEXT PRIMARY KEY NOT NULL,
  proprietaire TEXT NOT NULL,
  seance_id    TEXT NOT NULL,
  vers         TEXT NOT NULL,                -- AAAA-MM-JJ, le jour choisi
  note_le      TEXT NOT NULL,
  envoye       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS deplacements_proprietaire ON deplacements (proprietaire, note_le);
-- Encouragements du Duo (envoyés depuis cet iPhone, et reçus) : « envoye » = arrivé au casier.
CREATE TABLE IF NOT EXISTS encouragements (
  id           TEXT PRIMARY KEY NOT NULL,
  proprietaire TEXT NOT NULL,                -- le compte connecté qui l'a rangé ici
  de           TEXT NOT NULL,
  pour         TEXT NOT NULL,
  texte        TEXT NOT NULL,
  envoye_le    TEXT NOT NULL,
  envoye       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS encouragements_proprietaire ON encouragements (proprietaire, envoye_le);
-- Dernière vitrine Duo reçue (les deux profils), par compte connecté. Remplacée en entier.
CREATE TABLE IF NOT EXISTS vitrine (
  proprietaire TEXT PRIMARY KEY NOT NULL,
  contenu      TEXT NOT NULL,                -- JSON : lignes de la vitrine
  recue_le     TEXT NOT NULL
);
-- Dernier programme de 4 semaines reçu du casier, par profil. Remplacé en entier à chaque réception.
CREATE TABLE IF NOT EXISTS programme (
  proprietaire TEXT PRIMARY KEY NOT NULL,
  contenu      TEXT NOT NULL,                -- JSON : le programme et ses séances prévues
  recu_le      TEXT NOT NULL
);
`;

let ouverture: Promise<SQLite.SQLiteDatabase> | undefined;

function base(): Promise<SQLite.SQLiteDatabase> {
  ouverture ??= (async () => {
    const db = await SQLite.openDatabaseAsync('betteru.db');
    await db.execAsync(STRUCTURE);
    // iPhone qui avait déjà la poche avant les charges (28/11) : on ajoute la colonne, rien n'est effacé.
    const colonnes = await db.getAllAsync<{ name: string }>('PRAGMA table_info(validations)');
    if (!colonnes.some((c) => c.name === 'charges')) {
      await db.execAsync("ALTER TABLE validations ADD COLUMN charges TEXT NOT NULL DEFAULT '[]'");
    }
    // De même avant la distance et les notes (23/12).
    if (!colonnes.some((c) => c.name === 'distance_km')) await db.execAsync('ALTER TABLE validations ADD COLUMN distance_km REAL');
    if (!colonnes.some((c) => c.name === 'notes')) await db.execAsync('ALTER TABLE validations ADD COLUMN notes TEXT');
    return db;
  })().catch((erreur: unknown) => {
    ouverture = undefined; // on retentera à la prochaine demande
    throw erreur;
  });
  return ouverture;
}

function depuisLigne(l: Ligne): EnAttente {
  const problemes = JSON.parse(l.problemes) as Probleme[];
  const charges = chargesLues(JSON.parse(l.charges ?? '[]'));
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
    ...(charges.length > 0 ? { charges } : {}),
    distanceKm: l.distance_km ?? undefined,
    notes: l.notes ?? undefined,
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
       (id, proprietaire, seance_id, jour, faite, raison, ressenti, bien_passee, problemes, notee_le, type, duree_min, charges, distance_km, notes, seance_envoyee, duo_envoye)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    JSON.stringify(e.faite ? (e.charges ?? []) : []),
    e.distanceKm ?? null,
    e.notes ?? null,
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

export type BibliothequeGardee = { contenu: string; recueLe: string }; // aussi utilisé pour le programme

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

// ───────────── Programme gardé sur l'iPhone (pour marcher sans réseau) ─────────────

export async function lireProgramme(proprietaire: string): Promise<BibliothequeGardee | null> {
  const db = await base();
  const ligne = await db.getFirstAsync<{ contenu: string; recu_le: string }>(
    'SELECT contenu, recu_le FROM programme WHERE proprietaire = ?',
    proprietaire,
  );
  return ligne ? { contenu: ligne.contenu, recueLe: ligne.recu_le } : null;
}

export async function rangerProgramme(proprietaire: string, contenu: string, recuLe: string): Promise<void> {
  const db = await base();
  await db.runAsync(
    'INSERT OR REPLACE INTO programme (proprietaire, contenu, recu_le) VALUES (?, ?, ?)',
    proprietaire,
    contenu,
    recuLe,
  );
}

// ───────────── Brouillon de la séance en cours ─────────────

export async function lireBrouillon(cle: string): Promise<string | null> {
  const db = await base();
  const ligne = await db.getFirstAsync<{ contenu: string }>('SELECT contenu FROM brouillons WHERE cle = ?', cle);
  return ligne?.contenu ?? null;
}

export async function rangerBrouillon(cle: string, contenu: string): Promise<void> {
  const db = await base();
  await db.runAsync('INSERT OR REPLACE INTO brouillons (cle, contenu, mis_a_jour) VALUES (?, ?, ?)', cle, contenu, new Date().toISOString());
}

export async function effacerBrouillon(cle: string): Promise<void> {
  const db = await base();
  await db.runAsync('DELETE FROM brouillons WHERE cle = ?', cle);
}

// ───────────── Forme du jour (privée) ─────────────

export async function rangerForme(proprietaire: string, f: FormeDuJour): Promise<void> {
  const db = await base();
  await db.runAsync(
    'INSERT OR IGNORE INTO formes (id, proprietaire, jour, contenu, notee_le, envoyee) VALUES (?, ?, ?, ?, ?, 0)',
    f.id,
    proprietaire,
    f.jour,
    JSON.stringify(f),
    f.noteeLe,
  );
}

// La plus récente du jour (une forme corrigée dans la journée remplace la précédente).
export async function lireForme(proprietaire: string, jour: string): Promise<FormeDuJour | null> {
  const db = await base();
  const ligne = await db.getFirstAsync<{ contenu: string }>(
    'SELECT contenu FROM formes WHERE proprietaire = ? AND jour = ? ORDER BY notee_le DESC LIMIT 1',
    proprietaire,
    jour,
  );
  if (!ligne) return null;
  try {
    const f = JSON.parse(ligne.contenu) as unknown;
    return formeValide(f) ? f : null;
  } catch {
    return null;
  }
}

export async function formesAEnvoyer(proprietaire: string): Promise<FormeDuJour[]> {
  const db = await base();
  const lignes = await db.getAllAsync<{ contenu: string }>(
    'SELECT contenu FROM formes WHERE proprietaire = ? AND envoyee = 0 ORDER BY notee_le',
    proprietaire,
  );
  return lignes.map((l) => JSON.parse(l.contenu) as unknown).filter(formeValide);
}

export async function cocherFormeEnvoyee(id: string): Promise<void> {
  const db = await base();
  await db.runAsync('UPDATE formes SET envoyee = 1 WHERE id = ?', id);
}

// ───────────── Open gym déplacés ─────────────

type LigneDeplacement = { id: string; seance_id: string; vers: string; note_le: string };
const versDeplacement = (l: LigneDeplacement): Deplacement => ({ id: l.id, seanceId: l.seance_id, vers: l.vers, noteLe: l.note_le });

// « dejaEnvoye » : rapatrié du casier (autre iPhone, réinstallation), rien à renvoyer.
export async function rangerDeplacement(proprietaire: string, d: Deplacement, dejaEnvoye = false): Promise<void> {
  const db = await base();
  await db.runAsync(
    'INSERT OR IGNORE INTO deplacements (id, proprietaire, seance_id, vers, note_le, envoye) VALUES (?, ?, ?, ?, ?, ?)',
    d.id,
    proprietaire,
    d.seanceId,
    d.vers,
    d.noteLe,
    dejaEnvoye ? 1 : 0,
  );
}

export async function lireDeplacements(proprietaire: string, aEnvoyerSeulement = false): Promise<Deplacement[]> {
  const db = await base();
  const lignes = await db.getAllAsync<LigneDeplacement>(
    `SELECT id, seance_id, vers, note_le FROM deplacements WHERE proprietaire = ?${aEnvoyerSeulement ? ' AND envoye = 0' : ''} ORDER BY note_le`,
    proprietaire,
  );
  return lignes.map(versDeplacement);
}

export async function cocherDeplacementEnvoye(id: string): Promise<void> {
  const db = await base();
  await db.runAsync('UPDATE deplacements SET envoye = 1 WHERE id = ?', id);
}

// ───────────── Duo : encouragements et vitrine ─────────────

type LigneEncouragement = { id: string; de: string; pour: string; texte: string; envoye_le: string; envoye: number };

// « dejaEnvoye » : reçu du casier (ou rapatrié), rien à renvoyer.
export async function rangerEncouragement(proprietaire: string, e: Encouragement, dejaEnvoye: boolean): Promise<void> {
  const db = await base();
  await db.runAsync(
    'INSERT OR IGNORE INTO encouragements (id, proprietaire, de, pour, texte, envoye_le, envoye) VALUES (?, ?, ?, ?, ?, ?, ?)',
    e.id,
    proprietaire,
    e.de,
    e.pour,
    e.texte,
    e.envoyeLe,
    dejaEnvoye ? 1 : 0,
  );
  if (dejaEnvoye) await db.runAsync('UPDATE encouragements SET envoye = 1 WHERE id = ?', e.id);
}

export async function lireEncouragements(proprietaire: string, aEnvoyerSeulement = false): Promise<Encouragement[]> {
  const db = await base();
  const lignes = await db.getAllAsync<LigneEncouragement>(
    `SELECT id, de, pour, texte, envoye_le, envoye FROM encouragements WHERE proprietaire = ?${aEnvoyerSeulement ? ' AND envoye = 0' : ''} ORDER BY envoye_le`,
    proprietaire,
  );
  return lignes.map((l) => ({ id: l.id, de: l.de, pour: l.pour, texte: l.texte, envoyeLe: l.envoye_le, ...(l.envoye ? {} : { enAttente: true }) }));
}

export async function cocherEncouragementEnvoye(id: string): Promise<void> {
  const db = await base();
  await db.runAsync('UPDATE encouragements SET envoye = 1 WHERE id = ?', id);
}

export async function rangerVitrine(proprietaire: string, lignes: readonly Activite[]): Promise<void> {
  const db = await base();
  await db.runAsync('INSERT OR REPLACE INTO vitrine (proprietaire, contenu, recue_le) VALUES (?, ?, ?)', proprietaire, JSON.stringify(lignes), new Date().toISOString());
}

export async function lireVitrine(proprietaire: string): Promise<Activite[]> {
  const db = await base();
  const ligne = await db.getFirstAsync<{ contenu: string }>('SELECT contenu FROM vitrine WHERE proprietaire = ?', proprietaire);
  if (!ligne) return [];
  try {
    const contenu = JSON.parse(ligne.contenu) as unknown;
    return Array.isArray(contenu) ? (contenu as Activite[]) : [];
  } catch {
    return [];
  }
}

// ───────────── Réglages de cet iPhone ─────────────

export async function lireReglage(cle: string): Promise<string | null> {
  const db = await base();
  const ligne = await db.getFirstAsync<{ valeur: string }>('SELECT valeur FROM reglages WHERE cle = ?', cle);
  return ligne?.valeur ?? null;
}

export async function rangerReglage(cle: string, valeur: string): Promise<void> {
  const db = await base();
  await db.runAsync('INSERT OR REPLACE INTO reglages (cle, valeur) VALUES (?, ?)', cle, valeur);
}

export async function effacerReglage(cle: string): Promise<void> {
  const db = await base();
  await db.runAsync('DELETE FROM reglages WHERE cle = ?', cle);
}
