// La séance du jour expliquée (PRD, section 7 « Avant »). Fonctions pures, testées.
//
// Tout vient de ce qui existe déjà : les fiches de la bibliothèque (à quoi sert l'exercice, les
// muscles) et la difficulté écrite par le coach à la préparation. Rien n'est deviné : une fiche
// sans muscles ne compte pas, une séance sans difficulté n'en affiche pas.
import type { Bloc, Difficulte } from './programme';

// « Muscles : fessiers, épaules, dos… » : les muscles du travail principal (et du finisher), les
// plus sollicités d'abord. Les fiches écrivent parfois le même muscle de deux façons
// (« triceps » et « triceps (arrière des bras) », ou « ischio-jambiers (arrière des cuisses) » et
// « arrière des cuisses (ischio-jambiers) ») : on les réunit, en gardant le nom avec sa traduction.
export function musclesCibles(
  blocs: readonly Pick<Bloc, 'titre' | 'finisher' | 'exercices'>[],
  musclesDe: (numero: number) => readonly string[] | undefined,
  estBlocDeTravail: (bloc: Pick<Bloc, 'titre' | 'finisher'>) => boolean,
  maximum = 6,
): string[] {
  type Groupe = { termes: Set<string>; nom: string; compte: number; ordre: number };
  const groupes: Groupe[] = [];
  let ordre = 0;
  for (const bloc of blocs) {
    if (!estBlocDeTravail(bloc)) continue;
    for (const ex of bloc.exercices) {
      if (ex.numero === null) continue;
      const vus = new Set<Groupe>(); // un exercice compte une fois par muscle
      for (const brut of musclesDe(ex.numero) ?? []) {
        const nom = brut.trim();
        if (!nom) continue;
        const termes = termesDe(nom);
        let groupe = groupes.find((g) => termes.some((t) => g.termes.has(t)));
        if (!groupe) {
          groupe = { termes: new Set(), nom, compte: 0, ordre: ordre++ };
          groupes.push(groupe);
        }
        termes.forEach((t) => groupe.termes.add(t));
        if (nom.includes('(') && !groupe.nom.includes('(')) groupe.nom = nom;
        if (!vus.has(groupe)) {
          groupe.compte += 1;
          vus.add(groupe);
        }
      }
    }
  }
  return groupes
    .sort((a, b) => b.compte - a.compte || a.ordre - b.ordre)
    .slice(0, maximum)
    .map((g) => g.nom);
}

// « ischio-jambiers (arrière des cuisses) » → ['ischio-jambiers', 'arrière des cuisses'].
function termesDe(nom: string): string[] {
  const m = nom.toLowerCase().match(/^([^(]+?)\s*(?:\(([^)]+)\))?\s*$/);
  if (!m) return [nom.toLowerCase()];
  return [m[1], m[2]].filter((t): t is string => Boolean(t)).map((t) => t.trim());
}

export function difficulteEnClair(d: Difficulte | null | undefined): string | undefined {
  return d ? `difficulté ${d}` : undefined;
}
