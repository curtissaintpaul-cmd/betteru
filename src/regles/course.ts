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

// Où on en est de la préparation : « semaine 4 sur 14 », et la part déjà passée de cette semaine. null sans date de début.
export function semainePreparation(o: Pick<ObjectifCourse, 'du' | 'depuis'>, aujourdhui: string): { semaine: number; total: number; part: number } | null {
  if (!o.depuis || o.depuis >= o.du) return null;
  const total = Math.ceil((enJours(o.du) - enJours(o.depuis)) / 7);
  const passees = Math.max(0, enJours(aujourdhui) - enJours(o.depuis)) / 7;
  const semaine = Math.min(total, Math.floor(passees) + 1);
  return { semaine, total, part: Math.min(1, passees - (semaine - 1)) };
}

// Le temps visé, lu dans le but écrit en clair (« 1h50 à 1h55 » : le plus long), et l'allure qu'il demande au kilomètre.
// Une allure impossible pour un coureur veut dire qu'on a mal lu : on ne montre rien plutôt qu'un faux chiffre.
export function tempsVise(o: Pick<ObjectifCourse, 'but' | 'distance_km'>): { temps: string; allure: string } | null {
  if (!o.but || !o.distance_km) return null;
  const lus = [...o.but.matchAll(/(?:(\d{1,2})\s*h\s*(\d{2})|(\d{2,3})\s*min)/g)].map((m) => (m[3] ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2])));
  const minutes = Math.max(0, ...lus);
  const allure = allureAuKm(o.distance_km, minutes);
  return allure === null ? null : { temps: tempsEnClair(minutes), allure };
}

// L'allure au kilomètre (« 5:36 »), ou null si aucun coureur ne court ni ne marche à cette allure.
export function allureAuKm(km: number, minutes: number): string | null {
  const secondes = Math.round((minutes * 60) / km);
  return secondes < 150 || secondes > 900 ? null : `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;
}

// « 46 min », « 1h05 ».
export function tempsEnClair(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}

// Le temps couru, tapé en deux champs (heures, minutes) → minutes. Vide → undefined ; illisible ou plus de 10 h → null.
export function lireTemps(heures: string, minutes: string): number | undefined | null {
  if (!heures.trim() && !minutes.trim()) return undefined;
  const [h, m] = [heures, minutes].map((t) => (/^\d{0,3}$/.test(t.trim()) ? Number(t) : NaN));
  const total = h * 60 + m;
  return total >= 1 && total <= 600 ? total : null;
}

// Le jour où compter une course : celui du plan, sauf si on l'a courue en avance.
export function jourCouru(prevu: string, aujourdhui: string): string {
  return prevu < aujourdhui ? prevu : aujourdhui;
}

// Le grand mot d'une sortie : « 8  KM », « 40  MIN ». Sans détail, la distance est souvent dans le titre (« 5 km chronométré »).
export function motDeSortie(s: Pick<SeancePrevue, 'sortie' | 'titre' | 'duree_min'>): string {
  const km = s.sortie?.distance_km ?? Number(/(\d+(?:[.,]\d+)?)\s*km\b/i.exec(s.titre)?.[1].replace(',', '.') ?? 0);
  if (km) return `${String(Math.round(km * 10) / 10).replace('.', ',')}  KM`;
  return s.duree_min ? `${s.duree_min}  MIN` : 'GO';
}

// Une barre par bloc : sa longueur suit le temps (estimé à 6 min du kilomètre quand il est en mètres), sa hauteur dit
// seulement si on force ou non. Rien de plus précis : le reste est écrit dans le détail du bloc.
export type Barre = { minutes: number; fort: boolean };
const DOUX = /facile|marche|échauffement|calme|footing|endurance|récup|tranquille/i;
export function barresDeSortie(blocs: readonly BlocSortie[]): Barre[] {
  const lues = blocs.map(({ titre, duree }) => {
    const [, fois, nombre, unite] = /(?:(\d+)\s*×\s*)?(\d+(?:[.,]\d+)?)\s*(min|km|m)\b/i.exec(duree ?? titre) ?? [];
    const n = Number(nombre?.replace(',', '.') ?? 0) * Number(fois ?? 1);
    return unite === 'min' ? n : unite === 'km' ? n * 6 : (n * 6) / 1000;
  });
  const connues = lues.filter((n) => n > 0);
  const moyenne = connues.length ? connues.reduce((a, b) => a + b, 0) / connues.length : 1;
  const forts = blocs.map((b) => !DOUX.test(b.rythme?.zone ?? b.titre));
  return lues.map((n, i) => ({ minutes: n || moyenne, fort: forts[i] || !forts.includes(true) }));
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
