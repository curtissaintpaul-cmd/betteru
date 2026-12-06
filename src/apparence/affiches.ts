// L'avatar d'Aujourd'hui, au centre de l'écran, sans décor (choix de Curtis du 06/12 : en attendant
// l'avatar 3D définitif). Tenues tirées du catalogue /Claudec/betteru-avatars (photos Pinterest de Curtis
// retouchées par ChatGPT : mannequin neutre, marques effacées), détourées par macOS (detourer.swift).
// Curtis = H9 (veste froissée, legging gris), Malaurie = F6 (coupe-vent crème, chaussures orange).
// shortcut: retouches de photos trouvées sur Pinterest, à remplacer par l'avatar 3D à nous avant toute ouverture au public.
import type { ImageSourcePropType } from 'react-native';

import type { Zone } from '../regles/zones';
import type { Profil } from './images';

export type Affiche = {
  source: ImageSourcePropType;
  proportion: number; // hauteur / largeur de l'image détourée
  reperes: Record<Zone, readonly [number, number]>; // où poser le point, en fraction de l'image (x, y)
};

// Repères placés à la main sur une grille 10 × 10 de chaque image détourée (06/12).
export const AFFICHES: Record<Profil, Affiche> = {
  Curtis: {
    source: require('../../assets/images/affiches/curtis.png'),
    proportion: 1200 / 392,
    reperes: {
      epaules: [0.78, 0.17],
      dos: [0.38, 0.13],
      pectoraux: [0.62, 0.24],
      bras: [0.88, 0.34],
      abdos: [0.5, 0.38],
      fessiers: [0.25, 0.52],
      cuisses: [0.62, 0.58],
      mollets: [0.65, 0.78],
    },
  },
  Malaurie: {
    source: require('../../assets/images/affiches/malaurie.png'),
    proportion: 1200 / 382,
    reperes: {
      epaules: [0.75, 0.16],
      dos: [0.38, 0.15],
      pectoraux: [0.55, 0.25],
      bras: [0.85, 0.3],
      abdos: [0.5, 0.38],
      fessiers: [0.75, 0.48],
      cuisses: [0.4, 0.62],
      mollets: [0.15, 0.82],
    },
  },
};
