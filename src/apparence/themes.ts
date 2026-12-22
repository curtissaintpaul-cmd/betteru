// Direction de couleurs choisie par Curtis le 26/11 : « Verre clair ».
// (Nuit lime et Brume graphite ont été comparées puis écartées ; elles restent dans l'historique Git.)
// Les couleurs de la forme du jour (orange, jaune, bleu) viennent du PRD.

export type Theme = {
  id: 'verre-clair';
  nom: string;
  sombre: boolean;
  fond: string; // couleur sous la photo
  voile: string; // couleur posée sur la photo pour garder le texte lisible
  voileCarte: string; // voile clair dans les cartes en verre, pour qu'elles restent lisibles sur un fond sombre
  texte: string;
  texteDoux: string;
  accent: string; // boutons principaux, élément actif
  surAccent: string; // texte posé sur l'accent
  bordure: string; // liseré de lumière sur le verre
  surfaceOpaque: string; // remplace le verre si « Réduire la transparence » est activé
};

export const THEME: Theme = {
  id: 'verre-clair',
  nom: 'Verre clair',
  sombre: false,
  fond: '#EEF0F3',
  voile: '#F3F4F6',
  voileCarte: 'rgba(255,255,255,0.38)',
  texte: '#0C0D10',
  texteDoux: 'rgba(12,13,16,0.58)',
  accent: '#0C0D10',
  surAccent: '#FFFFFF',
  bordure: 'rgba(255,255,255,0.70)',
  surfaceOpaque: '#FFFFFF',
};

export const MENTHE = '#9CFFC4'; // la couleur de la marque : ce qui est réussi
export const VERT = '#2FCB7C'; // la menthe, plus soutenue : un petit point doit se voir sur le gris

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
