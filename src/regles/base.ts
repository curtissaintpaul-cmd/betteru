// Les programmes de base (lot 0) dans l'app : les semaines à venir, fabriquées à partir de ce que
// renvoie programme_de_base() (le modèle sans le détail des séances d'exercices, puis ces séances
// déjà données au profil, prudent ou non : la base fait le tri, l'app ne le refait pas).
// Fonctions pures, testées (scripts/tests/base.test.mjs). Aucun contenu de programme ici.
import type { Sortie } from './course';
import type { ExerciceDonne, Modele, Niveau, SeanceCourse, SeanceModele } from './modele';
import type { Bloc, Programme, SeancePrevue } from './programme';

const SEMAINES = 12; // recopié de modele.ts (les règles ne s'importent que des types)

// jours et jour_long : 0 = lundi … 6 = dimanche (jour_long null : peu importe). debut : le lundi de
// la semaine 1. piste : une piste d'athlétisme à côté (Route).
export type ChoixDeBase = {
  cle: string; variante: string; niveau: Niveau; jours: number[]; debut: string; choisi_le: string; jour_long?: number | null; piste?: boolean;
};
export type DonneeDeBase = { seance: string; bloc: number; blocs: { titre: string; duree_min: number; exercices: ExerciceDonne[] }[] };
export type ProgrammeDeBase = Modele & { prudent: boolean; niveau: Niveau; donnees: DonneeDeBase[] };

// Route : la variante vient de l'objectif de l'accueil ; les autres programmes n'en ont qu'une.
export const varianteDe = (cle: string, objectif?: string): string =>
  cle === 'route' ? (['5k', '10k', 'semi', 'forme'].includes(objectif ?? '') ? objectif! : 'forme') : 'toutes';

const jourNum = (jour: string) => Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10)) / 864e5;
const plusJours = (jour: string, n: number) => new Date((jourNum(jour) + n) * 864e5).toISOString().slice(0, 10);
export const lundiDe = (jour: string) => plusJours(jour, -((new Date(jourNum(jour) * 864e5).getUTCDay() + 6) % 7));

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
    titre: b.titre, format: null, finisher: false, theme: null, duree_min: b.duree_min,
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
export function programmeDeBase(p: ProgrammeDeBase, choix: ChoixDeBase, aujourdhui: string): Programme {
  const premiere = semaineDe(choix.debut, aujourdhui);
  const derniere = Math.min(SEMAINES, premiere + 3);
  const n = String(Math.min(5, Math.max(2, choix.jours.length))) as '2' | '3' | '4' | '5';
  const plan = (p.niveau === 'debut' && p.jours_debut ? p.jours_debut : p.jours)[n];
  const jours = joursDesSeances(plan, choix);
  const seances: SeancePrevue[] = [];
  for (let w = premiere; w <= derniere; w++) {
    const lundi = plusJours(choix.debut, (w - 1) * 7);
    plan.forEach((code, i) => {
      const jour = plusJours(lundi, jours[i] ?? i);
      seances.push(seanceDeBase(p, choix, code, w, jour, `base-${w}-${code}-${jour}`));
    });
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
