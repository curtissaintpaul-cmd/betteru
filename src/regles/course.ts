// Le plan de course (PRD, marche 4 ; choix de Curtis, 01/12). Fonctions pures, testées.
//
// Une sortie de course arrive dans le programme avec son détail (`sortie`), écrit EN CLAIR par la
// préparation : distance, blocs, allure en min/km, zone et pulsations, mot du coach. L'app ne
// connaît aucune source (aujourd'hui un plan externe recopié le dimanche, demain un coach ou l'app
// elle-même) : elle affiche ce qu'on lui donne, pour n'importe quel coureur.
//
// Les objectifs de course (table `objectifs_course`) : nom, lieu, date ou fenêtre de dates (jour
// pas encore fixé), distance, but. Privés : chacun ne voit que les siens. Aucune donnée ici.
import type { SeancePrevue } from './programme';

// Une allure de travail, en clair : « Allure spécifique », « 5:35-5:45 », « ~180 ».
export type Rythme = { zone: string; allure: string | null; pulsations: string | null };
export type BlocSortie = { titre: string; duree: string | null; repos: string | null; rythme: Rythme | null };
export type Sortie = {
  distance_km: number | null;
  rythme: Rythme | null; // l'allure de la sortie entière (une sortie sans blocs n'a que celle-là)
  blocs: BlocSortie[];
  mot: string | null; // le mot du coach
};

export type ObjectifCourse = {
  id: string;
  nom: string;
  lieu: string | null;
  du: string; // AAAA-MM-JJ
  au: string; // = du quand le jour est fixé ; sinon la fin de la fenêtre
  distance_km: number | null; // null : distance pas encore connue
  but: string | null; // « 1h50 à 1h55, avec mon père »
  depuis: string | null; // début de la préparation (l'anneau se remplit de là jusqu'au jour J)
};

const FORMAT_JOUR = /^\d{4}-\d{2}-\d{2}$/;
const texteOuNull = (v: unknown) => v === null || typeof v === 'string';
const nombreOuNull = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v) && v > 0);

function rythmeValide(v: unknown): v is Rythme | null {
  if (v === null) return true;
  if (typeof v !== 'object' || v === undefined) return false;
  const r = v as Partial<Rythme>;
  return typeof r.zone === 'string' && r.zone.length > 0 && texteOuNull(r.allure) && texteOuNull(r.pulsations);
}

export function sortieValide(v: unknown): v is Sortie {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Partial<Sortie>;
  return (
    nombreOuNull(s.distance_km) &&
    rythmeValide(s.rythme) &&
    texteOuNull(s.mot) &&
    Array.isArray(s.blocs) &&
    s.blocs.every(
      (b: Partial<BlocSortie>) =>
        typeof b === 'object' && b !== null && typeof b.titre === 'string' && b.titre.length > 0 && texteOuNull(b.duree) && texteOuNull(b.repos) && rythmeValide(b.rythme),
    )
  );
}

export function objectifValide(v: unknown): v is ObjectifCourse {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Partial<ObjectifCourse>;
  return (
    typeof o.id === 'string' &&
    typeof o.nom === 'string' &&
    o.nom.length > 0 &&
    texteOuNull(o.lieu) &&
    typeof o.du === 'string' &&
    FORMAT_JOUR.test(o.du) &&
    typeof o.au === 'string' &&
    FORMAT_JOUR.test(o.au) &&
    o.au >= o.du &&
    nombreOuNull(o.distance_km) &&
    texteOuNull(o.but) &&
    (o.depuis === null || (typeof o.depuis === 'string' && FORMAT_JOUR.test(o.depuis)))
  );
}

// Contrôle de la préparation (scripts/programme.mjs) : seule une course a un détail, et il est bien formé.
export function controlerSorties(seances: readonly Pick<SeancePrevue, 'id' | 'nature' | 'sortie'>[]): string[] {
  const refus: string[] = [];
  for (const s of seances) {
    if (s.sortie === undefined || s.sortie === null) continue;
    if (s.nature !== 'course') refus.push(`${s.id} : seule une course a un détail de sortie.`);
    else if (!sortieValide(s.sortie)) refus.push(`${s.id} : détail de sortie mal formé.`);
  }
  return refus;
}

// La base renvoie distance_km (numeric) en texte ou en nombre selon le client : on le ramène en nombre.
export function objectifDuCasier(ligne: Record<string, unknown>): ObjectifCourse | null {
  const distance = ligne.distance_km === null || ligne.distance_km === undefined ? null : Number(ligne.distance_km);
  const o = {
    id: ligne.id,
    nom: ligne.nom,
    lieu: ligne.lieu ?? null,
    du: ligne.du,
    au: ligne.au,
    distance_km: distance,
    but: ligne.but ?? null,
    depuis: ligne.depuis ?? null,
  };
  return objectifValide(o) ? o : null;
}

function enJours(jour: string): number {
  const [a, m, j] = jour.split('-').map(Number);
  return Math.round(Date.UTC(a, m - 1, j) / 86_400_000);
}

// Les objectifs pas encore passés, du plus proche au plus lointain.
export function objectifsAVenir(liste: readonly ObjectifCourse[], aujourdhui: string): ObjectifCourse[] {
  return liste.filter((o) => o.au >= aujourdhui).sort((a, b) => (a.du === b.du ? a.nom.localeCompare(b.nom) : a.du < b.du ? -1 : 1));
}

// Jours restants jusqu'au premier jour possible ; 0 pendant la fenêtre.
export function joursAvant(o: Pick<ObjectifCourse, 'du' | 'au'>, aujourdhui: string): number {
  return Math.max(0, enJours(o.du) - enJours(aujourdhui));
}

// « Aujourd'hui », « Demain », « Dans 54 jours ». Pendant une fenêtre dont le jour n'est pas fixé : « Ces jours-ci ».
export function compteARebours(o: Pick<ObjectifCourse, 'du' | 'au'>, aujourdhui: string): string {
  const n = joursAvant(o, aujourdhui);
  if (n === 0) return o.du === o.au ? 'Aujourd’hui' : 'Ces jours-ci';
  if (n === 1) return 'Demain';
  return `Dans ${n} jours`;
}

// Part de la préparation écoulée, de 0 à 1 ; null sans date de début.
export function avancement(o: Pick<ObjectifCourse, 'du' | 'depuis'>, aujourdhui: string): number | null {
  if (!o.depuis || o.depuis >= o.du) return null;
  const total = enJours(o.du) - enJours(o.depuis);
  const fait = enJours(aujourdhui) - enJours(o.depuis);
  return Math.min(1, Math.max(0, fait / total));
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// « 24 janvier 2027 », « 11-13 juin 2027 », « 30 juin-2 juillet 2027 », « 30 déc. 2027-1er janvier 2028 ».
export function datesEnClair(o: Pick<ObjectifCourse, 'du' | 'au'>): string {
  const [a1, m1, j1] = o.du.split('-').map(Number);
  const [a2, m2, j2] = o.au.split('-').map(Number);
  const jour = (j: number) => (j === 1 ? '1er' : String(j));
  if (o.du === o.au) return `${jour(j1)} ${MOIS[m1 - 1]} ${a1}`;
  if (a1 !== a2) return `${jour(j1)} ${MOIS[m1 - 1]} ${a1}-${jour(j2)} ${MOIS[m2 - 1]} ${a2}`;
  if (m1 !== m2) return `${jour(j1)} ${MOIS[m1 - 1]}-${jour(j2)} ${MOIS[m2 - 1]} ${a1}`;
  return `${jour(j1)}-${jour(j2)} ${MOIS[m1 - 1]} ${a1}`;
}

// « 21,1 km », « 10 km ».
export function distanceEnClair(km: number): string {
  return `${String(Math.round(km * 10) / 10).replace('.', ',')} km`;
}

// « Allure spécifique · 5:35-5:45 /km · ~180 pulsations/min ». Une valeur ne se coupe jamais en fin
// de ligne : espaces insécables (« ≤ 148 ») et tiret encadré de « gluons » (« 7:00-7:20 »).
const INSECABLE = '\u00A0';
const GLUON = '\u2060';
const soude = (t: string) => t.replace(/ /g, INSECABLE).replace(/-/g, `${GLUON}-${GLUON}`);
export function rythmeEnClair(r: Rythme): string {
  return [r.zone, r.allure ? soude(`${r.allure} /km`) : null, r.pulsations ? soude(`${r.pulsations} pulsations/min`) : null].filter(Boolean).join(' · ');
}

// Une ligne pour la liste de la semaine : « 9 km · Allure spécifique ».
export function resumeSortie(seance: Pick<SeancePrevue, 'sortie'>): string {
  const s = seance.sortie;
  if (!s) return 'Course';
  const zone = s.rythme?.zone ?? null;
  return [s.distance_km ? distanceEnClair(s.distance_km) : null, zone].filter(Boolean).join(' · ') || 'Course';
}

// La sortie du jour, s'il y en a une.
export function courseDuJour(seances: readonly SeancePrevue[], aujourdhui: string): SeancePrevue | undefined {
  return seances.find((s) => s.nature === 'course' && s.jour === aujourdhui);
}
