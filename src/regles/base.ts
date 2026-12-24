// Les programmes de base (lot 0) dans l'app : les semaines à venir, fabriquées à partir de ce que
// renvoie programme_de_base() (le modèle sans le détail des séances d'exercices, puis ces séances
// déjà données au profil, prudent ou non : la base fait le tri, l'app ne le refait pas).
// Fonctions pures, testées (scripts/tests/base.test.mjs). Aucun contenu de programme ici.
import type { Sortie } from './course';
import type { ExerciceDonne, Modele, Niveau, SeanceCourse, SeanceModele, Semaine } from './modele';
import type { Bloc, Programme, SeancePrevue } from './programme';

const SEMAINES = 12; // recopié de modele.ts (les règles ne s'importent que des types)

// jours et jour_long : 0 = lundi … 6 = dimanche (jour_long null : peu importe). debut : le lundi de
// la semaine 1. piste : une piste d'athlétisme à côté (Route).
// choisi_jour : le jour où le programme a été choisi (AAAA-MM-JJ, heure de l'iPhone).
export type ChoixDeBase = {
  cle: string; variante: string; niveau: Niveau; jours: number[]; debut: string; choisi_le: string; choisi_jour?: string; jour_long?: number | null; piste?: boolean;
};
export type DonneeDeBase = { seance: string; bloc: number; blocs: { titre: string; format?: string; duree_min: number; exercices: ExerciceDonne[] }[] };
export type ProgrammeDeBase = Modele & { prudent: boolean; niveau: Niveau; donnees: DonneeDeBase[] };

// Route : la variante vient de l'objectif de l'accueil ; les autres programmes n'en ont qu'une.
export const varianteDe = (cle: string, objectif?: string): string =>
  cle === 'route' ? (['5k', '10k', 'semi', 'forme'].includes(objectif ?? '') ? objectif! : 'forme') : 'toutes';

const jourNum = (jour: string) => Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10)) / 864e5;
const plusJours = (jour: string, n: number) => new Date((jourNum(jour) + n) * 864e5).toISOString().slice(0, 10);
export const lundiDe = (jour: string) => plusJours(jour, -((new Date(jourNum(jour) * 864e5).getUTCDay() + 6) % 7));

// La semaine 1 : celle-ci s'il reste un jour d'entraînement, sinon la suivante (arrivé un samedi avec
// lundi, mercredi, vendredi, on ne perd pas sa première semaine).
export function debutDe(jours: readonly number[], aujourdhui: string): string {
  const lundi = lundiDe(aujourdhui);
  return jours.some((j) => plusJours(lundi, j) >= aujourdhui) ? lundi : plusJours(lundi, 7);
}

// 1 pour la semaine du début ; au-delà de 12, le programme est fini.
export const semaineDe = (debut: string, jour: string) => Math.max(1, Math.floor((jourNum(jour) - jourNum(debut)) / 7) + 1);

// Semaine légère des coureurs (4 et 8) : chaque sortie un tiers plus courte, la qualité devient un
// footing. Semaine 12, l'affûtage : sorties moitié plus courtes, pas de qualité.
export const allegement = (semaine: number) => (semaine === SEMAINES ? 1 / 2 : semaine % 4 === 0 ? 2 / 3 : 1);

const arrondi = (n: number, pas: number, min: number) => Math.max(min, Math.round(n / pas) * pas);
// « 8 × 1 min » → moins de répétitions ; « 40 min » → moins de minutes (par 5) ; le reste ne bouge pas.
const raccourcir = (texte: string, f: number) =>
  texte
    .replace(/^(dont )?(\d+) ×/, (_m, d: string | undefined, n: string) => `${d ?? ''}${arrondi(Number(n) * f, 1, 1)} ×`)
    .replace(/^(\d+) min\b/, (_m, n: string) => `${arrondi(Number(n) * f, 5, 5)} min`);

export function allegerSortie(s: Sortie, f: number): Sortie {
  if (f >= 1) return s;
  const mot = f <= 1 / 2 ? 'Affûtage : sortie moitié plus courte, tu arrives frais.' : 'Semaine légère : sortie un tiers plus courte, ton corps assimile.';
  return {
    distance_km: s.distance_km === null ? null : arrondi(s.distance_km * f, 0.5, 1),
    rythme: s.rythme,
    blocs: s.blocs.map((b) => ({ ...b, titre: raccourcir(b.titre, f), duree: b.duree && raccourcir(b.duree, f) })),
    mot: s.mot ? `${mot} ${s.mot}` : mot,
  };
}

// Minutes d'une sortie : la somme des « N min » écrites (durée du bloc, ou titre « 25 min de course »).
const minutesDe = (s: Sortie | null) =>
  s?.blocs.reduce((t, b) => t + Number((b.duree ?? b.titre).match(/^(\d+) min\b/)?.[1] ?? 0), 0) || null;

// Le format écrit dans le modèle, pour la semaine en cours : « {series} tours », « 3 séries (2 en semaine légère) » ;
// sans les renvois aux sources (« (T02) »). Sans lui, l'écran d'effort proposerait des tours sans fin.
export function formatDeLaSemaine(format: string | undefined, s: Semaine | undefined): string | null {
  if (!format || (!s && format.includes('{series}'))) return null;
  return format
    .replace('{series}', String(s?.series))
    .replace(/\d+ séries \((\d+) en semaine légère\)/, (tout, legere: string) => (s?.legere ? `${legere} séries` : tout.replace(/ \(.*/, '')))
    .replace(/ \([A-Z]\d+\)/g, '');
}

function seanceDeBase(p: ProgrammeDeBase, choix: ChoixDeBase, code: string, semaine: number, jour: string, id: string): SeancePrevue {
  const bloc = Math.floor((semaine - 1) / 4);
  const s = p.seances[code];
  if ('sorties' in s) {
    const f = allegement(semaine);
    // Sans qualité cette semaine : le footing facile du même programme (« F » sur route et en trail).
    const footing = p.seances.F;
    const c: SeanceCourse = s.qualite && f < 1 && footing && 'sorties' in footing && !footing.qualite ? footing : s;
    const variante = c.sorties[choix.variante] ? choix.variante : Object.keys(c.sorties)[0];
    const brute = (choix.piste ? c.piste?.[variante]?.[p.niveau]?.[bloc] : undefined) ?? c.sorties[variante]?.[p.niveau]?.[bloc] ?? null;
    const sortie = brute && allegerSortie(brute, f);
    return {
      id, jour, nature: 'course', titre: c.titre, objectif: c.objectif, duree_min: minutesDe(sortie),
      difficulte: f < 1 ? 'facile' : c.difficulte, cle: f === 1 && (!!c.qualite || code === 'L'), blocs: [], sortie,
    };
  }
  const m: SeanceModele = s;
  const consigne = p.semaines[p.niveau]?.[semaine - 1];
  const donnee = p.donnees.find((d) => d.seance === code && d.bloc === bloc + 1);
  const blocs: Bloc[] = (donnee?.blocs ?? []).map((b, i) => ({
    titre: b.titre, format: formatDeLaSemaine(b.format, consigne), finisher: false, theme: null, duree_min: b.duree_min,
    exercices: b.exercices.map((e, j) => ({
      id: `${id}-${i}-${j}`, numero: e.numero, nom: e.nom, volume: e.volume || null, repos: null, note: e.note ?? null, source: e.source,
      facile: e.facile, dure: e.dure,
    })),
  }));
  return {
    id, jour, nature: 'open-gym', titre: m.titre,
    objectif: consigne ? `${m.objectif}\nSemaine ${semaine} sur ${SEMAINES} : ${consigne.series} séries. ${consigne.effort}.` : m.objectif,
    duree_min: blocs.reduce((t, b) => t + (b.duree_min ?? 0), 0) || null, difficulte: m.difficulte, cle: false, blocs,
  };
}

// Un cours réservé à la box (choix de Curtis, 18/12) ou une séance ajoutée par soi-même (24/12), notés dans
// Semaine. jour : sa date (la première, s'il revient chaque semaine) ; heure « 19:00 » ; sauf : semaines sans lui ;
// fin : plus de cours à partir de ce jour ; note_jour : jour où il a été noté (AAAA-MM-JJ local).
export type CoursReserve = {
  id: string; jour: string; heure: string; type: string; chaque_semaine: boolean; sauf: string[]; fin: string | null; note_jour: string;
};

// « 19:00 » → « 19 h », « 07:30 » → « 7 h 30 »
export function heureEnClair(heure: string): string {
  const [h, m] = heure.split(':').map(Number);
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

// Ce qu'on peut ajouter à sa semaine. Un cours prend un des jours d'entraînement et l'équipe le voit ; une séance à soi
// s'ajoute, le reste ne bouge pas, et personne d'autre ne la voit (cours_du_groupe, dans la base).
export const COURS = ['CrossFit', 'Hyrox', 'Haltérophilie', 'Gymnastique', 'Mobilité', 'Autre'];
export const SEANCES_A_SOI = ['Course', 'Muscu', 'Vélo', 'Natation', 'Séance'];
export const estASoi = (type: string) => SEANCES_A_SOI.includes(type);

// « J’ajoute un cours de Hyrox », « une séance de muscu », « une course » : le début de la phrase, et le mot choisi.
export function direLaSeance(type: string | undefined): { debut: string; mot: string | undefined } {
  switch (type) {
    case undefined: return { debut: 'J’ajoute', mot: undefined };
    case 'Course': return { debut: 'J’ajoute une', mot: 'course' };
    case 'Vélo': return { debut: 'J’ajoute une sortie', mot: 'vélo' };
    case 'Muscu':
    case 'Natation': return { debut: 'J’ajoute une séance de', mot: type.toLowerCase() };
    case 'Séance': return { debut: 'J’ajoute une', mot: 'autre séance' };
    case 'Autre': return { debut: 'J’ajoute un', mot: 'autre cours' };
    case 'Haltérophilie': return { debut: 'J’ajoute un cours d’', mot: 'haltérophilie' };
    case 'CrossFit':
    case 'Hyrox': return { debut: 'J’ajoute un cours de', mot: type };
    default: return { debut: 'J’ajoute un cours de', mot: type.toLowerCase() };
  }
}

// Les cours de la semaine du lundi `lundi`, chacun à sa date, triés par jour puis par heure.
export function coursDeLaSemaine<C extends Pick<CoursReserve, 'jour' | 'heure' | 'chaque_semaine' | 'sauf' | 'fin'>>(cours: readonly C[], lundi: string): (C & { date: string })[] {
  return cours
    .map((c) => ({ ...c, date: c.chaque_semaine ? plusJours(lundi, jourNum(c.jour) - jourNum(lundiDe(c.jour))) : c.jour }))
    .filter((c) => lundiDe(c.date) === lundi && c.date >= c.jour && (!c.fin || c.date < c.fin) && !c.sauf.includes(c.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
}

const versSeance = (c: CoursReserve & { date: string }): SeancePrevue => ({
  id: `cours-${c.id}-${c.date}`, jour: c.date, nature: c.type === 'Course' ? 'course' : 'cours', titre: c.type === 'Autre' ? 'Cours' : c.type, objectif: null, duree_min: null, cle: false, blocs: [],
  reserve: { id: c.id, heure: c.heure, chaque_semaine: c.chaque_semaine },
});

// Dans un programme préparé (Curtis), rien ne se refait : les séances s'ajoutent. Un cours réservé remplace seulement
// le « Cours coaché » du même jour, c'est le même.
export function avecSeancesAjoutees(p: Programme, cours: readonly CoursReserve[]): Programme {
  const ajoutees: SeancePrevue[] = [];
  for (let lundi = p.du; lundi <= p.au; lundi = plusJours(lundi, 7)) ajoutees.push(...coursDeLaSemaine(cours, lundi).map(versSeance));
  const reserves = new Set(ajoutees.filter((s) => !estASoi(s.titre)).map((s) => s.jour));
  return ajoutees.length ? { ...p, seances: [...p.seances.filter((s) => s.nature !== 'cours' || !reserves.has(s.jour)), ...ajoutees] } : p;
}

// Chaque jour de cours prend un des jours d'entraînement donnés à l'accueil. Cours noté avant la
// semaine : le programme se refait sur les jours qui restent, dans sa version pour ce nombre de
// jours (4 jours et 2 cours → la version 2 jours) ; on lâche d'abord les jours collés à un cours,
// le jour de la sortie longue en dernier. Cours noté pendant la semaine : on ne retire qu'une
// séance pas encore passée (celle du jour du cours, sinon la plus proche), sans toucher aux autres,
// pour que ce qui est déjà fait garde sa place.
function planDeLaSemaine(p: ProgrammeDeBase, choix: ChoixDeBase, coursJours: number[]): { plan: string[]; jours: number[] } {
  const table = p.niveau === 'debut' && p.jours_debut ? p.jours_debut : p.jours;
  const m = choix.jours.length - coursJours.length;
  const version = (n: number) => table[String(Math.min(5, Math.max(2, n))) as '2' | '3' | '4' | '5'];
  if (coursJours.length === 0) return { plan: version(m), jours: joursDesSeances(version(m), choix) };
  if (m <= 0) return { plan: [], jours: [] };
  const plan = m === 1 ? version(2).slice(0, 1) : version(m);
  const libres = choix.jours.filter((j) => !coursJours.includes(j));
  const pres = (j: number) => Math.min(...coursJours.map((c) => Math.abs(c - j)));
  const lacher = [...libres]
    .sort((a, b) => Number(a === choix.jour_long) - Number(b === choix.jour_long) || pres(a) - pres(b) || b - a)
    .slice(0, libres.length - m);
  return { plan, jours: joursDesSeances(plan, { jours: libres.filter((j) => !lacher.includes(j)), jour_long: choix.jour_long }) };
}

// Le jour de chaque séance du plan : la sortie longue (« L ») au jour préféré s'il fait partie des
// jours choisis, les autres séances dans l'ordre sur les jours qui restent.
export function joursDesSeances(plan: readonly string[], choix: Pick<ChoixDeBase, 'jours' | 'jour_long'>): number[] {
  const tries = [...choix.jours].sort((a, b) => a - b);
  const long = choix.jour_long;
  if (long == null || !tries.includes(long) || !plan.includes('L')) return tries;
  const reste = tries.filter((j) => j !== long);
  return plan.map((code) => (code === 'L' ? long : reste.shift()!));
}

// Les 4 semaines qui commencent à la semaine en cours (moins s'il en reste moins de 4).
// Les cours réservés y prennent leur jour (voir planDeLaSemaine), les séances à soi s'ajoutent.
export function programmeDeBase(p: ProgrammeDeBase, choix: ChoixDeBase, aujourdhui: string, cours: readonly CoursReserve[] = []): Programme {
  const premiere = semaineDe(choix.debut, aujourdhui);
  const derniere = Math.min(SEMAINES, premiere + 3);
  const seances: SeancePrevue[] = [];
  for (let w = premiere; w <= derniere; w++) {
    const lundi = plusJours(choix.debut, (w - 1) * 7);
    const occ = coursDeLaSemaine(cours, lundi);
    // Un seul cours compte par jour : le premier noté.
    const parJour = new Map<string, (typeof occ)[number]>();
    for (const c of occ.filter((x) => !estASoi(x.type)).sort((a, b) => a.note_jour.localeCompare(b.note_jour))) if (!parJour.has(c.date)) parJour.set(c.date, c);
    const comptes = [...parJour.values()];
    const avant = comptes.filter((c) => c.note_jour < lundi).map((c) => jourNum(c.date) - jourNum(lundi));
    const { plan, jours } = planDeLaSemaine(p, choix, avant);
    const semaine = plan.map((code, i) => {
      const jour = plusJours(lundi, jours[i] ?? i);
      return seanceDeBase(p, choix, code, w, jour, `base-${w}-${code}-${jour}`);
    });
    for (const c of comptes.filter((x) => x.note_jour >= lundi)) {
      const ecart = (s: SeancePrevue) => Math.abs(jourNum(s.jour) - jourNum(c.date));
      const visee = semaine.filter((s) => s.jour >= c.note_jour).sort((a, b) => ecart(a) - ecart(b) || b.jour.localeCompare(a.jour))[0];
      if (visee) semaine.splice(semaine.indexOf(visee), 1);
    }
    // Rien avant d'avoir choisi : arrivé un mercredi, le lundi n'est pas « Manqué ».
    seances.push(...semaine.filter((s) => !choix.choisi_jour || s.jour >= choix.choisi_jour));
    seances.push(...occ.map(versSeance));
    const recup = p.recuperation[Math.floor((w - 1) / 4)];
    if (recup) seances.push({ ...seanceDeBase(p, choix, recup, w, lundi, `base-${w}-recup`), nature: 'recuperation' });
  }
  return {
    id: `base-${p.cle}-${p.niveau}-${p.prudent ? 'prudent' : 'normal'}-${choix.debut}`,
    du: plusJours(choix.debut, (Math.min(premiere, SEMAINES) - 1) * 7),
    au: plusJours(choix.debut, derniere * 7 - 1),
    prepare_le: choix.choisi_le,
    resume: `${p.titre}, semaine ${Math.min(premiere, SEMAINES)} sur ${SEMAINES}.`,
    seances,
  };
}

// Pour Progrès : toutes les semaines depuis la première, 4 par 4 (le programme n'en donne que 4 à la fois).
export function programmeDepuisLeDebut(p: ProgrammeDeBase, choix: ChoixDeBase, aujourdhui: string, cours: readonly CoursReserve[] = []): Programme {
  const parties: Programme[] = [];
  for (let w = 1; w <= Math.min(SEMAINES, semaineDe(choix.debut, aujourdhui)); w += 4) parties.push(programmeDeBase(p, choix, plusJours(choix.debut, (w - 1) * 7), cours));
  return { ...parties[0], au: parties[parties.length - 1].au, seances: parties.flatMap((x) => x.seances) };
}
