// Les programmes de base (onboarding, lot 0) : 12 semaines en 3 blocs de 4, de 2 à 5 jours, par
// niveau. Le contenu est privé (dossier privé hors Git, puis l'armoire du casier) ; ici,
// seulement la forme et le contrôle.
//
// controlerModele() est le frère de controlerProgramme() : mêmes règles de sécurité (fiche existante,
// source écrite, vigilance pour un profil prudent, minutes des blocs), sans le cadre de Curtis et
// Malaurie (4 semaines, 2 open gym, communes). Il contrôle CHAQUE séance telle qu'elle sera donnée :
// chaque niveau, chaque bloc, version normale et version prudente.
import type { Exercice } from './bibliotheque';
import type { Sortie } from './course';
import type { Difficulte } from './programme';

// Recopiés de programme.ts (les règles ne s'importent que des types) ; un test vérifie qu'ils sont égaux.
export const DIFFICULTES: readonly Difficulte[] = ['facile', 'moyenne', 'soutenue'];
export const DUREE_RECUPERATION = { min: 15, max: 30 };

export type Niveau = 'debut' | 'regulier' | 'confirme';
export const NIVEAUX: readonly Niveau[] = ['debut', 'regulier', 'confirme'];
export const SEMAINES = 12;
export const SEMAINES_LEGERES = [4, 8, 12]; // la dernière de chaque bloc
export const MODEREES_MAX_PRUDENT = 2; // par séance (choix de structure, 11/12)

// Variante au choix de la personne pendant la séance (idée #91 de Curtis, 11/12) : même temps, autre
// intensité. Sans volume : celui de l'exercice qu'elle remplace.
export type Choix = { numero: number | null; nom: string; source: string; volume?: string; source_volume: string; note?: string };
type AvecChoix = { facile?: Choix; dure?: Choix };

// Un exercice remis à la place d'un autre : variante d'un bloc ou remplacement prudent.
export type Remplacant = { numero: number | null; nom: string; source: string; volume: string; source_volume: string; note?: string } & AvecChoix;

export type ExerciceModele = {
  numero: number | null;
  nom: string;
  source: string; // T02, V13…, « ajout du coach »
  // Par niveau, un volume par bloc (Bases, Construire, Consolider). null : remplacé par la variante.
  volume: Partial<Record<Niveau, (string | null)[]>>;
  source_volume: string;
  note?: string;
  variantes?: Partial<Record<Niveau, (Remplacant | null)[]>>;
  // Profil prudent : obligatoire si une fiche utilisée est « forte » ou « inconnue » ; permis sur une
  // « modérée », pour tenir la limite de 2 par séance sans l'imposer aux autres profils.
  prudent?: Remplacant | { retire: string };
} & AvecChoix;

export type BlocModele = { titre: string; format: string; duree_min: number; exercices: ExerciceModele[] };
export type SeanceModele = { titre: string; objectif: string; difficulte: Difficulte; blocs: BlocModele[] };
export type Semaine = { series: number; effort: string; legere?: boolean };

// Séance de course (Route, Trail) : écrite une fois, seul le dosage change. Une sortie (format de
// course.ts) par bloc, par niveau et par variante (Route : l'objectif de l'accueil ; sinon « toutes »).
// Aucune séance de course dans les inspirations : la source est « ajout du coach ».
export type SeanceCourse = {
  titre: string;
  objectif: string;
  difficulte: Difficulte;
  source: string;
  qualite?: boolean; // fractionné ou allure : jamais pour « débute »
  sorties: Record<string, Partial<Record<Niveau, Sortie[]>>>;
  piste?: Record<string, Partial<Record<Niveau, Sortie[]>>>; // la même séance sur piste, si la personne en a une à côté
};
export const estCourse = (s: SeanceModele | SeanceCourse): s is SeanceCourse => 'sorties' in s;
type Jours = Record<'2' | '3' | '4' | '5', string[]>;

export type Modele = {
  cle: string;
  titre: string;
  version: number;
  pour_qui: string;
  consignes: { texte: string; source: string }[];
  semaines: { source: string } & Partial<Record<Niveau, Semaine[]>>;
  jours: Jours;
  jours_debut?: Jours; // si « débute » a ses propres jours (course : pas de qualité)
  variantes?: Record<string, string>; // Route : clé de l'objectif → ce qu'il vise
  recuperation: string[]; // une séance de récupération par bloc
  seances: Record<string, SeanceModele | SeanceCourse>;
};

type Fiche = Pick<Exercice, 'numero' | 'famille' | 'vigilance'> & { origines?: string[] };
type Base = { numero: number | null; nom: string; source: string; volume: string; note?: string };
export type ExerciceDonne = Base & { facile: Base | null; dure: Base | null };

const RANG: Partial<Record<Exercice['vigilance'], number>> = { faible: 0, moderee: 1 };

// Une variante n'est proposée que si sa fiche existe (ou « ajout du coach »). Pour un profil prudent,
// elle n'est jamais plus risquée que l'exercice qu'elle remplace : fiche « faible » ou « modérée », et
// pas « modérée » à la place d'une « faible » (la limite de 2 « modérée » par séance tient donc).
export function variantePermise(v: Choix, base: Base, prudent: boolean, parNumero: Map<number, Fiche>): boolean {
  if (v.numero === null) return !prudent && v.source === 'ajout du coach';
  const fiche = parNumero.get(v.numero);
  if (!fiche) return false;
  if (!prudent) return true;
  const rangBase = base.numero === null ? undefined : RANG[parNumero.get(base.numero)?.vigilance ?? 'inconnue'];
  const rang = RANG[fiche.vigilance];
  return rang !== undefined && rangBase !== undefined && rang <= rangBase;
}

// La séance telle qu'elle sera donnée : variante du bloc, puis remplacement prudent, puis les
// variantes facile et dure permises à ce profil.
export function exercicesDonnes(s: SeanceModele, niveau: Niveau, bloc: number, prudent: boolean, parNumero: Map<number, Fiche>) {
  return s.blocs.map((b) => ({
    titre: b.titre,
    format: b.format,
    duree_min: b.duree_min,
    exercices: b.exercices.flatMap((e): ExerciceDonne[] => {
      const v = e.variantes?.[niveau]?.[bloc] ?? null;
      let ecrit: Base & AvecChoix = v ?? { ...e, volume: e.volume[niveau]?.[bloc] ?? '' };
      const fiche = ecrit.numero === null ? undefined : parNumero.get(ecrit.numero);
      if (prudent && e.prudent && fiche?.vigilance !== 'faible') {
        if ('retire' in e.prudent) return [];
        ecrit = e.prudent;
      }
      const { facile, dure, ...base } = ecrit;
      const choix = (c?: Choix): Base | null =>
        c && variantePermise(c, base, prudent, parNumero) ? { numero: c.numero, nom: c.nom, source: c.source, volume: c.volume ?? base.volume, note: c.note } : null;
      return [{ numero: base.numero, nom: base.nom, source: base.source, volume: base.volume, note: base.note, facile: choix(facile), dure: choix(dure) }];
    }),
  }));
}

export function controlerModele(m: Modele, bibliotheque: readonly Fiche[]): { refus: string[]; remarques: string[] } {
  const refus: string[] = [];
  const remarques: string[] = [];
  const parNumero = new Map(bibliotheque.map((e) => [e.numero, e]));
  const niveaux = NIVEAUX.filter((n) => m.semaines[n]);
  if (niveaux.length === 0) refus.push('Aucun niveau écrit.');
  if (!m.consignes.some((c) => /avis médical/.test(c.texte))) refus.push('Consigne « avis médical » manquante.');

  for (const n of niveaux) {
    const sem = m.semaines[n]!;
    if (sem.length !== SEMAINES) refus.push(`${n} : ${sem.length} semaines au lieu de ${SEMAINES}.`);
    sem.forEach((s, i) => {
      if (!Number.isInteger(s.series) || s.series < 1 || s.series > 6) refus.push(`${n}, semaine ${i + 1} : séries hors limites.`);
      if (!s.effort.trim()) refus.push(`${n}, semaine ${i + 1} : repère d'effort manquant.`);
      if (SEMAINES_LEGERES.includes(i + 1) !== !!s.legere) refus.push(`${n}, semaine ${i + 1} : la semaine légère est la 4e de chaque bloc.`);
    });
  }

  for (const [jours, pourDebut] of [[m.jours, !m.jours_debut], [m.jours_debut, true]] as const) {
    if (!jours) continue;
    for (const [j, liste] of Object.entries(jours)) {
      if (liste.length !== Number(j)) refus.push(`${j} jours : ${liste.length} séances.`);
      for (const c of liste) {
        const s = m.seances[c];
        if (!s) refus.push(`${j} jours : séance ${c} inconnue.`);
        else if (pourDebut && niveaux.includes('debut') && estCourse(s) && s.qualite) refus.push(`${j} jours : ${c} est une séance de qualité, jamais pour « débute ».`);
      }
    }
    if (Object.keys(jours).sort().join() !== '2,3,4,5') refus.push('Il faut les versions 2, 3, 4 et 5 jours.');
  }

  if (m.recuperation.length !== 3) refus.push('Une séance de récupération par bloc (3).');
  for (const c of new Set(m.recuperation)) {
    const s = m.seances[c];
    if (!s || estCourse(s)) { refus.push(`Récupération ${c} inconnue ou pas en mobilité.`); continue; }
    const duree = s.blocs.reduce((t, b) => t + b.duree_min, 0);
    if (duree < DUREE_RECUPERATION.min || duree > DUREE_RECUPERATION.max) refus.push(`Récupération ${c} : ${duree} min.`);
    if (s.difficulte !== 'facile') refus.push(`Récupération ${c} : elle est « facile ».`);
    for (const b of s.blocs) for (const e of b.exercices) {
      if (e.numero === null || parNumero.get(e.numero)?.famille !== 'mobilite') refus.push(`Récupération ${c} · ${e.nom} : mobilité seulement.`);
    }
  }

  const variantes = Object.keys(m.variantes ?? { toutes: '' });
  for (const [c, s] of Object.entries(m.seances)) {
    if (!DIFFICULTES.includes(s.difficulte)) refus.push(`${c} : difficulté manquante.`);
    if (!s.objectif.trim()) remarques.push(`${c} : pas d'objectif écrit.`);
    if (estCourse(s)) {
      if (!s.source.trim()) refus.push(`${c} : source manquante.`);
      const donnes = niveaux.filter((x) => !(s.qualite && x === 'debut'));
      for (const v of [...Object.keys(s.sorties), ...Object.keys(s.piste ?? {})]) if (!variantes.includes(v)) refus.push(`${c} : variante ${v} inconnue.`);
      for (const v of variantes) for (const n of donnes) if (s.sorties[v]?.[n]?.length !== 3) refus.push(`${c} (${v}, ${n}) : une sortie par bloc (3).`);
      for (const [v, p] of Object.entries(s.piste ?? {})) for (const n of donnes) if (p[n]?.length !== 3) refus.push(`${c} (piste, ${v}, ${n}) : une sortie par bloc (3).`);
      continue; // la forme de chaque sortie est contrôlée par sortieValide() (course.ts), dans scripts/modele.mjs
    }
    const duree = s.blocs.reduce((t, b) => t + b.duree_min, 0);
    if (s.blocs.length === 0 || duree < 10 || duree > 120) refus.push(`${c} : séance vide ou durée hors limites (${duree} min).`);
    for (const b of s.blocs) {
      if (b.exercices.length === 0) refus.push(`${c} « ${b.titre} » : bloc vide.`);
      if (!Number.isInteger(b.duree_min) || b.duree_min < 1 || b.duree_min > 90) refus.push(`${c} « ${b.titre} » : minutes du bloc (1 à 90).`);
      for (const e of b.exercices) {
        if (!e.source_volume.trim()) refus.push(`${c} · ${e.nom} : source du volume manquante.`);
        for (const n of niveaux) if (e.volume[n]?.length !== 3) refus.push(`${c} · ${e.nom} : ${n}, un volume par bloc (3).`);
        const ecrits = [e, ...Object.values(e.variantes ?? {}).flat(), e.prudent && !('retire' in e.prudent) ? e.prudent : null];
        for (const x of ecrits) for (const [sens, ch] of [['facile', x?.facile], ['dure', x?.dure]] as const) {
          if (!ch) continue;
          if (!ch.source.trim() || !ch.source_volume.trim()) refus.push(`${c} · ${x!.nom} → ${sens} « ${ch.nom} » : source manquante.`);
          if (ch.numero === null ? ch.source !== 'ajout du coach' : !parNumero.has(ch.numero)) refus.push(`${c} · ${x!.nom} → ${sens} « ${ch.nom} » : fiche absente ou non signalée « ajout du coach ».`);
        }
        const fiche = e.numero === null ? undefined : parNumero.get(e.numero);
        const code = /^[TV]\d\d$/.test(e.source) ? e.source : null;
        if (fiche && code && !fiche.origines?.includes(code)) remarques.push(`${c} · ${e.nom} : ${code} absent des origines de la fiche.`);
      }
    }

    // Chaque séance telle que donnée : niveau × bloc × prudent ou non.
    for (const n of niveaux) for (let bloc = 0; bloc < 3; bloc++) for (const prudent of [false, true]) {
      const ou = `${c} (${n}, bloc ${bloc + 1}${prudent ? ', prudent' : ''})`;
      let moderees = 0;
      for (const b of exercicesDonnes(s, n, bloc, prudent, parNumero)) for (const e of b.exercices) {
        if (!e.volume) refus.push(`${ou} · ${e.nom} : volume manquant.`);
        if (!e.source.trim()) refus.push(`${ou} · ${e.nom} : source manquante.`);
        // Deuxième garde : une variante proposée à un profil prudent reste « faible » ou « modérée ».
        for (const v of [e.facile, e.dure]) {
          const vig = v?.numero == null ? undefined : parNumero.get(v.numero)?.vigilance;
          if (v && prudent && !(vig === 'faible' || vig === 'moderee')) refus.push(`${ou} · ${e.nom} → « ${v.nom} » : jamais pour un profil prudent.`);
        }
        if (!prudent && bloc === 0 && n === niveaux[0] && b.titre !== 'Échauffement' && !e.facile && !e.dure && parNumero.get(e.numero ?? -1)?.famille !== 'mobilite') {
          remarques.push(`${c} · ${e.nom} : ni variante facile ni dure.`);
        }
        if (e.numero === null) {
          if (e.source !== 'ajout du coach') refus.push(`${ou} · ${e.nom} : hors bibliothèque, il doit être « ajout du coach ».`);
          if (prudent) refus.push(`${ou} · ${e.nom} : hors bibliothèque, jamais pour un profil prudent.`);
          continue;
        }
        const fiche = parNumero.get(e.numero);
        if (!fiche) { refus.push(`${ou} · ${e.nom} : fiche n° ${e.numero} absente.`); continue; }
        if (!prudent) continue;
        if (!['faible', 'moderee'].includes(fiche.vigilance)) refus.push(`${ou} · ${e.nom} : vigilance ${fiche.vigilance}, jamais pour un profil prudent.`);
        if (fiche.vigilance === 'moderee') moderees += 1;
      }
      if (prudent && moderees > MODEREES_MAX_PRUDENT) refus.push(`${ou} : ${moderees} exercices « modérée », ${MODEREES_MAX_PRUDENT} au plus.`);
    }
  }
  return { refus, remarques };
}
