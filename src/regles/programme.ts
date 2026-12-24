// Le programme glissant de 4 semaines (PRD, sections 3.1, 3.4, 5 et 7). Fonctions pures, testées.
//
// Le programme est préparé sur le Mac (commande « préparer la semaine »), contrôlé ici, validé par
// Curtis, puis rangé dans le casier commun. L'app le lit et le garde sur l'iPhone.
//
// controlerProgramme() est le « contrôle automatique » du PRD (P3) : il REFUSE tout programme qui
// enfreint une règle de sécurité. Le même code tourne sur le Mac avant l'envoi et dans les tests.
// Aucune donnée ici : seulement les règles.
import type { Exercice, Famille, Vigilance } from './bibliotheque';
import type { Sortie } from './course';

// open-gym : la séance que l'app propose. cours : le cours coaché de la salle (contenu inconnu).
// course : une sortie du plan de course du coureur, recopiée pour placer le reste autour, avec son
// détail (distance, blocs, allures) pour l'afficher.
// recuperation : la séance de mobilité douce de la semaine, proposée à la place de l'open gym quand
// la forme du jour est « pas bien » (PRD, section 4). Rangée au lundi de sa semaine, elle n'occupe
// aucun jour du calendrier.
// commune : une des deux séances à plusieurs de la semaine (A, B), à son niveau, qui prend la place
// d'un open gym quand on y va ensemble (src/regles/ensemble.ts). Rangée au lundi, hors calendrier.
export type Nature = 'open-gym' | 'cours' | 'course' | 'recuperation' | 'commune';
// Préparées pour la semaine, rangées au lundi : elles n'occupent aucun jour du calendrier.
const HORS_CALENDRIER: readonly Nature[] = ['recuperation', 'commune'];
export function dansLeCalendrier(s: Pick<SeancePrevue, 'nature'>): boolean {
  return !HORS_CALENDRIER.includes(s.nature);
}
export type ThemeFinisher = 'abdos' | 'dos' | 'isometrie' | 'mobilite';
// Écrite par le coach à la préparation, pour chaque open gym (PRD, section 7 « Avant »).
export type Difficulte = 'facile' | 'moyenne' | 'soutenue';
export const DIFFICULTES: readonly Difficulte[] = ['facile', 'moyenne', 'soutenue'];

export type ExercicePrevu = {
  id: string;
  numero: number | null; // fiche de la bibliothèque ; null seulement pour un « ajout du coach »
  nom: string;
  volume: string | null; // séries × répétitions, durée… ; null si la source ne le dit pas
  repos: string | null;
  note: string | null;
  source: string; // T02, V13…, « ajout du coach »
  // Variantes plus facile et plus dure, pour le même temps (#91). Mêmes champs que les programmes
  // de base (src/regles/modele.ts, exercicesDonnes) : absentes ou null, rien à choisir.
  facile?: Variante | null;
  dure?: Variante | null;
};

// Une variante prend la place de l'exercice prévu (elle garde son identifiant). Sans volume, repos
// ou note, elle garde ceux de l'exercice.
export type NiveauVariante = 'facile' | 'dure';
export type Variante = Pick<ExercicePrevu, 'numero' | 'nom' | 'source'> & Partial<Pick<ExercicePrevu, 'volume' | 'repos' | 'note'>>;

export type Bloc = {
  titre: string;
  format: string | null; // « 3 tours », « EMOM 12 min »…
  finisher: boolean;
  theme: ThemeFinisher | null; // seulement pour un finisher
  duree_min?: number | null; // minutes du bloc, écrites par le coach (pour raccourcir selon le temps)
  repos_entre?: string | null; // repos entre deux exercices du bloc (#88) ; celui entre deux séries est sur l'exercice
  exercices: ExercicePrevu[];
};

export type SeancePrevue = {
  id: string;
  jour: string; // AAAA-MM-JJ
  nature: Nature;
  titre: string;
  objectif: string | null;
  duree_min: number | null;
  difficulte?: Difficulte | null; // open gym et récupération ; absente d'un programme gardé avant le 28/11
  cle: boolean; // course : séance d'allure ou sortie longue (pas de jambes lourdes la veille)
  blocs: Bloc[];
  // course : le détail de la sortie, écrit en clair par la préparation (src/regles/course.ts) ;
  // absent d'un programme gardé avant le 01/12, null pour une course sans détail.
  sortie?: Sortie | null;
  deplaceDe?: string; // posé par l'app : le jour prévu par la préparation, si l'open gym a été déplacé
  aPlusieurs?: boolean; // posé par l'app : l'open gym est remplacé par la séance commune du jour
  reserve?: { id: string; heure: string; chaque_semaine: boolean }; // noté par la personne elle-même : cours réservé ou séance à soi (src/regles/base.ts)
  // Open gym seulement : la même séance avec le matériel de la salle du bureau, en 1 h au plus
  // (Curtis, 18/12). Absente ou null : une seule version, pas de bascule dans la séance.
  bureau?: VersionBureau | null;
};

// Ses blocs remplacent ceux de la séance (version « salle ») quand on choisit « Bureau ». Ses
// exercices ont leurs propres identifiants : la séance faite dit ainsi quelle version a été faite.
export type VersionBureau = { duree_min: number; blocs: Bloc[] };
export const DUREE_BUREAU = 60; // minutes de sport sur la pause de midi, échauffement compris

export type Programme = {
  id: string;
  du: string; // un lundi
  au: string; // le dimanche, 4 semaines plus tard
  prepare_le: string;
  resume: string; // ce qui a changé, en clair
  seances: SeancePrevue[];
};

export const THEMES_FINISHER: readonly ThemeFinisher[] = ['abdos', 'dos', 'isometrie', 'mobilite'];
export const DUREE_FINISHER = 10; // minutes (choix de Curtis, 28/11)
export const DUREE_RECUPERATION = { min: 15, max: 30 }; // mobilité douce (PRD, section 4)
export const OPEN_GYM_PAR_SEMAINE = 2;
// Un open gym est « jambes lourdes » à partir de ce nombre d'exercices de jambes ou de sauts
// (finisher non compté). Proposé par Claude, appliqué à la veille d'une séance de course clé.
export const SEUIL_JAMBES_LOURDES = 3;
const FAMILLES_JAMBES: readonly Famille[] = ['jambes', 'sauts'];
const VIGILANCES_PRUDENTES: readonly Vigilance[] = ['faible', 'moderee'];
// Profil prudent : une variante n'est jamais plus risquée que l'exercice qu'elle remplace (même règle
// que les programmes de base, src/regles/modele.ts) : pas de « modérée » à la place d'une « faible ».
const RANG_PRUDENT: Partial<Record<Vigilance, number>> = { faible: 0, moderee: 1 };
function pasPlusRisquee(v: Vigilance | undefined, base: Vigilance | undefined): boolean {
  const rang = v && RANG_PRUDENT[v];
  const rangBase = base && RANG_PRUDENT[base];
  return rang !== undefined && rangBase !== undefined && rang <= rangBase;
}

// ───────────── Dates (jour local, sans fuseau) ─────────────

function versDate(jour: string): Date {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j));
}

export function ajouterJours(jour: string, n: number): string {
  const d = versDate(jour);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function estLundi(jour: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(jour) && versDate(jour).getUTCDay() === 1;
}

export function lundiDe(jour: string): string {
  const decalage = (versDate(jour).getUTCDay() + 6) % 7;
  return ajouterJours(jour, -decalage);
}

// ───────────── Le contrôle (P3) ─────────────

export type Contexte = {
  prudent: boolean;
  finisher: boolean; // finisher autorisé pour ce profil (Curtis seulement, au départ)
  // La bibliothèque COMPLÈTE. Avec la fiche (préparation sur le Mac), le matériel de la version
  // bureau est contrôlé ; sans (dans l'app), il ne l'est pas.
  bibliotheque: readonly (Pick<Exercice, 'numero' | 'famille' | 'vigilance'> & { fiche?: { materiel?: { liste: readonly string[] } } })[];
};

// Le matériel de la salle du bureau, tel que les fiches l'écrivent (banc plat, haltères de 2,5 à
// 10 kg, poids de poignet, élastiques à poignées, tapis, rameur, vélo). Une fiche qui demande autre
// chose (barre, kettlebell, box, disque, barre de traction…) n'entre pas dans la version bureau.
const MATERIEL_BUREAU = new Set([
  'aucun', 'rien : au poids du corps', 'un tapis', 'un petit tapis pour les genoux', 'un petit tapis pour les genoux (version à genoux)',
  'un haltère', 'un petit haltère', '2 haltères', 'des haltères', '2 haltères ou 2 kettlebells', '1 kettlebell ou 1 haltère',
  'un élastique', 'un banc', 'un banc ou une box', 'une box ou un banc', 'un mur', 'un appui', 'un appui pour la main',
  'une barre ou un appui', 'des chaussures stables', 'des poignées pour les mains (facultatif)', 'un coussin sous le bas du dos (facultatif)',
  'un rameur', 'un vélo',
]);

// La séance dans la version choisie : avec « bureau », ses blocs et sa durée prennent la place de
// ceux de la salle. Sans version bureau, la séance telle quelle.
export function enVersion<S extends SeancePrevue>(s: S, bureau: boolean): S {
  return bureau && s.bureau ? { ...s, blocs: s.bureau.blocs, duree_min: s.bureau.duree_min } : s;
}

export type Controle = { refus: string[]; remarques: string[] };

export function estJambesLourdes(seance: SeancePrevue, bibliotheque: Contexte['bibliotheque']): boolean {
  if (seance.nature !== 'open-gym' && seance.nature !== 'commune') return false;
  const parNumero = new Map(bibliotheque.map((e) => [e.numero, e]));
  let n = 0;
  for (const bloc of seance.blocs) {
    if (bloc.finisher) continue;
    for (const ex of bloc.exercices) {
      const fiche = ex.numero === null ? undefined : parNumero.get(ex.numero);
      if (fiche && FAMILLES_JAMBES.includes(fiche.famille)) n += 1;
    }
  }
  return n >= SEUIL_JAMBES_LOURDES;
}

export function controlerProgramme(p: Programme, ctx: Contexte): Controle {
  const refus: string[] = [];
  const remarques: string[] = [];
  const parNumero = new Map(ctx.bibliotheque.map((e) => [e.numero, e]));

  // Cadre : 4 semaines pleines, du lundi au dimanche.
  if (!estLundi(p.du)) refus.push(`Le programme doit commencer un lundi (${p.du}).`);
  if (p.au !== ajouterJours(p.du, 27)) refus.push(`Le programme doit couvrir 4 semaines : du ${p.du} au ${ajouterJours(p.du, 27)}.`);
  if (!p.resume.trim()) refus.push('Résumé des changements manquant.');

  const ids = new Set<string>();
  for (const s of p.seances) {
    if (ids.has(s.id)) refus.push(`Identifiant en double : ${s.id}.`);
    ids.add(s.id);
    if (s.jour < p.du || s.jour > p.au) refus.push(`${s.id} : le ${s.jour} est hors du programme.`);
    if (s.nature !== 'course' && s.cle) refus.push(`${s.id} : seule une course peut être « clé ».`);
    const prepare = s.nature === 'open-gym' || s.nature === 'recuperation';
    if (s.nature === 'commune' && s.blocs.length === 0) refus.push(`${s.id} : séance commune vide.`);
    if (!prepare && s.nature !== 'commune' && s.blocs.length > 0) refus.push(`${s.id} : un ${s.nature} n'a pas de contenu préparé.`);
    if (!prepare && s.nature !== 'commune' && s.difficulte) refus.push(`${s.id} : la difficulté est réservée aux open gym.`);
  }

  // Par semaine : 2 open gym, au moins un jour de repos complet.
  for (let semaine = 0; semaine < 4; semaine++) {
    const debut = ajouterJours(p.du, semaine * 7);
    const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(debut, i));
    const seances = p.seances.filter((s) => jours.includes(s.jour) && dansLeCalendrier(s));
    const og = seances.filter((s) => s.nature === 'open-gym').length;
    if (og < OPEN_GYM_PAR_SEMAINE) refus.push(`Semaine du ${debut} : ${og} open gym au lieu de ${OPEN_GYM_PAR_SEMAINE}.`);
    const recups = p.seances.filter((s) => s.nature === 'recuperation' && jours.includes(s.jour));
    if (recups.length !== 1) refus.push(`Semaine du ${debut} : ${recups.length} séance(s) de récupération au lieu d'une.`);
    for (const r of recups) if (r.jour !== debut) refus.push(`${r.id} : une récupération se range au lundi de sa semaine (${debut}).`);
    // Séances à plusieurs : aucune, ou A et B (rangées au lundi, identifiants commune-a/b-<lundi>).
    const communes = p.seances.filter((s) => s.nature === 'commune' && jours.includes(s.jour));
    for (const c of communes) {
      if (c.jour !== debut || !['a', 'b'].some((l) => c.id === `commune-${l}-${debut}`)) {
        refus.push(`${c.id} : une séance commune se range au lundi de sa semaine, identifiant commune-a-${debut} ou commune-b-${debut}.`);
      }
    }
    if (communes.length !== 0 && communes.length !== 2) refus.push(`Semaine du ${debut} : ${communes.length} séance(s) commune(s) au lieu de 0 ou 2 (A et B).`);
    if (!jours.some((j) => !seances.some((s) => s.jour === j))) refus.push(`Semaine du ${debut} : aucun jour de repos complet.`);
  }

  // Exercices d'une séance préparée : dans la bibliothèque, permis au profil.
  const controlerExercices = (s: SeancePrevue) => {
    for (const bloc of s.blocs) {
      if (bloc.exercices.length === 0) refus.push(`${s.id} « ${bloc.titre} » : bloc vide.`);
      if (bloc.finisher && (bloc.theme === null || !THEMES_FINISHER.includes(bloc.theme))) refus.push(`${s.id} : finisher sans thème valable.`);
      if (!bloc.finisher && bloc.theme !== null) refus.push(`${s.id} « ${bloc.titre} » : un thème est réservé au finisher.`);
      if (typeof bloc.duree_min !== 'number' || !Number.isInteger(bloc.duree_min) || bloc.duree_min < 1 || bloc.duree_min > 90) {
        refus.push(`${s.id} « ${bloc.titre} » : minutes du bloc manquantes (1 à 90).`);
      }

      // Une variante passe le même contrôle que l'exercice prévu (prudence comprise).
      const aControler = bloc.exercices.flatMap((ex) => [
        { ex, ou: `${s.id} · ${ex.nom}` },
        ...(['facile', 'dure'] as const).flatMap((n) => {
          const v = ex[n];
          if (!v) return [];
          const ou = `${s.id} · ${ex.nom}, variante ${n} (${v.nom})`;
          const fiche = v.numero === null ? undefined : parNumero.get(v.numero);
          const base = ex.numero === null ? undefined : parNumero.get(ex.numero);
          if (ctx.prudent && fiche && base && !pasPlusRisquee(fiche.vigilance, base.vigilance)) {
            refus.push(`${ou} : plus risquée que l'exercice prévu, jamais pour un profil prudent.`);
          }
          return [{ ex: v, ou }];
        }),
      ]);
      for (const { ex, ou } of aControler) {
        if (ex.numero === null) {
          if (ex.source !== 'ajout du coach') refus.push(`${ou} : hors bibliothèque, il doit être signalé « ajout du coach ».`);
          if (ctx.prudent) refus.push(`${ou} : hors bibliothèque, donc vigilance inconnue, jamais pour un profil prudent.`);
          continue;
        }
        const fiche = parNumero.get(ex.numero);
        if (!fiche) {
          refus.push(`${ou} : fiche n° ${ex.numero} absente de la bibliothèque.`);
          continue;
        }
        if (ctx.prudent && !VIGILANCES_PRUDENTES.includes(fiche.vigilance)) {
          refus.push(`${ou} : vigilance ${fiche.vigilance}, jamais pour un profil prudent.`);
        }
        if (bloc.finisher && bloc.theme === 'abdos' && ctx.prudent) refus.push(`${ou} : jamais d'abdos pour un profil prudent.`);
        if (!ex.volume) remarques.push(`${ou} : volume non précisé.`);
      }
    }
    // Les minutes des blocs font la durée de la séance : c'est ce qui permet de raccourcir juste.
    const total = s.blocs.reduce((n, b) => n + (b.duree_min ?? 0), 0);
    if (s.blocs.every((b) => typeof b.duree_min === 'number') && s.duree_min !== null && total !== s.duree_min) {
      refus.push(`${s.id} : les blocs font ${total} min pour une séance de ${s.duree_min} min.`);
    }
  };

  for (const s of p.seances) {
    if (s.nature !== 'recuperation') continue;
    // Récupération : mobilité douce seulement, courte, facile, sans finisher.
    if (s.duree_min === null || s.duree_min < DUREE_RECUPERATION.min || s.duree_min > DUREE_RECUPERATION.max) {
      refus.push(`${s.id} : une récupération dure de ${DUREE_RECUPERATION.min} à ${DUREE_RECUPERATION.max} min.`);
    }
    if (s.difficulte !== 'facile') refus.push(`${s.id} : une récupération est « facile ».`);
    if (s.blocs.length === 0) refus.push(`${s.id} : séance vide.`);
    if (s.blocs.some((b) => b.finisher)) refus.push(`${s.id} : pas de finisher dans une récupération.`);
    for (const bloc of s.blocs) {
      for (const ex of bloc.exercices) {
        const famille = ex.numero === null ? undefined : parNumero.get(ex.numero)?.famille;
        if (famille !== 'mobilite') refus.push(`${s.id} · ${ex.nom} : une récupération ne contient que de la mobilité.`);
      }
    }
    controlerExercices(s);
  }

  // Version bureau : open gym seulement, 1 h au plus, ses propres identifiants d'exercices, et le
  // matériel du bureau seulement (variantes comprises). Le reste des règles est vérifié plus bas.
  for (const s of p.seances) {
    if (!s.bureau) continue;
    if (s.nature !== 'open-gym') {
      refus.push(`${s.id} : une version bureau est réservée aux open gym.`);
      continue;
    }
    if (s.bureau.duree_min > DUREE_BUREAU) refus.push(`${s.id} (bureau) : ${s.bureau.duree_min} min, la version bureau tient en ${DUREE_BUREAU} min, échauffement compris.`);
    const salle = new Set(s.blocs.flatMap((b) => b.exercices.map((e) => e.id)));
    for (const e of s.bureau.blocs.flatMap((b) => b.exercices)) {
      if (salle.has(e.id)) refus.push(`${s.id} (bureau) · ${e.nom} : identifiant ${e.id} déjà pris par la version salle.`);
      for (const x of [e, e.facile, e.dure]) {
        if (!x) continue;
        if (x.numero === null) {
          remarques.push(`${s.id} (bureau) · ${x.nom} : ajout du coach, matériel à vérifier.`);
          continue;
        }
        const liste = parNumero.get(x.numero)?.fiche?.materiel?.liste;
        const manque = liste?.filter((m) => !MATERIEL_BUREAU.has(m.trim().toLowerCase()));
        if (manque?.length) refus.push(`${s.id} (bureau) · ${x.nom} : demande ${manque.join(', ')}, absent de la salle du bureau.`);
      }
    }
  }

  // Chaque open gym est contrôlé tel quel, puis dans sa version bureau, avec les mêmes règles.
  const versions = p.seances.flatMap((s) =>
    s.nature === 'open-gym' && s.bureau
      ? [{ s, id: s.id }, { s: { ...enVersion(s, true), id: `${s.id} (bureau)`, bureau: null }, id: s.id }]
      : [{ s, id: s.id }],
  );
  for (const { s, id } of versions) {
    const memeJour = p.seances.filter((x) => x.jour === s.jour && x.id !== id && dansLeCalendrier(x));
    if (s.nature !== 'open-gym' && s.nature !== 'commune') continue;
    // Une séance commune remplace un open gym : mêmes règles de contenu. Les règles du jour (jour
    // double, veille de course clé…) sont appliquées par l'app le jour où on y va ensemble.
    const commune = s.nature === 'commune';

    if (!commune && memeJour.some((x) => x.nature === 'open-gym')) refus.push(`${s.jour} : deux open gym le même jour.`);
    if (!commune && memeJour.some((x) => x.nature === 'cours')) refus.push(`${s.id} : open gym le jour d'un cours coaché.`);
    if (s.duree_min === null || s.duree_min < 10 || s.duree_min > 120) refus.push(`${s.id} : durée prévue manquante ou hors limites.`);
    if (!s.objectif) remarques.push(`${s.id} : pas d'objectif écrit.`);
    if (s.blocs.length === 0) refus.push(`${s.id} : séance vide.`);
    if (!s.difficulte || !DIFFICULTES.includes(s.difficulte)) refus.push(`${s.id} : difficulté manquante (facile, moyenne ou soutenue).`);

    // Jour double (P4) : course + open gym → l'open gym est court (30 min max) ou de la mobilité.
    if (!commune && memeJour.some((x) => x.nature === 'course')) {
      const mobilite = s.blocs.every((b) => b.exercices.every((e) => e.numero !== null && parNumero.get(e.numero)?.famille === 'mobilite'));
      if (!mobilite && (s.duree_min ?? 99) > 30) refus.push(`${s.id} : jour double avec une course, l'open gym doit être court (30 min max) ou de la mobilité.`);
    }

    // Pas de jambes lourdes la veille d'une course clé.
    const lendemain = commune ? undefined : p.seances.find((x) => x.jour === ajouterJours(s.jour, 1) && x.nature === 'course' && x.cle);
    if (lendemain && estJambesLourdes(s, ctx.bibliotheque)) {
      refus.push(`${s.id} : jambes lourdes la veille de « ${lendemain.titre} » (${lendemain.jour}).`);
    }

    const finishers = s.blocs.filter((b) => b.finisher);
    if (finishers.length > 0 && (!ctx.finisher || ctx.prudent)) refus.push(`${s.id} : pas de finisher pour ce profil.`);
    if (finishers.length > 1) refus.push(`${s.id} : un seul finisher par séance.`);
    if (finishers.length === 1 && !s.blocs[s.blocs.length - 1].finisher) refus.push(`${s.id} : le finisher vient en dernier.`);

    controlerExercices(s);
    if (finishers.length === 1) {
      const minutes = finisherMinutes(finishers[0]);
      if (minutes !== null && minutes !== DUREE_FINISHER) refus.push(`${s.id} : finisher de ${minutes} min au lieu de ${DUREE_FINISHER}.`);
    }
  }

  return { refus, remarques };
}

// Séances à plusieurs (P3, côté groupe) : une séance commune de la semaine a, pour tout le groupe,
// les mêmes blocs de travail (titre et minutes, dans le même ordre, finisher à part) : on avance
// ensemble. Les exercices peuvent différer (variante, exclusions de chacun) : remarque seulement.
// Tout le groupe a ses séances communes, ou personne.
export function controlerCommunes(groupe: readonly { prenom: string; p: Pick<Programme, 'seances'> }[]): Controle {
  const refus: string[] = [];
  const remarques: string[] = [];
  const ids = [...new Set(groupe.flatMap(({ p }) => p.seances.filter((s) => s.nature === 'commune').map((s) => s.id)))].sort();
  const travail = (s: SeancePrevue) => s.blocs.filter((b) => !b.finisher);
  for (const id of ids) {
    const versions = groupe.map(({ prenom, p }) => ({ prenom, s: p.seances.find((x) => x.id === id && x.nature === 'commune') }));
    const manquants = versions.filter((v) => !v.s).map((v) => v.prenom);
    if (manquants.length > 0) refus.push(`${id} : absente chez ${manquants.join(', ')} (tout le groupe ou personne).`);
    const presentes = versions.filter((v): v is { prenom: string; s: SeancePrevue } => v.s !== undefined);
    if (presentes.length < 2) continue;
    const [ref, ...autres] = presentes;
    const forme = (s: SeancePrevue) => travail(s).map((b) => `${b.titre}|${b.duree_min ?? '?'}`).join(' / ');
    for (const v of autres) {
      if (forme(v.s) !== forme(ref.s)) {
        refus.push(`${id} : blocs différents entre ${ref.prenom} (${forme(ref.s)}) et ${v.prenom} (${forme(v.s)}).`);
        continue;
      }
      travail(ref.s).forEach((bloc, i) => {
        const chez = travail(v.s)[i];
        const numeros = (b: Bloc) => b.exercices.map((e) => e.numero ?? e.nom).join(',');
        if (numeros(bloc) !== numeros(chez)) remarques.push(`${id} « ${bloc.titre} » : exercices adaptés pour ${v.prenom} (variante ou exclusion).`);
      });
    }
  }
  return { refus, remarques };
}

// « 10 min » écrit dans le format du finisher (ex. « 10 min, 2 tours »).
export function finisherMinutes(bloc: Bloc): number | null {
  const m = bloc.format?.match(/(\d+)\s*min/);
  return m ? Number(m[1]) : null;
}

// ───────────── Lecture dans l'app ─────────────

export function seancesDuJour(p: Programme | null, jour: string): SeancePrevue[] {
  return p ? p.seances.filter((s) => s.jour === jour && dansLeCalendrier(s)) : [];
}

// La séance de récupération de la semaine de ce jour (rangée au lundi).
export function recuperationDe(p: Programme | null, jour: string): SeancePrevue | undefined {
  if (!p || !FORMAT_JOUR.test(jour)) return undefined;
  const lundi = lundiDe(jour);
  return p.seances.find((s) => s.nature === 'recuperation' && s.jour === lundi);
}

// La prochaine séance d'open gym à partir d'aujourd'hui (comprise).
export function prochainOpenGym(p: Programme | null, jour: string): SeancePrevue | undefined {
  if (!p) return undefined;
  return p.seances
    .filter((s) => s.nature === 'open-gym' && s.jour >= jour)
    .sort((a, b) => a.jour.localeCompare(b.jour))[0];
}

export type JourProgramme = { jour: string; seances: SeancePrevue[] };

// Les sept jours qui commencent à « jour », sans dépasser la fin du programme (la scène d'Aujourd'hui).
export function joursAVenir(p: Programme, jour: string): JourProgramme[] {
  return Array.from({ length: 7 }, (_, i) => ajouterJours(jour, i))
    .filter((j) => j <= p.au)
    .map((j) => ({ jour: j, seances: seancesDuJour(p, j) }));
}

export type SemaineProgramme = { du: string; jours: JourProgramme[] };

export function semainesDuProgramme(p: Programme): SemaineProgramme[] {
  return Array.from({ length: 4 }, (_, semaine) => {
    const du = ajouterJours(p.du, semaine * 7);
    return {
      du,
      jours: Array.from({ length: 7 }, (_, i) => {
        const jour = ajouterJours(du, i);
        return { jour, seances: p.seances.filter((s) => s.jour === jour && dansLeCalendrier(s)) };
      }),
    };
  });
}

// Programme envoyé en avance : jusqu'à son premier lundi, la semaine en cours garde les séances du précédent.
export function enchainer(enCours: Programme, suivant: Programme, aujourdhui: string): Programme {
  const du = lundiDe(aujourdhui);
  return { ...suivant, du, seances: [...enCours.seances.filter((s) => s.jour >= du && s.jour < suivant.du), ...suivant.seances] };
}

// Le programme est épuisé quand sa dernière journée est passée : l'app le dit, n'invente rien.
export function programmeEpuise(p: Programme | null, jour: string): boolean {
  return p !== null && jour > p.au;
}

// Seconde barrière dans l'app : un exercice dont la fiche n'est pas permise au profil (absente de
// SA bibliothèque) n'est pas montré. Pour un profil prudent, un exercice hors bibliothèque non plus.
export function exercicesVisibles(
  bloc: Bloc,
  prudent: boolean,
  fichePermise: (numero: number) => boolean,
): { visibles: ExercicePrevu[]; retires: number } {
  const visibles = bloc.exercices.filter((e) => (e.numero === null ? !prudent : fichePermise(e.numero)));
  return { visibles, retires: bloc.exercices.length - visibles.length };
}

// La variante permise au profil, ou rien. vigilanceDe : la vigilance d'une fiche de SA bibliothèque
// (undefined si elle n'y est pas). Prudent : fiche connue, et pas plus risquée que l'exercice.
export function variantePermise(
  ex: ExercicePrevu,
  niveau: NiveauVariante,
  prudent: boolean,
  vigilanceDe: (numero: number) => Vigilance | undefined,
): Variante | undefined {
  const v = ex[niveau];
  if (!v) return undefined;
  if (v.numero === null) return prudent ? undefined : v;
  if (!prudent) return v;
  return ex.numero !== null && pasPlusRisquee(vigilanceDe(v.numero), vigilanceDe(ex.numero)) ? v : undefined;
}

// L'exercice tel qu'on le fait : la variante choisie à la place du prévu, même identifiant. Un champ
// absent ou null de la variante garde celui de l'exercice.
export function avecVariante(ex: ExercicePrevu, niveau: NiveauVariante | undefined): ExercicePrevu {
  const v = niveau ? ex[niveau] : undefined;
  if (!v) return ex;
  return { ...ex, numero: v.numero, nom: v.nom, source: v.source, volume: v.volume ?? ex.volume, repos: v.repos ?? ex.repos, note: v.note ?? ex.note };
}

export function programmeValide(valeur: unknown): valeur is Programme {
  if (typeof valeur !== 'object' || valeur === null) return false;
  const p = valeur as Partial<Programme>;
  return (
    typeof p.id === 'string' &&
    typeof p.du === 'string' &&
    typeof p.au === 'string' &&
    Array.isArray(p.seances) &&
    p.seances.every((s) => typeof s?.id === 'string' && typeof s.jour === 'string' && Array.isArray(s.blocs))
  );
}

// « Aujourd'hui », « Demain », ou « jeudi 3 décembre ». Sans Intl : même résultat sur tous les iPhone.
const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// Sans « aujourdhui » (null), toujours la date complète : pour « préparé le… », « du… au… ».
const FORMAT_JOUR = /^\d{4}-\d{2}-\d{2}$/;

export function jourEnClair(jour: string, aujourdhui: string | null): string {
  if (!FORMAT_JOUR.test(jour)) return jour;
  if (aujourdhui !== null && FORMAT_JOUR.test(aujourdhui)) {
    if (jour === aujourdhui) return 'Aujourd’hui';
    if (jour === ajouterJours(aujourdhui, 1)) return 'Demain';
  }
  const d = versDate(jour);
  const n = d.getUTCDate();
  return `${NOMS_JOURS[d.getUTCDay()]} ${n === 1 ? '1er' : n} ${NOMS_MOIS[d.getUTCMonth()]}`;
}

// ───────────── Déplacer un open gym (PRD, section 8 ; choix de Curtis, 29/11) ─────────────
//
// Un open gym peut changer de jour dans SA semaine, vers un jour qui respecte les mêmes règles que
// la préparation : pas de cours ni d'autre open gym ce jour-là, au moins un jour de repos complet,
// jour double avec une course seulement si la séance est courte (30 min) ou de la mobilité, pas de
// jambes lourdes la veille d'une course clé, pas deux open gym « soutenue » d'affilée.
// Chaque déplacement est ajouté (jamais modifié) : le plus récent fait foi ; revenir au jour prévu
// est un déplacement comme un autre.

export type Deplacement = { id: string; seanceId: string; vers: string; noteLe: string };

// Le programme tel qu'on le vit : les open gym à leur jour choisi, le jour prévu gardé dans deplaceDe.
// Un déplacement qui ne tient plus (séance disparue à la préparation, autre semaine) est ignoré.
export function appliquerDeplacements(p: Programme, deplacements: readonly Deplacement[]): Programme {
  if (deplacements.length === 0) return p;
  const dernier = new Map<string, Deplacement>();
  for (const d of [...deplacements].sort((a, b) => a.noteLe.localeCompare(b.noteLe))) dernier.set(d.seanceId, d);
  return {
    ...p,
    seances: p.seances.map((s) => {
      const d = dernier.get(s.id);
      if (!d || s.nature !== 'open-gym' || !FORMAT_JOUR.test(d.vers) || lundiDe(d.vers) !== lundiDe(s.jour) || d.vers === s.jour) return s;
      return { ...s, jour: d.vers, deplaceDe: s.jour };
    }),
  };
}

export type JourPossible = { jour: string; possible: boolean; actuel: boolean; raison: string | null };

// Pourquoi cet open gym (tel qu'il est écrit) ne peut pas avoir lieu ce jour-là de sa semaine ; null
// s'il le peut. Ses autres séances restent où elles sont. Sert à déplacer, et à vérifier qu'une
// séance commune peut prendre sa place (src/regles/ensemble.ts).
export function raisonJourImpossible(
  p: Programme,
  seance: SeancePrevue,
  jour: string,
  aujourdhui: string,
  bibliotheque: Contexte['bibliotheque'],
): string | null {
  const lundi = lundiDe(seance.jour);
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  if (!jours.includes(jour)) return 'Pas dans la même semaine.';
  const autres = p.seances.filter((s) => s.id !== seance.id && dansLeCalendrier(s) && jours.includes(s.jour));
  const parNumero = new Map(bibliotheque.map((e) => [e.numero, e]));
  const mobilite = seance.blocs.length > 0 && seance.blocs.every((b) => b.exercices.every((e) => e.numero !== null && parNumero.get(e.numero)?.famille === 'mobilite'));

  if (jour < aujourdhui) return 'Jour passé.';
  const ceJour = autres.filter((s) => s.jour === jour);
  if (ceJour.some((s) => s.nature === 'open-gym')) return 'Déjà un open gym ce jour-là.';
  const cours = ceJour.find((s) => s.nature === 'cours');
  if (cours) return cours.reserve ? `${cours.titre} ce jour-là.` : 'Cours coaché ce jour-là.';
  const repos = jours.filter((j) => j !== jour && !autres.some((s) => s.jour === j));
  if (repos.length === 0) return 'C’est ton seul jour de repos de la semaine.';
  if (ceJour.some((s) => s.nature === 'course') && !mobilite && (seance.duree_min ?? 99) > 30) {
    return 'Course ce jour-là : en jour double, l’open gym doit durer 30 min au plus.';
  }
  const lendemain = p.seances.find((s) => s.jour === ajouterJours(jour, 1) && s.nature === 'course' && s.cle);
  if (lendemain && estJambesLourdes(seance, bibliotheque)) return `Jambes lourdes la veille de « ${lendemain.titre} ».`;
  if (seance.difficulte === 'soutenue') {
    const voisine = autres.find((s) => s.nature === 'open-gym' && s.difficulte === 'soutenue' && (s.jour === ajouterJours(jour, -1) || s.jour === ajouterJours(jour, 1)));
    if (voisine) return 'Deux séances soutenues d’affilée.';
  }
  return null;
}

// Une séance commune (src/regles/ensemble.ts) peut-elle prendre la place de cet open gym, ce jour-là, pour moi ? Mêmes règles
// que pour déplacer un open gym (jour double, jambes lourdes la veille d'une course clé, deux séances
// soutenues d'affilée…), appliquées au contenu de la séance commune. null : possible ; sinon la raison.
export function raisonCommuneImpossible(
  p: Programme,
  commune: SeancePrevue,
  remplace: SeancePrevue,
  jour: string,
  aujourdhui: string,
  bibliotheque: Contexte['bibliotheque'],
): string | null {
  const aSaPlace: SeancePrevue = { ...remplace, blocs: commune.blocs, duree_min: commune.duree_min, difficulte: commune.difficulte ?? null };
  return raisonJourImpossible(p, aSaPlace, jour, aujourdhui, bibliotheque);
}

// Les 7 jours de la semaine de l'open gym, chacun possible ou non (avec la raison, en clair).
// `p` est le programme déjà déplacé (appliquerDeplacements). Son jour actuel est toujours possible.
export function joursPossibles(
  p: Programme,
  seanceId: string,
  aujourdhui: string,
  bibliotheque: Contexte['bibliotheque'],
): JourPossible[] {
  const seance = p.seances.find((s) => s.id === seanceId && s.nature === 'open-gym');
  if (!seance) return [];
  const lundi = lundiDe(seance.jour);
  return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i)).map((jour) => {
    if (jour === seance.jour) return { jour, possible: true, actuel: true, raison: null };
    const raison = raisonJourImpossible(p, seance, jour, aujourdhui, bibliotheque);
    return { jour, possible: raison === null, actuel: false, raison };
  });
}

// ───────────── Statut d'une séance dans la semaine (PRD, section 8) ─────────────
//
// Seuls les open gym ont un statut : c'est ce que l'app propose et valide. Le contenu des cours et
// les sorties de course ne sont pas suivis ici (l'app n'invente rien).
// « Manqué » dès le lendemain, sans reproche ; une validation faite après coup le remplace.
export type Statut = 'fait' | 'pas-fait' | 'manque' | 'aujourdhui' | 'prevu';
export type ValidationVue = { seanceId: string; faite: boolean; date: string };

export function statutSeance(s: Pick<SeancePrevue, 'id' | 'jour'>, validations: readonly ValidationVue[], aujourdhui: string): Statut {
  const v = validations.findLast((x) => x.seanceId === s.id);
  if (v) return v.faite ? 'fait' : 'pas-fait';
  if (s.jour < aujourdhui) return 'manque';
  return s.jour === aujourdhui ? 'aujourdhui' : 'prevu';
}

// Le programme de base d'un proche (src/regles/base.ts), par opposition à celui que le Mac prépare.
export const estDeBase = (programmeId: string) => programmeId.startsWith('base-');

// Ce qui compte dans la régularité : l'open gym (choix de Curtis, 28/11) ; chez un proche, ses courses aussi.
export const seanceSuivie = (s: Pick<SeancePrevue, 'nature'>, programmeId: string) => s.nature === 'open-gym' || (s.nature === 'course' && estDeBase(programmeId));

// « Open gym : 1 sur 2 cette semaine ».
export function compteOpenGym(semaine: SemaineProgramme, validations: readonly ValidationVue[], aujourdhui: string, programmeId: string): { faits: number; prevus: number } {
  const og = semaine.jours.flatMap((j) => j.seances).filter((s) => seanceSuivie(s, programmeId));
  return { faits: og.filter((s) => statutSeance(s, validations, aujourdhui) === 'fait').length, prevus: og.length };
}

// Un open gym se déplace tant qu'il n'est ni passé ni validé.
export function deplacable(s: SeancePrevue, validations: readonly ValidationVue[], aujourdhui: string): boolean {
  return s.nature === 'open-gym' && s.jour >= aujourdhui && !validations.some((v) => v.seanceId === s.id);
}

export function deplacementValide(v: unknown): v is Deplacement {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Partial<Deplacement>;
  return typeof d.id === 'string' && typeof d.seanceId === 'string' && typeof d.vers === 'string' && FORMAT_JOUR.test(d.vers) && typeof d.noteLe === 'string';
}
