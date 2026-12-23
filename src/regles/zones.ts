// Zones du corps travaillées par une séance, pour l'affiche d'Aujourd'hui (idée de Curtis du 06/12 :
// « une flèche explique ce que le prochain entraînement va travailler »).
// Source : les muscles éclairés sur les illustrations de chaque exercice (apparence/illustrations.ts).

export type Zone = 'cuisses' | 'fessiers' | 'mollets' | 'dos' | 'epaules' | 'pectoraux' | 'bras' | 'abdos';

export const NOM_ZONE: Record<Zone, string> = {
  cuisses: 'Cuisses',
  fessiers: 'Fessiers',
  mollets: 'Mollets',
  dos: 'Dos',
  epaules: 'Épaules',
  pectoraux: 'Pectoraux',
  bras: 'Bras',
  abdos: 'Abdos',
};

// Les muscles tels qu'écrits dans le plan des illustrations → la zone montrée à l'écran.
const ZONE_DU_MUSCLE: Record<string, Zone> = {
  'les fessiers': 'fessiers',
  'le côté de la hanche (moyen fessier)': 'fessiers',
  "l'avant des cuisses (quadriceps)": 'cuisses',
  "l'arrière des cuisses (ischio-jambiers)": 'cuisses',
  "l'intérieur des cuisses": 'cuisses',
  'les mollets': 'mollets',
  'le devant du tibia': 'mollets',
  "le haut du dos et l'arrière des épaules": 'dos',
  'les grands dorsaux': 'dos',
  'le bas du dos': 'dos',
  'les trapèzes': 'dos',
  'les épaules': 'epaules',
  'les pectoraux': 'pectoraux',
  "l'arrière des bras (triceps)": 'bras',
  "l'avant des bras (biceps)": 'bras',
  'les avant-bras': 'bras',
  'les abdominaux': 'abdos',
  'les obliques (côtés du ventre)': 'abdos',
  "l'avant des hanches": 'abdos',
};

// Un jour de course, l'avatar montre les jambes.
export const ZONES_COURSE: readonly Zone[] = ['cuisses', 'mollets'];

export function zoneDuMuscle(muscle: string): Zone | undefined {
  return ZONE_DU_MUSCLE[muscle];
}

// Les zones d'un exercice, pour la page Exercices : les muscles de ses illustrations, sinon ceux écrits dans sa fiche.
const DANS_LA_FICHE: readonly [RegExp, Zone][] = [
  [/fessier|côté de la hanche/, 'fessiers'],
  [/cuisse|quadriceps|ischio|adducteur|jambes/, 'cuisses'],
  [/mollet|tibia|cheville/, 'mollets'],
  [/\bdos\b|dorsa|trapèze|omoplate|colonne|arrière des épaules/, 'dos'],
  [/^(?!arrière).*épaules/, 'epaules'],
  [/pector/, 'pectoraux'],
  [/bras|biceps|triceps/, 'bras'],
  [/abdo|oblique|ventre|tronc|gainage|fléchisseurs? de hanche/, 'abdos'],
];
export function zonesExercice(illustres: readonly string[] | undefined, ecrits: readonly string[]): Zone[] {
  const zones = illustres
    ? illustres.map(zoneDuMuscle)
    : ecrits.flatMap((m) => DANS_LA_FICHE.filter(([mot]) => mot.test(m.replace(/ *\(.*\)/, '').toLowerCase())).map(([, z]) => z));
  return [...new Set(zones)].filter((z): z is Zone => z !== undefined);
}

// Les exercices d'une zone : ceux qui ont une image d'abord, et parmi eux ceux qui la visent le plus.
type AvecMuscles = { numero: number; fiche: { muscles: { liste: readonly string[] } } };
export function exercicesDeLaZone<E extends AvecMuscles>(exercices: readonly E[], zone: Zone, muscles: Record<number, readonly string[]>): E[] {
  return exercices
    .map((e) => ({ e, zones: zonesExercice(muscles[e.numero], e.fiche.muscles.liste), image: muscles[e.numero] ? 0 : 1 }))
    .filter((x) => x.zones.includes(zone))
    .sort((a, b) => a.image - b.image || a.zones.length - b.zones.length)
    .map((x) => x.e);
}

// Les deux zones les plus sollicitées par la séance (nombre d'exercices qui les touchent),
// à égalité l'ordre de la séance. Un exercice sans illustration ne compte pas.
export function zonesDeSeance(numeros: readonly (number | null | undefined)[], muscles: Record<number, readonly string[]>, combien = 2): Zone[] {
  const compte = new Map<Zone, number>();
  for (const n of numeros) {
    if (n == null) continue;
    const zones = new Set((muscles[n] ?? []).map(zoneDuMuscle).filter((z): z is Zone => z !== undefined));
    for (const z of zones) compte.set(z, (compte.get(z) ?? 0) + 1);
  }
  // Map garde l'ordre d'insertion : le tri stable laisse l'ordre de la séance à égalité.
  return [...compte.entries()].sort((a, b) => b[1] - a[1]).slice(0, combien).map(([z]) => z);
}

// Les blocs qui disent ce que la séance travaille : ni l'échauffement ni le finisher (court bloc de fin,
// souvent du gainage). Une séance qui n'a que ça (mobilité, récupération) garde tous ses blocs.
type Bloc<E> = { titre: string; finisher: boolean; exercices: readonly E[] };
export function exercicesPrincipaux<E>(blocs: readonly Bloc<E>[]): E[] {
  const principaux = blocs.filter((b) => !b.finisher && !/^échauffement/i.test(b.titre.trim()));
  return (principaux.length ? principaux : blocs).flatMap((b) => b.exercices);
}

// Ce que la séance travaille, et le mot géant de son affiche : la zone au nom le plus court (« DOS »).
// Le titre commande : le dos force autant que les cuisses au squat, mais « Bas du corps » ne s'affiche pas « DOS ».
const BAS: readonly Zone[] = ['cuisses', 'fessiers', 'mollets'];
export function afficheDeSeance(blocs: readonly Bloc<{ numero: number | null }>[], muscles: Record<number, readonly string[]>, titre: string): { mot: string; zones: string[] } {
  const toutes = zonesDeSeance(exercicesPrincipaux(blocs).map((e) => e.numero), muscles, Infinity);
  const bas = /^(bas du corps|jambes|genoux)/i.test(titre);
  const annoncees = bas || /^haut du corps/i.test(titre) ? toutes.filter((z) => BAS.includes(z) === bas) : toutes;
  const zones = (annoncees.length ? annoncees : toutes).slice(0, 2).map((z) => NOM_ZONE[z]);
  const mot = /^corps entier/i.test(titre) ? 'Corps' : [...zones].sort((a, b) => a.length - b.length)[0];
  return { mot: (mot ?? (bas ? 'Cuisses' : 'Gym')).toUpperCase(), zones };
}
