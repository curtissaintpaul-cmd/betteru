// Forme du jour et versions adaptées de la séance (PRD, section 4). Fonctions pures, testées.
//
// Cinq critères, 20 secondes : énergie, fatigue, récupération, gêne (et sa zone), temps disponible.
// L'app en tire une couleur [P5], puis la version de la séance, avec des règles fixes (aucune IA) :
//   orange (aucun critère mauvais)     → complète ;
//   jaune  (un critère mauvais)        → allégée : une série ou un tour de moins, pas de finisher,
//                                        un cran plus léger sur la charge ;
//   bleu   (deux ou trois mauvais)     → la récupération de la semaine (mobilité douce), ou repos.
// La gêne passe avant tout : avec une zone, les exercices qui la sollicitent sont retirés et la
// couleur est au mieux jaune ; sans zone, version récupération. L'échauffement est toujours gardé :
// ce qui y sollicite la zone se fait en douceur.
// Le temps disponible raccourcit ensuite [P6] : finisher, puis retour au calme, puis une série de
// moins au travail principal. L'échauffement n'est jamais retiré.
//
// Une version adaptée ne fait que retirer ou réduire : elle n'ajoute jamais un exercice, donc ne
// contourne jamais la prudence de Malaurie. La récupération, elle, a passé le même contrôle que le
// reste du programme.
import type { Famille } from './bibliotheque';
import type { Bloc, ExercicePrevu, SeancePrevue } from './programme';

export type Energie = 'faible' | 'moyenne' | 'elevee';
export type Fatigue = 'faible' | 'moyenne' | 'forte';
export type Recuperation = 'mauvaise' | 'moyenne' | 'bonne';
export type Zone = 'genou' | 'cheville' | 'hanche' | 'bas-du-dos' | 'epaule' | 'poignet-coude' | 'ventre';
export type Temps = 15 | 30 | 45 | 60; // 60 = « 60 min ou plus »

export type FormeDuJour = {
  id: string; // créé sur l'iPhone : un envoi en double ne crée jamais de doublon
  jour: string; // AAAA-MM-JJ
  noteeLe: string; // ISO
  energie: Energie;
  fatigue: Fatigue;
  recuperation: Recuperation;
  gene: boolean;
  zone: Zone | null; // seulement avec une gêne, facultative
  temps: Temps;
};

export type Couleur = 'orange' | 'jaune' | 'bleu';
export type Version = 'complete' | 'allegee' | 'recuperation' | 'repos';

export const ENERGIES: readonly { valeur: Energie; libelle: string }[] = [
  { valeur: 'faible', libelle: 'Faible' },
  { valeur: 'moyenne', libelle: 'Moyenne' },
  { valeur: 'elevee', libelle: 'Élevée' },
];
export const FATIGUES: readonly { valeur: Fatigue; libelle: string }[] = [
  { valeur: 'faible', libelle: 'Faible' },
  { valeur: 'moyenne', libelle: 'Moyenne' },
  { valeur: 'forte', libelle: 'Forte' },
];
export const RECUPERATIONS: readonly { valeur: Recuperation; libelle: string }[] = [
  { valeur: 'mauvaise', libelle: 'Mauvaise' },
  { valeur: 'moyenne', libelle: 'Moyenne' },
  { valeur: 'bonne', libelle: 'Bonne' },
];
export const ZONES: readonly { valeur: Zone; libelle: string }[] = [
  { valeur: 'genou', libelle: 'Genou' },
  { valeur: 'cheville', libelle: 'Cheville' },
  { valeur: 'hanche', libelle: 'Hanche' },
  { valeur: 'bas-du-dos', libelle: 'Bas du dos' },
  { valeur: 'epaule', libelle: 'Épaule' },
  { valeur: 'poignet-coude', libelle: 'Poignet ou coude' },
  { valeur: 'ventre', libelle: 'Ventre' },
];
export const TEMPS: readonly { valeur: Temps; libelle: string }[] = [
  { valeur: 15, libelle: '15 min' },
  { valeur: 30, libelle: '30 min' },
  { valeur: 45, libelle: '45 min' },
  { valeur: 60, libelle: '60 et +' },
];

// ───────────── Couleur [P5] ─────────────

export function criteresMauvais(f: Pick<FormeDuJour, 'energie' | 'fatigue' | 'recuperation'>): number {
  return Number(f.energie === 'faible') + Number(f.fatigue === 'forte') + Number(f.recuperation === 'mauvaise');
}

export function couleurForme(f: Pick<FormeDuJour, 'energie' | 'fatigue' | 'recuperation' | 'gene' | 'zone'>): Couleur {
  const mauvais = criteresMauvais(f);
  const base: Couleur = mauvais === 0 ? 'orange' : mauvais === 1 ? 'jaune' : 'bleu';
  if (!f.gene) return base;
  if (f.zone === null) return 'bleu'; // gêne sans zone : version récupération
  return base === 'orange' ? 'jaune' : base; // au mieux jaune
}

export function versionDeCouleur(c: Couleur): Version {
  return c === 'orange' ? 'complete' : c === 'jaune' ? 'allegee' : 'recuperation';
}

// ───────────── Zones de gêne ─────────────
// Table fixe : une zone est sollicitée par un exercice si ses muscles, sa famille ou son nom le
// disent. En cas de doute (fiche inconnue, muscles non renseignés, « corps entier »), on considère
// la zone sollicitée : l'exercice est retiré.

type RegleZone = { muscles: RegExp; familles: readonly Famille[]; noms: RegExp };

const REGLES_ZONES: Record<Zone, RegleZone> = {
  genou: {
    muscles: /quadriceps|genou|cuisse|jambes|ischio|tibia/i,
    familles: ['jambes', 'sauts'],
    noms: /squat|fente|saut|jump|step|box|wall ball|thruster|chaise|burpee/i,
  },
  cheville: {
    muscles: /mollet|cheville|pied|tibia/i,
    familles: ['sauts'],
    noms: /saut|jump|corde|pointe|burpee|course|step/i,
  },
  hanche: {
    muscles: /fessier|hanche|adducteur|intérieur des cuisses/i,
    familles: [],
    noms: /squat|fente|pont|soulevé|swing|pigeon|90\/90|step/i,
  },
  'bas-du-dos': {
    muscles: /bas du dos|lombaire|colonne|chaîne postérieure|ischio|arrière des cuisses/i,
    familles: [],
    noms: /soulevé|swing|rowing|good morning|superman|deadlift|rdl|wall ball|thruster|bûcheron/i,
  },
  epaule: {
    muscles: /épaule|pectora|trapèze|omoplate|dorsau|haut du dos/i,
    familles: [],
    noms: /développé|pompe|traction|tirage|halo|wall ball|thruster|burpee|planche|suspension|écarté|moulin/i,
  },
  'poignet-coude': {
    muscles: /avant-bras|main|biceps|triceps|bras/i,
    familles: ['bras'],
    noms: /pompe|planche|burpee|curl|extension|développé|appui|suspension|traction|farmer|quatre pattes|bird dog/i,
  },
  ventre: {
    muscles: /abdo|tronc|oblique|ventre|gainage/i,
    familles: ['gainage'],
    noms: /planche|gainage|crunch|relevé|hollow|cocon|toe|v-up|sit-up|pieds à l'haltère/i,
  },
};

const TOUT_LE_CORPS = /corps entier|tout le corps/i;

export type FicheZone = { famille: Famille; muscles: readonly string[] };

export function sollicite(ex: Pick<ExercicePrevu, 'nom' | 'numero'>, fiche: FicheZone | undefined, zone: Zone): boolean {
  if (ex.numero === null || !fiche) return true; // inconnu : dans le doute, on retire
  const regle = REGLES_ZONES[zone];
  if (regle.familles.includes(fiche.famille)) return true;
  if (regle.noms.test(ex.nom)) return true;
  if (fiche.muscles.length === 0) return true; // muscles non renseignés : dans le doute
  return fiche.muscles.some((m) => TOUT_LE_CORPS.test(m) || regle.muscles.test(m));
}

// ───────────── Alléger ─────────────

// « 3 × 10 » → « 2 × 10 » ; « 2 × 12 à 15 par jambe » → « 1 × 12 à 15 par jambe » ; sinon inchangé.
export function allegerVolume(volume: string | null): string | null {
  if (!volume) return volume;
  return volume.replace(/^\s*(\d+)(\s*×)/, (_, n: string, x: string) => `${Math.max(1, Number(n) - 1)}${x}`);
}

// « 3 tours » → « 2 tours » ; « 3 à 4 tours » → « 2 à 3 tours » ; « 3 séries par exercice » →
// « 2 séries par exercice » ; « AMRAP 20 min » → « AMRAP 15 min » ; un seul tour reste un tour.
export function allegerFormat(format: string | null): string | null {
  if (!format) return format;
  const moins = (n: string) => String(Math.max(1, Number(n) - 1));
  let f = format.replace(/(\d+)\s*à\s*(\d+)(\s*(?:tours|séries))/, (_, a: string, b: string, u: string) =>
    Number(a) <= 1 ? `${a} à ${b}${u}` : `${moins(a)} à ${moins(b)}${u}`,
  );
  if (f === format) {
    f = format.replace(/(\d+)(\s*)(tours|séries)/, (_, n: string, e: string, u: string) => {
      const m = moins(n);
      return `${m}${e}${m === '1' ? u.slice(0, -1) : u}`; // « 1 série », « 1 tour »
    });
  }
  if (f === format) f = format.replace(/(AMRAP|EMOM)\s*(\d+)\s*min/i, (_, t: string, n: string) => `${t} ${Math.max(5, Math.round((Number(n) * 0.75) / 5) * 5)} min`);
  return f;
}

// Part du temps qui reste après allègement (pour les minutes du bloc).
function facteurAllegement(bloc: Bloc): number {
  const parFormat = bloc.format?.match(/(\d+)(?:\s*à\s*(\d+))?\s*(?:tours|séries)/);
  if (parFormat) {
    const n = Number(parFormat[2] ?? parFormat[1]);
    return n <= 1 ? 1 : (n - 1) / n;
  }
  const volumes = bloc.exercices.map((e) => e.volume?.match(/^\s*(\d+)\s*×/)).filter((m): m is RegExpMatchArray => m !== null);
  if (volumes.length > 0) {
    const n = Math.max(...volumes.map((m) => Number(m[1])));
    return n <= 1 ? 1 : (n - 1) / n;
  }
  if (/AMRAP|EMOM/i.test(bloc.format ?? '')) return 0.75;
  return 1;
}

const PLUS_LEGER = 'Un cran plus léger que d’habitude.';

function allegerBloc(bloc: Bloc, plusLeger: (ex: ExercicePrevu) => boolean): Bloc {
  const facteur = facteurAllegement(bloc);
  return {
    ...bloc,
    format: allegerFormat(bloc.format),
    duree_min: typeof bloc.duree_min === 'number' ? Math.max(1, Math.round(bloc.duree_min * facteur)) : bloc.duree_min,
    exercices: bloc.exercices.map((ex) => ({
      ...ex,
      volume: allegerVolume(ex.volume),
      note: plusLeger(ex) && !ex.note?.includes(PLUS_LEGER) ? [ex.note, PLUS_LEGER].filter(Boolean).join(' ') : ex.note,
    })),
  };
}

// ───────────── Adapter la séance ─────────────

export type Contexte = {
  recuperation: SeancePrevue | undefined; // celle de la semaine
  fiche: (numero: number) => FicheZone | undefined;
  estBlocDeTravail: (bloc: Pick<Bloc, 'titre' | 'finisher'>) => boolean;
  aNoter: (ex: ExercicePrevu, bloc: Bloc) => boolean; // où la charge compte (« un cran plus léger »)
};

export type Adaptation = {
  version: Version;
  couleur: Couleur | null; // null : forme non renseignée
  seance: SeancePrevue | null; // null : repos conseillé
  changements: string[]; // en clair, dans l'ordre
  retires: { nom: string; raison: string }[];
  dureeMin: number | null; // estimée après adaptation
};

export function dureeDe(s: Pick<SeancePrevue, 'blocs' | 'duree_min'>): number | null {
  if (s.blocs.length > 0 && s.blocs.every((b) => typeof b.duree_min === 'number')) {
    return s.blocs.reduce((n, b) => n + (b.duree_min ?? 0), 0);
  }
  return s.duree_min;
}

const NOM_ZONE: Record<Zone, string> = {
  genou: 'au genou',
  cheville: 'à la cheville',
  hanche: 'à la hanche',
  'bas-du-dos': 'au bas du dos',
  epaule: 'à l’épaule',
  'poignet-coude': 'au poignet ou au coude',
  ventre: 'au ventre',
};

export function adapterSeance(seance: SeancePrevue, forme: FormeDuJour | null, ctx: Contexte): Adaptation {
  if (!forme) {
    return { version: 'complete', couleur: null, seance, changements: [], retires: [], dureeMin: dureeDe(seance) };
  }
  const couleur = couleurForme(forme);
  const version = versionDeCouleur(couleur);
  const changements: string[] = [];
  const retires: Adaptation['retires'] = [];

  let base: SeancePrevue;
  if (version === 'recuperation') {
    if (!ctx.recuperation) {
      return {
        version: 'repos',
        couleur,
        seance: null,
        changements: ['Pas de séance de récupération prévue cette semaine : repos conseillé aujourd’hui.'],
        retires: [],
        dureeMin: null,
      };
    }
    // Même identifiant que la séance du jour : c'est elle qu'on valide, en version récupération.
    base = { ...ctx.recuperation, id: seance.id, jour: seance.jour };
    changements.push('Version récupération : mobilité douce à la place de la séance prévue. Le repos est aussi une bonne option.');
  } else {
    base = seance;
  }

  // 1. Gêne : on retire ce qui sollicite la zone, dans le doute aussi. Sauf l'échauffement, qu'on
  //    garde toujours (Curtis, 28/11) : ses exercices qui sollicitent la zone se font en douceur.
  let blocs: Bloc[] = base.blocs.map((b) => ({ ...b, exercices: [...b.exercices] }));
  if (forme.gene && forme.zone) {
    const zone = forme.zone;
    const raison = `gêne ${NOM_ZONE[zone]}`;
    const premierTravail = blocs.findIndex((b) => ctx.estBlocDeTravail(b));
    const estEchauffement = (i: number) => premierTravail > 0 && i < premierTravail; // avant le travail
    let enDouceur = 0;
    blocs = blocs.map((b, i) => {
      const touche = (ex: ExercicePrevu) => sollicite(ex, ex.numero === null ? undefined : ctx.fiche(ex.numero), zone);
      if (estEchauffement(i)) {
        return {
          ...b,
          exercices: b.exercices.map((ex) => {
            if (!touche(ex)) return ex;
            enDouceur += 1;
            const conseil = `En douceur ${NOM_ZONE[zone]} : sans douleur, sinon passe-le.`;
            return { ...ex, note: [ex.note, conseil].filter(Boolean).join(' ') };
          }),
        };
      }
      const gardes = b.exercices.filter((ex) => {
        const t = touche(ex);
        if (t) retires.push({ nom: ex.nom, raison });
        return !t;
      });
      // Les minutes du bloc suivent ce qui reste.
      const part = b.exercices.length === 0 ? 1 : gardes.length / b.exercices.length;
      return {
        ...b,
        exercices: gardes,
        duree_min: typeof b.duree_min === 'number' && gardes.length > 0 ? Math.max(1, Math.round(b.duree_min * part)) : b.duree_min,
      };
    });
    blocs = blocs.filter((b) => b.exercices.length > 0);
    if (retires.length > 0) changements.push(`${retires.length} exercice${retires.length > 1 ? 's' : ''} retiré${retires.length > 1 ? 's' : ''} : ${raison}.`);
    if (enDouceur > 0) changements.push(`Échauffement gardé : ${enDouceur > 1 ? 'les mouvements qui sollicitent' : 'le mouvement qui sollicite'} la zone se ${enDouceur > 1 ? 'font' : 'fait'} en douceur.`);
  }

  const plusLeger = (b: Bloc) => (ex: ExercicePrevu) => ctx.aNoter(ex, b);
  const allegerTravail = () => {
    blocs = blocs.map((b) => (ctx.estBlocDeTravail(b) && !b.finisher ? allegerBloc(b, plusLeger(b)) : b));
  };

  // 2. Jaune : allégée.
  if (version === 'allegee') {
    const avant = blocs.length;
    blocs = blocs.filter((b) => !b.finisher);
    allegerTravail();
    changements.push(`Version allégée : une série ou un tour de moins, un cran plus léger sur la charge${blocs.length < avant ? ', pas de finisher' : ''}.`);
  }

  // 3. Temps disponible [P6].
  const total = () => dureeDe({ blocs, duree_min: null });
  if (forme.temps < 60 && total() !== null && (total() ?? 0) > forme.temps) {
    const premierTravail = blocs.findIndex((b) => ctx.estBlocDeTravail(b));
    const etapes: { quoi: string; faire: () => boolean }[] = [
      {
        quoi: 'finisher retiré',
        faire: () => {
          const n = blocs.length;
          blocs = blocs.filter((b) => !b.finisher);
          return blocs.length < n;
        },
      },
      {
        quoi: 'retour au calme retiré',
        faire: () => {
          const n = blocs.length;
          blocs = blocs.filter((b, i) => ctx.estBlocDeTravail(b) || premierTravail < 0 || i < premierTravail);
          return blocs.length < n;
        },
      },
      ...[1, 2, 3].map(() => ({
        quoi: 'une série de moins au travail principal',
        faire: () => {
          const avant = JSON.stringify(blocs);
          allegerTravail();
          return JSON.stringify(blocs) !== avant;
        },
      })),
    ];
    const faits: string[] = [];
    for (const etape of etapes) {
      if ((total() ?? 0) <= forme.temps) break;
      if (etape.faire() && !faits.includes(etape.quoi)) faits.push(etape.quoi);
    }
    if (faits.length > 0) changements.push(`Pour tenir en ${forme.temps} min : ${faits.join(', ')}.`);
    if ((total() ?? 0) > forme.temps) changements.push(`Même raccourcie, elle dure environ ${total()} min.`);
  }

  const dureeMin = total() ?? base.duree_min;
  return {
    version,
    couleur,
    seance: { ...base, blocs, duree_min: dureeMin },
    changements,
    retires,
    dureeMin,
  };
}

// Ce que dit la carte : « Séance complète proposée », « Version allégée proposée »…
export function phraseVersion(v: Version | null): string {
  switch (v) {
    case 'complete':
      return 'Séance complète proposée';
    case 'allegee':
      return 'Version allégée proposée';
    case 'recuperation':
      return 'Récupération ou mobilité douce';
    case 'repos':
      return 'Repos conseillé';
    default:
      return 'Forme non renseignée · séance complète';
  }
}

// Une forme relue (poche, casier) : on ne garde que ce qui a la bonne forme.
export function formeValide(v: unknown): v is FormeDuJour {
  if (typeof v !== 'object' || v === null) return false;
  const f = v as Partial<FormeDuJour>;
  return (
    typeof f.id === 'string' &&
    typeof f.jour === 'string' &&
    typeof f.noteeLe === 'string' &&
    ENERGIES.some((e) => e.valeur === f.energie) &&
    FATIGUES.some((e) => e.valeur === f.fatigue) &&
    RECUPERATIONS.some((e) => e.valeur === f.recuperation) &&
    typeof f.gene === 'boolean' &&
    (f.zone === null || ZONES.some((z) => z.valeur === f.zone)) &&
    (f.gene || f.zone === null) &&
    TEMPS.some((t) => t.valeur === f.temps)
  );
}
