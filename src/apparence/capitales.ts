// La place que prend un mot en capitales dans la police des titres (Aileron Heavy), en part de sa taille. L'iPhone réduit
// de lui-même un mot trop large ; un navigateur, lui, le coupe (« MEU… » pour « Meute », vu le 24/12).
const LARGEURS: readonly (readonly [string, number])[] = [
  [' ', 0.19], ['IÎÏ-’\'.!', 0.3], ['FJLSEPTZÉÈÊËY0123456789', 0.64], ['BRAXÀÂ', 0.69], ['KUVÙÛÜCÇ', 0.72], ['DGHNOQÔÖ', 0.78], ['M', 0.91],
];
const largeurDe = (lettre: string) => LARGEURS.find(([lettres]) => lettres.includes(lettre))?.[1] ?? 1;

// `moyenne` : la largeur d'une lettre qu'on compte au moins, pour que deux mots de même longueur aient la même taille.
// `serre` : l'espace entre les lettres (négatif : serrées).
export function largeurMot(mot: string, moyenne: number, serre: number): number {
  const lettres = [...mot];
  return Math.max(moyenne, moyenne * lettres.length, lettres.reduce((total, l) => total + largeurDe(l) + serre, 0.02));
}
