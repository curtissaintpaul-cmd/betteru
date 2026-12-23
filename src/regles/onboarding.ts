// Règles du parcours d'accueil (onboarding V4, validé par Curtis le 09/12) : les questions, leur
// ordre, la jauge, le point de départ et le programme choisi. Fonctions pures, sans affichage ni
// réseau : reprises telles quelles du prototype (betteru-maquettes/proto-onboarding).

export type Sexe = 'h' | 'f' | 'n';
export type Sport = 'muscu' | 'route' | 'trail' | 'hybride';
export type CleRecord = 'pompes' | 'tractions' | 'squat' | 'cinq' | 'longue';
export type CleCorps = 'age' | 'taille' | 'poids';
export type CleProgramme = 'force' | 'forme' | 'route' | 'trail' | 'hybride' | 'reprise';
export type ZoneCorps = 'jambes' | 'bras' | 'epaules' | 'coeur';

export type Reponses = {
  invitation?: string;
  prenom?: string;
  sexe?: Sexe;
  sport?: Sport;
  objectif?: string;
  niveau?: string;
  jours: number[]; // 0 = lundi
  // Coureurs : le jour de la sortie longue (null = peu importe), et pour la route une piste à côté.
  jourLong?: number | null;
  piste?: boolean;
  genes: string[]; // 'Aucune' ou des zones
  consent?: boolean; // undefined = pas encore vu l'écran, false = questions santé passées
  pacte?: string;
  // null = « Je ne sais pas » ; absent = pas encore répondu
  mesures: Partial<Record<CleRecord | CleCorps, number | null>>;
};

export const reponsesVides = (): Reponses => ({ jours: [], genes: [], mesures: {} });

export type Mesure = { q: string; min: number; max: number; pas: number; def: number; u: 'reps' | 'kg' | 'temps' | 'km' | 'ans' | 'cm'; g: number; m: number };

export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const SPORTS: { v: Sport; t: string; s: string }[] = [
  { v: 'muscu', t: 'Muscu et CrossFit', s: 'Salle, open gym, force' },
  { v: 'route', t: 'Course sur route', s: 'Du 5 km au semi' },
  { v: 'trail', t: 'Trail', s: 'Chemins et dénivelé' },
  { v: 'hybride', t: 'Hybride', s: 'Hyrox : course, machines et force' },
];
export const OBJECTIFS: Record<Sport, [string, string][]> = {
  muscu: [['muscle', 'Prendre du muscle'], ['force', 'Devenir plus fort'], ['poids', 'Mincir'], ['forme', 'Retrouver la forme']],
  route: [['5k', 'Courir mon premier 5 km'], ['10k', 'Aller plus vite sur 10 km'], ['semi', 'Préparer un semi-marathon'], ['forme', 'Courir pour la forme']],
  trail: [['premier', 'Finir mon premier trail'], ['denivele', 'Monter plus fort'], ['forme', 'Courir pour la forme']],
  hybride: [['hyrox', 'Préparer un Hyrox'], ['partout', 'Être bon partout'], ['poids', 'Mincir']],
};
export const NIVEAUX: [string, string, string][] = [
  ['debut', 'Je débute', 'Moins de 6 mois, ou une reprise'],
  ['regulier', 'Je m’entraîne déjà', 'Régulier depuis plus de 6 mois'],
  ['confirme', 'Confirmé', 'Plusieurs années, je connais mes charges'],
];
export const ZONES = ['Genou', 'Cheville', 'Hanche', 'Bas du dos', 'Épaule', 'Poignet ou coude', 'Ventre'];

// g : une grande graduation (avec son chiffre) toutes les g ; m : une moyenne toutes les m.
export const RECORDS: Record<CleRecord, Mesure> = {
  pompes: { q: 'Combien de pompes d’affilée ?', min: 0, max: 60, pas: 1, def: 10, u: 'reps', g: 10, m: 5 },
  tractions: { q: 'Et de tractions ?', min: 0, max: 30, pas: 1, def: 2, u: 'reps', g: 5, m: 0 },
  squat: { q: 'Ton max au squat, sur une répétition ?', min: 20, max: 250, pas: 2.5, def: 60, u: 'kg', g: 4, m: 2 },
  cinq: { q: 'Ton meilleur temps sur 5\u00a0km ?', min: 900, max: 3600, pas: 15, def: 1800, u: 'temps', g: 4, m: 2 },
  longue: { q: 'Ta plus longue sortie ces deux derniers mois ?', min: 1, max: 42, pas: 1, def: 8, u: 'km', g: 5, m: 0 },
};
export const REC_SPORT: Record<Sport, CleRecord[]> = {
  muscu: ['pompes', 'tractions', 'squat'],
  route: ['cinq', 'longue'],
  trail: ['cinq', 'longue'],
  hybride: ['pompes', 'squat', 'cinq'],
};
export const CORPS: Record<CleCorps, Mesure> = {
  age: { q: 'Tu as quel âge ?', min: 14, max: 90, pas: 1, def: 30, u: 'ans', g: 10, m: 5 },
  taille: { q: 'Tu mesures combien ?', min: 140, max: 210, pas: 1, def: 175, u: 'cm', g: 10, m: 5 },
  poids: { q: 'Tu pèses combien ?', min: 40, max: 160, pas: 0.5, def: 75, u: 'kg', g: 10, m: 2 },
};
export const REC_ZONE: Record<CleRecord, ZoneCorps> = { pompes: 'bras', tractions: 'epaules', squat: 'jambes', cinq: 'jambes', longue: 'coeur' };
export const PROGRAMMES: Record<CleProgramme, string> = {
  force: 'Force et muscle', forme: 'Remise en forme', route: 'Course sur route', trail: 'Trail', hybride: 'Hybride', reprise: 'Reprise douce',
};

// Les écrans qui ne sont pas des questions (ils ne comptent pas dans la jauge).
export const ECRANS = ['ouverture', 'bienvenue', 'invitation', 'groupe', 'plan', 'apparition', 'consentement', 'analyse', 'pacte', 'eveil'] as const;
export type Etape = string; // un écran, une question ('prenom'…), 'rec:<clé>' ou 'corps:<clé>'

export const vraiesGenes = (r: Reponses) => r.genes.filter((g) => g !== 'Aucune');
export const enCourse = (sport?: Sport) => sport === 'route' || sport === 'trail';

// Le cœur de la future choisirProgramme(reponses) : sport + objectif + niveau + gênes → un programme sur 6.
export function choisir(r: Reponses): CleProgramme {
  if (r.niveau === 'debut' && vraiesGenes(r).length) return 'reprise';
  if (r.sport === 'muscu' || !r.sport) return r.objectif === 'muscle' || r.objectif === 'force' ? 'force' : 'forme';
  return r.sport;
}

// Questions en plus pour les coureurs : lues par les programmes de base (sortie longue, séance sur piste).
export const questionsCourse = (sport?: Sport): Etape[] => (sport === 'route' ? ['jourLong', 'piste'] : sport === 'trail' ? ['jourLong'] : []);

export function flux(r: Reponses): Etape[] {
  const recs = r.sport ? REC_SPORT[r.sport].map((k) => 'rec:' + k) : [];
  const sante = r.consent ? ['genes', 'corps:age', 'corps:taille', 'corps:poids'] : [];
  return ['ouverture', 'bienvenue', 'invitation', 'groupe', 'plan', 'prenom', 'sexe', 'sport', 'apparition', 'objectif', 'niveau', 'jours',
    ...questionsCourse(r.sport), ...recs, 'consentement', ...sante, 'analyse', 'pacte', 'eveil'];
}
const estQuestion = (e: Etape) => !(ECRANS as readonly string[]).includes(e);

export function pourcent(r: Reponses, pos: number): number {
  const avant = flux(r).slice(0, pos).filter(estQuestion).length;
  // Total prévu dès le départ (4 questions de sport et 4 de santé par défaut, le maximum) : la jauge ne recule jamais.
  const total = 6 + (r.sport ? REC_SPORT[r.sport].length + questionsCourse(r.sport).length : 4) + (r.consent === false ? 0 : 4);
  return Math.round((avant / total) * 100);
}
// La lumière monte jusqu'au cou pendant les questions ; c'est la signature du pacte qui la termine.
export const hauteurLumiere = (r: Reponses, pos: number) => Math.min(85, pourcent(r, pos) * 0.85);

export function zonesAllumees(r: Reponses, pos: number): ZoneCorps[] {
  const passe = flux(r).slice(0, pos);
  const cles = (Object.keys(REC_ZONE) as CleRecord[]).filter((k) => passe.includes('rec:' + k) && r.mesures[k] != null);
  return [...new Set(cles.map((k) => REC_ZONE[k]))];
}

export const mesureDe = (e: Etape): { type: 'rec' | 'corps'; cle: CleRecord | CleCorps; d: Mesure } | null => {
  const [type, k] = e.split(':');
  if (type === 'rec' && k in RECORDS) return { type, cle: k as CleRecord, d: RECORDS[k as CleRecord] };
  if (type === 'corps' && k in CORPS) return { type, cle: k as CleCorps, d: CORPS[k as CleCorps] };
  return null;
};
// Valeur de départ de la règle : la réponse déjà donnée, sinon une valeur courante selon le sexe.
export function valeurDepart(r: Reponses, cle: CleRecord | CleCorps, d: Mesure): number {
  const v = r.mesures[cle];
  if (v != null) return v;
  if (r.sexe === 'f' && cle === 'taille') return 165;
  if (r.sexe === 'f' && cle === 'poids') return 62;
  return d.def;
}

const temps = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const formater = (d: Mesure, v: number) => (d.u === 'temps' ? temps(v) : String(v).replace('.', ','));
export const unite = (d: Mesure) => (d.u === 'temps' ? 'min' : d.u);
// Valeur au cran n de la règle (arrondi pour éviter 22.499999).
export const valeurAuCran = (d: Mesure, n: number) => Math.min(d.max, Math.max(d.min, +(d.min + n * d.pas).toFixed(1)));

// Ce que chaque question affiche en bulle une fois répondue.
export function reponse(r: Reponses, e: Etape): string {
  if (e === 'prenom') return r.prenom ?? '';
  if (e === 'sexe') return r.sexe ? { h: 'Homme', f: 'Femme', n: 'Je préfère ne pas dire' }[r.sexe] : '';
  if (e === 'sport') return SPORTS.find((s) => s.v === r.sport)?.t ?? '';
  if (e === 'objectif') return (r.sport ? OBJECTIFS[r.sport] : []).find((o) => o[0] === r.objectif)?.[1] ?? '';
  if (e === 'niveau') return NIVEAUX.find((n) => n[0] === r.niveau)?.[1] ?? '';
  if (e === 'jours') return `${r.jours.length} séances par semaine`;
  if (e === 'jourLong') return r.jourLong == null ? 'Peu importe le jour' : `Sortie longue le ${JOURS[r.jourLong].toLowerCase()}`;
  if (e === 'piste') return r.piste ? 'Une piste à côté' : 'Pas de piste';
  if (e === 'genes') return vraiesGenes(r).length ? vraiesGenes(r).join(', ') : 'Aucune gêne';
  const m = mesureDe(e);
  if (!m || !(m.cle in r.mesures)) return '';
  const v = r.mesures[m.cle];
  return v === null || v === undefined ? 'Je ne sais pas' : `${formater(m.d, v)} ${unite(m.d)}`;
}

export function intitule(r: Reponses, e: Etape): string {
  const m = mesureDe(e);
  if (m) return m.d.q;
  return ({ prenom: 'Comment tu t’appelles ?', sexe: 'Tu es un homme ou une femme ?', sport: 'Ton sport ?', objectif: 'Ton objectif ?', niveau: 'Ton niveau ?', jours: 'Tes jours d’entraînement ?', jourLong: 'Quel jour as-tu le plus de temps ?', piste: 'As-tu une piste d’athlétisme à côté ?', genes: 'Une gêne en ce moment ?' } as Record<string, string>)[e] ?? '';
}
export function lead(r: Reponses, e: Etape): string {
  const p = r.prenom ?? '';
  const fixe = ({ prenom: 'On commence.', sexe: `Enchanté, ${p}.`, sport: 'C’est noté.', objectif: 'Parfait.', niveau: 'Bien vu.', jours: 'Merci.', genes: 'Presque fini.', 'corps:poids': `Dernière question, ${p}.` } as Record<string, string>)[e];
  if (fixe) return fixe;
  return r.sport && e === 'rec:' + REC_SPORT[r.sport][0] ? 'Pour te placer au bon niveau.' : '';
}
export function aide(e: Etape): string {
  const fixe = ({ sexe: 'Pour ton avatar. Sans réponse, tu as le mannequin neutre.', jours: 'Choisis 2 à 5 jours. Les autres restent pour récupérer.', jourLong: 'C’est ce jour-là qu’on placera ta sortie longue.', piste: 'Si oui, ta séance rapide pourra se faire sur piste, en distances.', genes: 'On retire ce qui la sollicite. Plusieurs choix possibles.' } as Record<string, string>)[e];
  if (fixe) return fixe;
  return e.startsWith('rec:') ? 'Une estimation suffit. Le muscle qui s’allume, c’est celui qu’on mesure.' : '';
}

export function texteJours(n: number): string {
  if (n === 0) return 'Touche tes jours';
  if (n === 1) return '1 jour : il en faut au moins 2';
  if (n > 5) return `${n} jours : garde-toi au moins 2 jours de repos`;
  return `${n} séances par semaine`;
}
export const joursValides = (n: number) => n >= 2 && n <= 5;

// Changer de sport en revenant en arrière efface ce qui dépendait de l'ancien : objectif, questions
// des coureurs et records (sinon les pompes d'un muscu partiraient au casier d'un coureur).
export function changerDeSport(r: Reponses, sport: Sport): Reponses {
  if (r.sport === sport) return r;
  const mesures = Object.fromEntries(Object.entries(r.mesures).filter(([k]) => !(k in RECORDS)));
  return { ...r, sport, objectif: undefined, jourLong: undefined, piste: undefined, mesures };
}

// Gênes : « Aucune » exclut les zones, et inversement.
export function basculerGene(genes: string[], z: string): string[] {
  if (z === 'Aucune') return genes.includes('Aucune') ? [] : ['Aucune'];
  return genes.includes(z) ? genes.filter((x) => x !== z) : [...genes.filter((x) => x !== 'Aucune'), z];
}

// Point de départ estimé à partir des réponses, de 0,18 à 1 sur chaque axe. Un axe sans réponse
// n'est pas inventé : il vaut null et n'est pas montré.
type Axe = 'Force' | 'Endurance' | 'Vitesse' | 'Disponibilité' | 'Expérience';
export function profil(r: Reponses): Record<Axe, number | null> {
  const c = (x: number) => Math.max(0.18, Math.min(1, x));
  const m = r.mesures;
  const niv = ({ debut: 0.3, regulier: 0.6, confirme: 0.9 } as Record<string, number>)[r.niveau ?? ''] ?? 0.5;
  const poids = m.poids ?? (r.sexe === 'f' ? 62 : 75);
  const f = [m.pompes != null ? m.pompes / 40 : null, m.tractions != null ? m.tractions / 12 : null, m.squat != null ? m.squat / (poids * 1.5) : null]
    .filter((x): x is number => x != null);
  const force = f.length ? f.reduce((a, b) => a + b) / f.length : null;
  const vitesse = m.cinq ? (2700 - m.cinq) / (2700 - 1080) : null; // 45 min → 0, 18 min → 1
  const endurance = m.longue ? m.longue / 25 : null;
  const brut: Record<Axe, number | null> = { Force: force, Endurance: endurance, Vitesse: vitesse, Disponibilité: r.jours.length / 5, Expérience: niv };
  return Object.fromEntries(Object.entries(brut).map(([k, v]) => [k, v == null ? null : c(v)])) as Record<Axe, number | null>;
}

// Trois repères lisibles et une phrase humaine.
export function reperes(r: Reponses): { phrase: string; items: { nom: string; mot: string; v: number }[] } {
  const NOMS: Record<Axe, string> = { Force: 'force', Endurance: 'endurance', Vitesse: 'vitesse', Disponibilité: 'régularité', Expérience: 'expérience' };
  const ordre: Axe[] = enCourse(r.sport) ? ['Endurance', 'Vitesse', 'Disponibilité', 'Expérience']
    : r.sport === 'hybride' ? ['Force', 'Endurance', 'Disponibilité', 'Expérience'] : ['Force', 'Disponibilité', 'Expérience', 'Endurance'];
  const p = profil(r);
  const trois = ordre.filter((n) => p[n] != null).slice(0, 3);
  const val = (n: Axe) => p[n] as number;
  const mot = (v: number) => (v < 0.4 ? 'À construire' : v < 0.7 ? 'Correct' : 'Solide');
  const tri = [...trois].sort((a, b) => val(b) - val(a));
  const fort = NOMS[tri[0]], faible = NOMS[tri[tri.length - 1]];
  const ta = (n: string) => (/^[aeéiou]/.test(n) ? 'ton ' : 'ta ') + n;
  const phrase = val(tri[0]) < 0.4 ? 'Tout est à construire, et c’est le meilleur moment : on part en douceur.'
    : fort === faible || val(tri[0]) - val(tri[tri.length - 1]) < 0.15 ? 'Une base équilibrée. On monte tout ensemble, en douceur.'
    : `Bonne base en ${fort}. On construit ${ta(faible)} en douceur.`;
  return { phrase, items: trois.map((n) => ({ nom: NOMS[n][0].toUpperCase() + NOMS[n].slice(1), mot: mot(val(n)), v: val(n) })) };
}

// Fin du programme de 12 semaines, pour la phrase du pacte.
export function finProgramme(aujourdhui: Date): string {
  const d = new Date(aujourdhui);
  d.setDate(d.getDate() + 84);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}
export const pacteParDefaut = (r: Reponses, aujourdhui: Date) =>
  `Moi, ${r.prenom ?? ''}, je tiens mes ${r.jours.length} séances par semaine jusqu’au ${finProgramme(aujourdhui)}.`;

// Garde-fou : l'accueil n'enregistre rien en essai, ni sur le compte de Curtis ou Malaurie (le duo) sauf
// s'ils refont leur parcours exprès (« Refaire mon parcours », dans Profil) : il remplace leur programme.
export const peutEnregistrer = (o: { essai: boolean; duo: boolean; refaire?: boolean }) => !o.essai && (!o.duo || o.refaire === true);

// Ce qui part au casier (choix de Curtis du 09/12) : records compris, et un seul oui/non « prudent »
// pour les gênes (prudent seulement avec une gêne cochée, choix du 12/12). Le reste du programme
// (niveau, jours, sortie longue, piste) part avec choisirProgrammeDeBase.
export function pourLeCasier(r: Reponses) {
  const records = Object.fromEntries(
    (Object.keys(RECORDS) as CleRecord[]).filter((k) => k in r.mesures).map((k) => [k, r.mesures[k] ?? null]),
  );
  return { p_prenom: r.prenom ?? '', p_sexe: r.sexe ?? null, p_sport: r.sport ?? null, p_objectif: r.objectif ?? null, p_records: records, p_prudent: vraiesGenes(r).length > 0 };
}

// Ce qui reste sur le téléphone : la santé (seulement si la personne l'a donnée) et le pacte.
export function pourLeTelephone(r: Reponses, signeLe: string) {
  const m = r.mesures;
  return {
    sante: r.consent ? { genes: vraiesGenes(r), age: m.age ?? null, taille: m.taille ?? null, poids: m.poids ?? null } : null,
    pacte: r.pacte ? { texte: r.pacte, signeLe } : null,
  };
}

// Avatar : mannequin homme ou femme, tenue de course ou de salle. « Je préfère ne pas dire » donne
// le mannequin neutre (encore l'homme muscu, reste connu du 09/12).
export function avatar(r: Reponses): { corps: 'homme' | 'femme' | 'neutre'; tenue: 'course' | 'muscu' } {
  return { corps: r.sexe === 'f' ? 'femme' : r.sexe === 'h' ? 'homme' : 'neutre', tenue: enCourse(r.sport) ? 'course' : 'muscu' };
}
