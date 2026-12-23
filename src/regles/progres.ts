// Page Progrès (PRD, section 11 ; choix de Curtis, 04/12). Fonctions pures, testées.
//
// - Uniquement des données réellement enregistrées : rien n'est estimé ni complété.
// - Régularité : open gym faits sur prévus, semaine par semaine. Les prévus viennent du programme
//   qui était en vigueur cette semaine-là (les anciens programmes restent au casier). Pour un membre
//   du groupe (plus tard, en public), son programme est privé : on n'aura que les faits, d'où
//   « prevus: null ».
// - Charges : pour chaque mouvement noté, le poids le plus lourd de chaque séance, en courbe.
// - Deux records (Curtis, 04/12) : « le plus lourd » (le poids le plus lourd noté sur un tour, même si
//   toutes les reps n'ont pas été faites) et « série complète » (le plus lourd avec toutes les reps).
//   Le nombre de reps n'est pas noté dans l'app : « le plus lourd » ne veut donc pas dire « 1 rep ».
// - Ordre des mouvements : le dernier fait d'abord. Un mouvement fait seulement au poids du corps
//   s'affiche sans courbe ni record.
// - Les règles n'importent que des types (elles tournent aussi telles quelles dans les tests du Mac).
import type { Charge } from './charges';

const FORMAT_JOUR = /^\d{4}-\d{2}-\d{2}$/;
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const SEMAINES_AFFICHEES = 8;

function versDate(jour: string): Date {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j));
}

function ajouterJours(jour: string, n: number): string {
  const d = versDate(jour);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function lundiDe(jour: string): string {
  return ajouterJours(jour, -((versDate(jour).getUTCDay() + 6) % 7));
}

// « 30 nov. », « 1er déc. »
export function jourCourt(jour: string): string {
  if (!FORMAT_JOUR.test(jour)) return jour;
  const d = versDate(jour);
  const n = d.getUTCDate();
  return `${n === 1 ? '1er' : n} ${MOIS_COURTS[d.getUTCMonth()]}`;
}

// « 12 kg », « 12,5 kg » (insécable : jamais « 12 » en fin de ligne et « kg » au début de la suivante).
export function kgEnClair(kg: number): string {
  return `${String(kg).replace('.', ',')} kg`;
}

// ───────────── Régularité ─────────────

// Ce que la page lit au casier : mes programmes (même anciens) et leurs open gym prévus.
export type ProgrammeVu = { id: string; du: string; au: string; prepareLe: string };
export type OpenGymPrevu = { programme: string; id: string; jour: string };
export type SeanceNotee = { seanceId: string; faite: boolean; date: string; noteeLe: string };

export type SemaineRegularite = {
  lundi: string;
  faits: number;
  prevus: number | null; // null : inconnu (programme privé d'un autre membre du groupe)
  enCours: boolean;
};

// Le programme en vigueur la semaine du lundi donné : le plus récemment préparé parmi ceux qui la
// couvrent. Chaque dimanche, une nouvelle feuille de 4 semaines remplace la précédente.
export function programmeEnVigueur(programmes: readonly ProgrammeVu[], lundi: string): ProgrammeVu | undefined {
  let retenu: ProgrammeVu | undefined;
  for (const p of programmes) {
    if (p.du > lundi || p.au < lundi) continue;
    if (!retenu || p.prepareLe > retenu.prepareLe) retenu = p;
  }
  return retenu;
}

// La dernière note de chaque séance (une séance se valide une fois ; si une note a été refaite, la
// plus récente l'emporte).
function dernieresNotes<T extends { seanceId: string; noteeLe: string }>(notes: readonly T[]): Map<string, T> {
  const parSeance = new Map<string, T>();
  for (const n of notes) {
    const deja = parSeance.get(n.seanceId);
    if (!deja || n.noteeLe >= deja.noteeLe) parSeance.set(n.seanceId, n);
  }
  return parSeance;
}

// Les dernières semaines (la semaine en cours comprise), sans remonter avant le premier programme :
// avant lui, l'app n'existait pas, ce ne sont pas des semaines « à zéro ».
export function regularite(
  programmes: readonly ProgrammeVu[],
  openGyms: readonly OpenGymPrevu[],
  notes: readonly SeanceNotee[],
  aujourdhui: string,
  nombre = SEMAINES_AFFICHEES,
): SemaineRegularite[] {
  if (programmes.length === 0 || !FORMAT_JOUR.test(aujourdhui)) return [];
  const premier = programmes.reduce((min, p) => (p.du < min ? p.du : min), programmes[0].du);
  const cetteSemaine = lundiDe(aujourdhui);
  const faites = dernieresNotes(notes);
  const semaines: SemaineRegularite[] = [];
  for (let i = nombre - 1; i >= 0; i--) {
    const lundi = ajouterJours(cetteSemaine, -7 * i);
    if (lundi < lundiDe(premier)) continue;
    const dimanche = ajouterJours(lundi, 6);
    const p = programmeEnVigueur(programmes, lundi);
    const prevus = p ? openGyms.filter((o) => o.programme === p.id && o.jour >= lundi && o.jour <= dimanche) : [];
    semaines.push({
      lundi,
      faits: prevus.filter((o) => faites.get(o.id)?.faite === true).length,
      prevus: prevus.length,
      enCours: lundi === cetteSemaine,
    });
  }
  return semaines;
}

// Porte ouverte (groupes, plus tard) : la régularité d'un membre à partir de ce qu'il partage, ses
// open gym faits seulement (jours), sans ses prévus.
export function regulariteFaitsSeulement(joursFaits: readonly string[], aujourdhui: string, nombre = SEMAINES_AFFICHEES): SemaineRegularite[] {
  if (!FORMAT_JOUR.test(aujourdhui)) return [];
  const cetteSemaine = lundiDe(aujourdhui);
  const semaines: SemaineRegularite[] = [];
  for (let i = nombre - 1; i >= 0; i--) {
    const lundi = ajouterJours(cetteSemaine, -7 * i);
    const dimanche = ajouterJours(lundi, 6);
    semaines.push({
      lundi,
      faits: joursFaits.filter((j) => FORMAT_JOUR.test(j) && j >= lundi && j <= dimanche).length,
      prevus: null,
      enCours: lundi === cetteSemaine,
    });
  }
  return semaines;
}

// « 2 sur 2 », « 1 sur 2 », « 0 sur 2 » ; « 2 » si les prévus sont inconnus ; « rien de prévu ».
export function semaineEnClair(s: Pick<SemaineRegularite, 'faits' | 'prevus'>): string {
  if (s.prevus === null) return String(s.faits);
  if (s.prevus === 0) return 'rien de prévu';
  return `${s.faits} sur ${s.prevus}`;
}

// Le grand chiffre : les open gym faits sur ceux prévus. La semaine en cours ne compte que pour ce qui est déjà fait :
// ce qu'il reste à faire n'est pas un manque. `depuis` : le lundi de départ, ou null quand il n'y a encore que cette semaine.
export function bilanOpenGym(semaines: readonly SemaineRegularite[]): { faits: number; prevus: number; depuis: string | null } | null {
  const connues = semaines.filter((s) => s.prevus !== null);
  const finies = connues.filter((s) => !s.enCours);
  const enCours = connues.find((s) => s.enCours);
  const prevusFinis = finies.reduce((n, s) => n + (s.prevus ?? 0), 0);
  if (prevusFinis === 0) return enCours && enCours.prevus ? { faits: enCours.faits, prevus: enCours.prevus, depuis: null } : null;
  const enPlus = enCours?.faits ?? 0;
  return { faits: finies.reduce((n, s) => n + s.faits, enPlus), prevus: prevusFinis + enPlus, depuis: finies[0].lundi };
}

// ───────────── Charges et records ─────────────

export type SeanceAvecCharges = SeanceNotee & { charges?: readonly Charge[] };

export type PointCharge = {
  jour: string;
  plusLourd: number | null; // le tour le plus lourd noté ; null : poids du corps seulement
  toutFait: boolean; // toutes les reps sur tous les tours notés
};

export type Meilleur = { kg: number; jour: string };

export type Mouvement = {
  cle: string;
  nom: string;
  points: PointCharge[]; // une séance par point, de la plus ancienne à la plus récente
  dernierJour: string;
  plusLourd: Meilleur | null;
  serieComplete: Meilleur | null; // le plus lourd avec toutes les reps
  poidsDuCorps: boolean; // aucun kg jamais noté
};

// Le même mouvement d'une séance à l'autre : la même fiche de la bibliothèque, sinon le même nom.
export function cleMouvement(c: Pick<Charge, 'numero' | 'nom'>): string {
  return c.numero !== null && Number.isFinite(c.numero) ? `fiche-${c.numero}` : `nom-${c.nom.trim().toLocaleLowerCase('fr')}`;
}

function meilleur(actuel: Meilleur | null, kg: number | null, jour: string): Meilleur | null {
  if (kg === null) return actuel;
  // À poids égal, la première fois reste le record (c'est là qu'il a été établi).
  if (!actuel || kg > actuel.kg || (kg === actuel.kg && jour < actuel.jour)) return { kg, jour };
  return actuel;
}

export function mouvements(seances: readonly SeanceAvecCharges[]): Mouvement[] {
  const parCle = new Map<string, Mouvement & { noteDuNom: string }>();
  for (const s of dernieresNotes(seances).values()) {
    if (!s.faite || !FORMAT_JOUR.test(s.date)) continue;
    for (const c of s.charges ?? []) {
      if (!c.series || c.series.length === 0) continue;
      const poids = c.series.map((x) => x.poids_kg).filter((p): p is number => p !== null);
      const complets = c.series.filter((x) => x.tout_fait && x.poids_kg !== null).map((x) => x.poids_kg as number);
      const point: PointCharge = {
        jour: s.date,
        plusLourd: poids.length > 0 ? Math.max(...poids) : null,
        toutFait: c.series.every((x) => x.tout_fait),
      };
      const cle = cleMouvement(c);
      const m = parCle.get(cle) ?? {
        cle,
        nom: c.nom,
        noteDuNom: s.noteeLe,
        points: [],
        dernierJour: s.date,
        plusLourd: null,
        serieComplete: null,
        poidsDuCorps: true,
      };
      // Le nom le plus récent (une fiche peut avoir été renommée).
      if (s.noteeLe >= m.noteDuNom) {
        m.nom = c.nom;
        m.noteDuNom = s.noteeLe;
      }
      m.points.push(point);
      if (s.date > m.dernierJour) m.dernierJour = s.date;
      m.plusLourd = meilleur(m.plusLourd, point.plusLourd, s.date);
      m.serieComplete = meilleur(m.serieComplete, complets.length > 0 ? Math.max(...complets) : null, s.date);
      if (point.plusLourd !== null) m.poidsDuCorps = false;
      parCle.set(cle, m);
    }
  }
  return [...parCle.values()]
    .map((m) => ({
      cle: m.cle,
      nom: m.nom,
      points: [...m.points].sort((a, b) => a.jour.localeCompare(b.jour)),
      dernierJour: m.dernierJour,
      plusLourd: m.plusLourd,
      serieComplete: m.serieComplete,
      poidsDuCorps: m.poidsDuCorps,
    }))
    .sort((a, b) => b.dernierJour.localeCompare(a.dernierJour) || a.nom.localeCompare(b.nom, 'fr'));
}

// Combien de fois un poids a dépassé tous les précédents, tous mouvements confondus (statues de l'Équipe).
export function nombreDeRecords(liste: readonly Pick<Mouvement, 'points'>[]): number {
  let n = 0;
  for (const { points } of liste) {
    let mieux: number | null = null;
    for (const { plusLourd } of points) {
      if (plusLourd === null) continue;
      if (mieux !== null && plusLourd > mieux) n++;
      mieux = Math.max(mieux ?? 0, plusLourd);
    }
  }
  return n;
}

// Le premier poids noté, quand le record l'a dépassé depuis : « 10 kg le 22 nov. », puis 16 kg. Sinon null.
export function departBattu(m: Pick<Mouvement, 'points' | 'plusLourd'>): Meilleur | null {
  const premier = m.points.find((p) => p.plusLourd !== null);
  if (!premier || premier.plusLourd === null || !m.plusLourd || m.plusLourd.kg <= premier.plusLourd) return null;
  return { kg: premier.plusLourd, jour: premier.jour };
}

// Ce qui change d'une séance à l'autre, sous le grand poids : « 2 kg de plus, toutes les répétitions ».
export function evolution(points: readonly { plusLourd: number; toutFait: boolean }[], i: number): string {
  const ecart = i === 0 ? 0 : Math.round((points[i].plusLourd - points[i - 1].plusLourd) * 100) / 100;
  const change = i === 0 ? (points.length > 1 ? 'tu démarrais' : null) : ecart === 0 ? 'même poids' : `${kgEnClair(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'}`;
  return [change, points[i].toutFait ? 'toutes les répétitions' : 'pas toutes les répétitions'].filter(Boolean).join(', ');
}

// Sous le nom du mouvement : « 3 séances · dernière le 3 déc. » ; « Poids du corps · 2 séances ».
export function detailMouvement(m: Pick<Mouvement, 'points' | 'dernierJour' | 'poidsDuCorps'>): string {
  const n = m.points.length;
  const seances = `${n} séance${n > 1 ? 's' : ''}`;
  if (m.poidsDuCorps) return `Poids du corps · ${seances}`;
  return n === 1 ? `1 séance · le ${jourCourt(m.dernierJour)}` : `${seances} · dernière le ${jourCourt(m.dernierJour)}`;
}

// ───────────── Liste courte et recherche (Curtis, 04/12 : « si on a 140 exercices ») ─────────────

// Au-delà de 10 mouvements, un champ de recherche apparaît en haut de la liste.
export const SEUIL_RECHERCHE = 10;

// Sans tenir compte des accents ni des majuscules (même logique que la bibliothèque).
function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function chercherMouvements<M extends Pick<Mouvement, 'nom'>>(liste: readonly M[], saisie: string): M[] {
  const mots = normaliser(saisie).split(' ').filter(Boolean);
  if (mots.length === 0) return [...liste];
  return liste.filter((m) => {
    const nom = normaliser(m.nom);
    return mots.every((mot) => nom.includes(mot));
  });
}

// Sur la ligne de la liste : le record le plus lourd, sinon « Poids du corps ».
export function recordEnClair(m: Pick<Mouvement, 'plusLourd'>): string {
  return m.plusLourd ? kgEnClair(m.plusLourd.kg) : 'Poids du corps';
}

// ───────────── Ce qui arrive du casier (ou de la poche) ─────────────

export type HistoriqueOpenGym = { programmes: ProgrammeVu[]; openGyms: OpenGymPrevu[] };

// On ne garde que ce qui a la bonne forme : une ligne abîmée est ignorée, jamais devinée.
export function historiqueLu(valeur: unknown): HistoriqueOpenGym {
  const brut = (typeof valeur === 'object' && valeur !== null ? valeur : {}) as { programmes?: unknown; openGyms?: unknown };
  const texte = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
  const programmes = (Array.isArray(brut.programmes) ? brut.programmes : []).filter(
    (p): p is ProgrammeVu => texte(p?.id) && FORMAT_JOUR.test(p?.du) && FORMAT_JOUR.test(p?.au) && texte(p?.prepareLe),
  );
  const openGyms = (Array.isArray(brut.openGyms) ? brut.openGyms : []).filter(
    (o): o is OpenGymPrevu => texte(o?.programme) && texte(o?.id) && FORMAT_JOUR.test(o?.jour),
  );
  return { programmes, openGyms };
}
