// Le déroulé d'une séance, un exercice à la fois (refonte du 22/12, écran « pendant l'effort »).
// Fonctions pures, testées (scripts/tests/deroule.test.mjs).
//
// Une étape = un exercice et le tour où on en est. Un bloc « en tours » (3 tours, AMRAP) enchaîne tous ses exercices puis
// recommence ; un bloc « en séries » (3 × 10) finit un exercice avant de passer au suivant. Rien n'est minuté : c'est
// toujours la personne qui avance.
import type { Charge, Prevu, Serie } from './charges';

export type Etape = { exercice: string; tour: number }; // tour : 1, 2, 3…
// sansFin : personne n'a écrit combien de tours (AMRAP, programme de base) ; on s'arrête quand on veut.
export type BlocDeroule = { sansFin: boolean; exercices: readonly { id: string; prevu: Prevu }[] };

export const cleEtape = (e: Etape) => `${e.exercice}|${e.tour}`;

export function lireEtape(cle: string | null): Etape | null {
  const m = cle?.match(/^(.+)\|(\d+)$/);
  return m ? { exercice: m[1], tour: Number(m[2]) } : null;
}

export function enTours(b: BlocDeroule): boolean {
  return b.exercices.some((e) => e.prevu?.unite === 'tour') || (b.sansFin && !b.exercices.some((e) => e.prevu));
}

// Combien de tours (ou de séries) pour un exercice : le minimum prévu, et le maximum.
export function toursPrevus(b: BlocDeroule, exercice: string): { min: number; max: number } {
  if (!enTours(b)) {
    const p = b.exercices.find((e) => e.id === exercice)?.prevu;
    return { min: p?.min ?? 1, max: p?.max ?? 1 };
  }
  const tours = b.exercices.flatMap((e) => (e.prevu?.unite === 'tour' ? [e.prevu] : []));
  if (!tours.length) return { min: 1, max: Infinity };
  return { min: Math.min(...tours.map((t) => t.min)), max: Math.max(...tours.map((t) => t.max)) };
}

export function ouEstOn(blocs: readonly BlocDeroule[], e: Etape): { bloc: number; rang: number } | null {
  for (let bloc = 0; bloc < blocs.length; bloc++) {
    const rang = blocs[bloc].exercices.findIndex((x) => x.id === e.exercice);
    if (rang >= 0) return { bloc, rang };
  }
  return null;
}

const premiere = (blocs: readonly BlocDeroule[], depuis: number): Etape | null => {
  const b = blocs.slice(depuis).find((x) => x.exercices.length > 0);
  return b ? { exercice: b.exercices[0].id, tour: 1 } : null;
};

function apres(blocs: readonly BlocDeroule[], e: Etape): Etape | null {
  const ou = ouEstOn(blocs, e);
  if (!ou) return null;
  const b = blocs[ou.bloc];
  const suivant = b.exercices[ou.rang + 1];
  const encore = e.tour < toursPrevus(b, e.exercice).max;
  if (enTours(b)) {
    if (suivant) return { exercice: suivant.id, tour: e.tour };
    if (encore) return { exercice: b.exercices[0].id, tour: e.tour + 1 };
  } else {
    if (encore) return { exercice: e.exercice, tour: e.tour + 1 };
    if (suivant) return { exercice: suivant.id, tour: 1 };
  }
  return premiere(blocs, ou.bloc + 1);
}

// L'étape suivante qui n'est pas déjà faite ; null : la séance est au bout.
export function suivante(blocs: readonly BlocDeroule[], e: Etape, faites: readonly string[]): Etape | null {
  let s = apres(blocs, e);
  while (s && faites.includes(cleEtape(s))) s = apres(blocs, s);
  return s;
}

export function blocSuivant(blocs: readonly BlocDeroule[], e: Etape, faites: readonly string[]): Etape | null {
  const ou = ouEstOn(blocs, e);
  const p = ou && premiere(blocs, ou.bloc + 1);
  return p && faites.includes(cleEtape(p)) ? suivante(blocs, p, faites) : p;
}

// « Passer » : le prochain autre exercice (pas la série suivante du même).
export function autreExercice(blocs: readonly BlocDeroule[], e: Etape, faites: readonly string[]): Etape | null {
  const ou = ouEstOn(blocs, e);
  if (!ou) return null;
  if (blocs[ou.bloc].exercices.length === 1) return blocSuivant(blocs, e, faites);
  let s = suivante(blocs, e, faites);
  while (s && s.exercice === e.exercice) s = suivante(blocs, s, faites);
  return s;
}

// Le premier tour pas encore fait d'un exercice (le dernier s'ils le sont tous).
export function repriseDe(blocs: readonly BlocDeroule[], exercice: string, faites: readonly string[]): Etape | null {
  const ou = ouEstOn(blocs, { exercice, tour: 1 });
  if (!ou) return null;
  const { max } = toursPrevus(blocs[ou.bloc], exercice);
  let tour = 1;
  while (tour < max && faites.includes(cleEtape({ exercice, tour }))) tour++;
  return { exercice, tour };
}

export function precedente(blocs: readonly BlocDeroule[], e: Etape, faites: readonly string[]): Etape | null {
  const ou = ouEstOn(blocs, e);
  if (!ou) return null;
  const b = blocs[ou.bloc];
  const avant = b.exercices[ou.rang - 1];
  const dernier = b.exercices[b.exercices.length - 1];
  if (enTours(b)) {
    if (avant) return { exercice: avant.id, tour: e.tour };
    if (e.tour > 1) return { exercice: dernier.id, tour: e.tour - 1 };
  } else {
    if (e.tour > 1) return { exercice: e.exercice, tour: e.tour - 1 };
    if (avant) return repriseDe(blocs, avant.id, faites);
  }
  const bloc = blocs.slice(0, ou.bloc).findLast((x) => x.exercices.length > 0);
  if (!bloc) return null;
  // Retour dans un bloc sans fin : à son dernier tour fait, pas à un tour jamais commencé.
  const fin = bloc.exercices[bloc.exercices.length - 1].id;
  const reprise = repriseDe(blocs, fin, faites)!;
  return reprise.tour > 1 && !faites.includes(cleEtape(reprise)) ? { ...reprise, tour: reprise.tour - 1 } : reprise;
}

// Là où commencer, ou reprendre une séance rouverte : le premier exercice pas encore fini, au tour le moins avancé de son bloc.
export function depart(blocs: readonly BlocDeroule[], cochees: readonly string[], faites: readonly string[]): Etape | null {
  for (const b of blocs) {
    const restes = b.exercices.filter((e) => !cochees.includes(e.id)).map((e) => repriseDe(blocs, e.id, faites)!);
    if (restes.length) return enTours(b) ? restes.reduce((a, x) => (x.tour < a.tour ? x : a)) : restes[0];
  }
  return null;
}

// « J'ai fini ce bloc » : quand le nombre de tours est libre, ou une fois le minimum prévu dépassé (« 3 à 4 tours »).
export function peutFinir(b: BlocDeroule, tour: number): boolean {
  if (!enTours(b)) return false;
  const { min, max } = toursPrevus(b, b.exercices[0].id);
  return max === Infinity || tour > min;
}

// ---------- Ce qui est gardé pendant la séance (une partie du brouillon) ----------
// faites et notees : des clés d'étape. Les tours notés d'un exercice sont rangés dans l'ordre dans charges[…].series, sans
// trou : un tour fait sans poids n'y est pas, rien n'est inventé à sa place.
export type Suivi = {
  cochees: readonly string[];
  charges: Readonly<Record<string, Charge>>;
  faites: readonly string[];
  notees: readonly string[];
};

// Combien de tours de cet exercice sont notés avant celui-ci : c'est aussi la place de sa note.
const place = (notees: readonly string[], e: Etape) =>
  notees.map(lireEtape).filter((n) => n?.exercice === e.exercice && n.tour < e.tour).length;

export function noteDe(s: Pick<Suivi, 'charges' | 'notees'>, e: Etape): Serie | undefined {
  return s.notees.includes(cleEtape(e)) ? s.charges[e.exercice]?.series[place(s.notees, e)] : undefined;
}

export function noterTour<S extends Suivi>(s: S, e: Etape, serie: Serie, fiche: Pick<Charge, 'numero' | 'nom' | 'variante'>): S {
  const cle = cleEtape(e);
  const dejaNotee = s.notees.includes(cle);
  const series = [...(s.charges[e.exercice]?.series ?? [])];
  series.splice(place(s.notees, e), dejaNotee ? 1 : 0, serie);
  return {
    ...s,
    charges: { ...s.charges, [e.exercice]: { exercice_id: e.exercice, ...fiche, series } },
    notees: dejaNotee ? s.notees : [...s.notees, cle],
  };
}

export function oublierNote<S extends Suivi>(s: S, e: Etape): S {
  const cle = cleEtape(e);
  const charge = s.charges[e.exercice];
  if (!charge || !s.notees.includes(cle)) return s;
  const series = charge.series.filter((_, i) => i !== place(s.notees, e));
  const { [e.exercice]: _retiree, ...autres } = s.charges;
  return { ...s, charges: series.length ? { ...s.charges, [e.exercice]: { ...charge, series } } : autres, notees: s.notees.filter((n) => n !== cle) };
}

// Un tour fait ; l'exercice se coche tout seul quand le minimum prévu est atteint, et se décoche si on en retire un.
export function marquerTour<S extends Suivi>(s: S, e: Etape, fait: boolean, min: number): S {
  const cle = cleEtape(e);
  const faites = fait ? [...new Set([...s.faites, cle])] : s.faites.filter((f) => f !== cle);
  const fini = faites.filter((f) => lireEtape(f)?.exercice === e.exercice).length >= min;
  const sans = s.cochees.filter((c) => c !== e.exercice);
  return { ...s, faites, cochees: fini ? [...sans, e.exercice] : sans };
}

// ---------- Ce qui s'écrit en grand ----------
const UNITES: Record<string, [string, string]> = { s: ['seconde', 'secondes'], min: ['minute', 'minutes'], m: ['mètre', 'mètres'], km: ['kilomètre', 'kilomètres'] };

// « 3 × 10 à 12 par jambe » → 10 à 12, « par jambe » ; « 45 s » → 45, « secondes ». null : pas de nombre à montrer en grand.
export function dose(volume: string | null): { chiffre: string; unite: string } | null {
  const t = (volume ?? '').trim().replace(/^\d+\s*×\s*(?=\d)/, '');
  const minutes = t.match(/^(\d+ min \d{2})(?!\d)(?!\s*(?:s|m|km|min)\b)(.*)$/);
  if (minutes) return { chiffre: minutes[1], unite: minutes[2].replace(/^[\s,]+/, '') };
  const m = t.match(/^(\d+(?:,\d+)?(?:\s*à\s*\d+(?:,\d+)?)?)(?:\s*(km|min|m|s)\b)?(.*)$/);
  if (!m) return null;
  const pluriel = m[1] === '1' ? 0 : 1;
  const reste = m[3].replace(/\s*×\s*(\d+)$/, ', $1 fois');
  // Les répétitions ne sont pas écrites dans les programmes (« 12 », « 10 (5 par côté) ») ; « 8 par côté » et « 6 à 8 pas » se lisent seuls.
  const nom = m[2] ? UNITES[m[2]][pluriel] : /^\s+\p{L}/u.test(reste) ? '' : ['répétition', 'répétitions'][pluriel];
  return { chiffre: m[1], unite: `${nom}${reste}`.trim() };
}

// Le format du bloc, sans jargon seul (règle de Curtis : tout sigle est traduit).
export function formatEnClair(format: string | null): string | null {
  const t = format?.trim();
  if (!t || /^séries$/i.test(t)) return null;
  const amrap = t.match(/^AMRAP\s+(\d+)\s*min(.*)$/i);
  if (amrap) return `Le plus de tours possible en ${amrap[1]} min (AMRAP)${amrap[2]}`;
  const emom = t.match(/^EMOM\s+(\d+)\s*min(.*)$/i);
  if (emom) return `On repart au début de chaque minute, pendant ${emom[1]} min (EMOM)${emom[2]}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const THEMES: Record<string, string> = { abdos: 'abdos', dos: 'dos', isometrie: 'isométrie', mobilite: 'mobilité' };

export function titreDuBloc(bloc: { titre: string; finisher: boolean; theme: string | null }): string {
  return bloc.finisher ? `Finisher${bloc.theme ? ` · ${THEMES[bloc.theme] ?? bloc.theme}` : ''}` : bloc.titre;
}

// « tour 2 », « tour 2 sur 3 », « série 1 sur 3 » ; vide quand il n'y en a qu'un.
export function rangEnClair(b: BlocDeroule, e: Etape): string {
  const { min, max } = toursPrevus(b, e.exercice);
  if (max === 1) return '';
  const nom = enTours(b) ? 'tour' : 'série';
  return `${nom} ${e.tour}${max === Infinity ? '' : ` sur ${min === max ? max : `${min} à ${max}`}`}`;
}

// Le repos écrit par le coach après cette étape : entre deux séries, sinon avant l'exercice suivant. Rien n'est décompté.
export function reposApres(e: Etape, suite: Etape | null, entreSeries: string | null, entreExercices: string | null | undefined): string | null {
  const repos = suite?.exercice === e.exercice ? (entreSeries ?? entreExercices) : (entreExercices ?? null);
  if (!suite || !repos) return null;
  return /^\d/.test(repos) ? `Puis ${repos} de repos` : `Repos : ${repos}`;
}
