// Direction de couleurs choisie par Curtis le 26/11 : « Verre clair ».
// (Nuit lime et Brume graphite ont été comparées puis écartées ; elles restent dans l'historique Git.)
// Les couleurs de la forme du jour (orange, jaune, bleu) viennent du PRD.

// Chaque couleur existe pour le jour et pour la nuit. Sur l'iPhone, le système choisit lui-même la bonne et change sans rien
// recharger (thème de nuit, 23/12) : THEME s'emploie donc partout, feuilles de style comprises.
import { DynamicColorIOS, Platform, useColorScheme, type ColorValue } from 'react-native';

type Palette<C> = {
  fond: C; // le fond des écrans
  fondNul: C; // le même, transparent : un dégradé qui se perd dans le fond
  voile: C; // couleur posée sur la photo pour garder le texte lisible
  voileCarte: C; // voile dans le verre dépoli, pour qu'il reste lisible
  texte: C;
  texteDoux: C;
  accent: C; // boutons principaux, élément actif
  surAccent: C; // texte posé sur l'accent
  bordure: C; // liseré de lumière sur le verre
  carte: C; // les cartes, posées sur le fond
  carteNulle: C; // la même, transparente
  relief: C; // la pastille choisie, posée sur une rangée
  surVerre: C; // ce qui est posé ou choisi sur le verre
  champ: C; // un champ à remplir, une réponse pas encore choisie
  alerte: C; // un avertissement en toutes lettres
};

export const JOUR: Palette<string> = {
  fond: '#EEF0F3',
  fondNul: 'rgba(238,240,243,0)',
  voile: '#F3F4F6',
  voileCarte: 'rgba(255,255,255,0.38)',
  texte: '#0C0D10',
  texteDoux: 'rgba(12,13,16,0.58)',
  accent: '#0C0D10',
  surAccent: '#FFFFFF',
  bordure: 'rgba(255,255,255,0.70)',
  carte: '#FFFFFF',
  carteNulle: 'rgba(255,255,255,0)',
  relief: '#FFFFFF',
  surVerre: 'rgba(255,255,255,0.75)',
  champ: 'rgba(255,255,255,0.6)',
  alerte: '#A8480C',
};

export const NUIT: Palette<string> = {
  fond: '#101216',
  fondNul: 'rgba(16,18,22,0)',
  voile: '#14161B',
  voileCarte: 'rgba(27,30,36,0.45)',
  texte: '#F4F5F7',
  texteDoux: 'rgba(244,245,247,0.62)',
  accent: '#F4F5F7',
  surAccent: '#0C0D10',
  bordure: 'rgba(255,255,255,0.16)',
  carte: '#1B1E24',
  carteNulle: 'rgba(27,30,36,0)',
  relief: '#3A3F49',
  surVerre: 'rgba(255,255,255,0.16)',
  champ: 'rgba(255,255,255,0.08)',
  alerte: '#FFA66B',
};

const double = (jour: string, nuit: string): ColorValue => (Platform.OS === 'ios' ? DynamicColorIOS({ light: jour, dark: nuit }) : jour);

export type Theme = Palette<ColorValue>;
export const THEME = Object.fromEntries((Object.keys(JOUR) as (keyof Theme)[]).map((c) => [c, double(JOUR[c], NUIT[c])])) as Theme;

// Un trait ou un creux : l'encre du texte, plus ou moins transparente.
export const encre = (force: number): ColorValue => double(`rgba(12,13,16,${force})`, `rgba(244,245,247,${force})`);

export const VERT_TEXTE = double('#14804A', '#5FF0A0'); // un mot en vert : plus foncé le jour, pour rester lisible
export const SANS_IMAGE = double('#DFE8F7', '#262A32'); // la vignette d'un exercice sans illustration

// Sur le web, THEME n'a que ses couleurs de jour : tout le reste doit donc y rester clair aussi.
export const useNuit = (): boolean => useColorScheme() === 'dark' && Platform.OS !== 'web';
// La palette du moment en couleurs simples, pour ce qui ne connaît pas les couleurs doubles (dégradés, dessins).
export const usePalette = (): Palette<string> => (useNuit() ? NUIT : JOUR);

export const MENTHE = '#9CFFC4'; // la couleur de la marque : ce qui est réussi
export const SUR_MENTHE = JOUR.texte; // la menthe reste claire la nuit : ce qu'on écrit dessus reste noir
export const VERT = double('#2FCB7C', '#5FF0A0'); // la menthe, plus soutenue : un petit point doit se voir sur le fond

export type Forme = 'en-forme' | 'fatigue' | 'pas-bien';
// La couleur calculée (src/regles/forme.ts) → son apparence.
export const FORME_DE_COULEUR = { orange: 'en-forme', jaune: 'fatigue', bleu: 'pas-bien' } as const satisfies Record<string, Forme>;
export const GRIS_FORME = '#B8BCC4'; // forme non renseignée

// Section 4 du PRD : orange = en forme, jaune = fatigué, bleu = pas bien.
export const FORMES: Record<Forme, { couleur: string; titre: string; seance: string }> = {
  'en-forme': { couleur: '#FF8A3D', titre: 'En forme', seance: 'Séance complète proposée' },
  fatigue: { couleur: '#F2C94C', titre: 'Fatigué', seance: 'Version allégée proposée' },
  'pas-bien': { couleur: '#5BA8E6', titre: 'Pas bien', seance: 'Récupération ou mobilité douce' },
};
