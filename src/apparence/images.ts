// Images de l'app (dossier assets/images). Elles partent avec l'app publiée sur Snack, donc
// publiques : les avatars sont des avatars dessinés par Curtis (pas des photos), les fonds des
// paysages. Choix du 26/11 : Crête du volcan le jour, Horizon noir et blanc la nuit.
// Les autres images d'inspiration restent dans le dossier privé (jamais dans Git ni sur Snack).
import type { ImageSourcePropType } from 'react-native';

import type { Sport } from '../regles/onboarding';
import type { CleStatue } from '../regles/statues';
import { useNuit } from './themes';

export type Moment = 'jour' | 'nuit';

// « flou » : la même photo, déjà floutée et réduite (≈ 6 Ko, faite une fois avec ffmpeg).
// Flouter la grande photo dans l'iPhone à chaque écran prenait du temps : on voyait une page
// blanche et l'animation saccadait. « teinte » est sa couleur moyenne, affichée pendant le
// chargement, pour qu'aucun blanc n'apparaisse. « proportion » = hauteur / largeur de la photo
// nette, écrite ici car Snack ne la fournit pas toujours.
export type Fond = {
  nom: string;
  source: ImageSourcePropType;
  flou: ImageSourcePropType;
  teinte: string;
  proportion: number;
};

export const PHOTOS: Record<Moment, Fond> = {
  jour: {
    nom: 'Crête du volcan',
    source: require('../../assets/images/fond-crete-volcan.jpg'),
    flou: require('../../assets/images/fond-crete-volcan-flou.jpg'),
    teinte: '#848587',
    proportion: 1040 / 735,
  },
  nuit: {
    nom: 'Horizon noir et blanc',
    source: require('../../assets/images/fond-horizon-nb.jpg'),
    flou: require('../../assets/images/fond-horizon-nb-flou.jpg'),
    teinte: '#929292',
    proportion: 1304 / 732,
  },
};

export const AVATARS = {
  Curtis: require('../../assets/images/avatar-curtis.jpg') as ImageSourcePropType,
  Malaurie: require('../../assets/images/avatar-malaurie.jpg') as ImageSourcePropType,
};

export type Profil = keyof typeof AVATARS;

// Les illustrations d'exercices existent en version femme et homme (choix de Curtis, 05/12).
export const SEXE: Record<Profil, 'femme' | 'homme'> = { Curtis: 'homme', Malaurie: 'femme' };
// Leur sport choisit le décor d'Aujourd'hui (piste ou trail, salle ou Hyrox) ; choix de Curtis le 14/12.
export const SPORT: Record<Profil, Sport> = { Curtis: 'route', Malaurie: 'hybride' };

// La statue grise de la fin de séance, et sa largeur pour 1 de haut (betteru-avatars/statues_fin.py).
export const STATUES_FIN = {
  homme: { source: require('../../assets/images/fin/homme.webp'), menthe: require('../../assets/images/fin/homme-menthe.webp'), ratio: 457 / 1664 },
  femme: { source: require('../../assets/images/fin/femme.webp'), menthe: require('../../assets/images/fin/femme-menthe.webp'), ratio: 432 / 1664 },
};

// Le corps de la page Exercices, et chaque muscle allumé seul, dans le même cadre (betteru-avatars/statues_muscles.py).
// Le dos et les fessiers ne se voient pas de face : un exercice qui les travaille les montre.
export const CORPS = {
  homme: {
    source: require('../../assets/images/exercices/corps/homme.webp'),
    ratio: 409 / 1548,
    muscles: {
      epaules: require('../../assets/images/exercices/corps/homme-epaules.webp'),
      pectoraux: require('../../assets/images/exercices/corps/homme-pectoraux.webp'),
      bras: require('../../assets/images/exercices/corps/homme-bras.webp'),
      abdos: require('../../assets/images/exercices/corps/homme-abdos.webp'),
      cuisses: require('../../assets/images/exercices/corps/homme-cuisses.webp'),
      mollets: require('../../assets/images/exercices/corps/homme-mollets.webp'),
    },
  },
  femme: {
    source: require('../../assets/images/exercices/corps/femme.webp'),
    ratio: 385 / 1548,
    muscles: {
      epaules: require('../../assets/images/exercices/corps/femme-epaules.webp'),
      pectoraux: require('../../assets/images/exercices/corps/femme-pectoraux.webp'),
      bras: require('../../assets/images/exercices/corps/femme-bras.webp'),
      abdos: require('../../assets/images/exercices/corps/femme-abdos.webp'),
      cuisses: require('../../assets/images/exercices/corps/femme-cuisses.webp'),
      mollets: require('../../assets/images/exercices/corps/femme-mollets.webp'),
    },
  },
  'homme-nuit': {
    source: require('../../assets/images/exercices/corps/homme-nuit.webp'),
    ratio: 409 / 1548,
    muscles: {
      epaules: require('../../assets/images/exercices/corps/homme-epaules-nuit.webp'),
      pectoraux: require('../../assets/images/exercices/corps/homme-pectoraux-nuit.webp'),
      bras: require('../../assets/images/exercices/corps/homme-bras-nuit.webp'),
      abdos: require('../../assets/images/exercices/corps/homme-abdos-nuit.webp'),
      cuisses: require('../../assets/images/exercices/corps/homme-cuisses-nuit.webp'),
      mollets: require('../../assets/images/exercices/corps/homme-mollets-nuit.webp'),
    },
  },
  'femme-nuit': {
    source: require('../../assets/images/exercices/corps/femme-nuit.webp'),
    ratio: 385 / 1548,
    muscles: {
      epaules: require('../../assets/images/exercices/corps/femme-epaules-nuit.webp'),
      pectoraux: require('../../assets/images/exercices/corps/femme-pectoraux-nuit.webp'),
      bras: require('../../assets/images/exercices/corps/femme-bras-nuit.webp'),
      abdos: require('../../assets/images/exercices/corps/femme-abdos-nuit.webp'),
      cuisses: require('../../assets/images/exercices/corps/femme-cuisses-nuit.webp'),
      mollets: require('../../assets/images/exercices/corps/femme-mollets-nuit.webp'),
    },
  },
};
export const EXERCICE_DE_DOS = { dos: 147, fessiers: 123 };

// Les portraits de profil (choix de Curtis, 18/12) : le mannequin des scènes d'Aujourd'hui en buste,
// générés par ChatGPT (betteru-avatars/portraits.py). Aucun visage réel : le casier ne garde que le nom.
export const PORTRAITS = {
  'piste-homme': require('../../assets/images/portrait/piste-homme.jpg'),
  'piste-femme': require('../../assets/images/portrait/piste-femme.jpg'),
  'trail-homme': require('../../assets/images/portrait/trail-homme.jpg'),
  'trail-femme': require('../../assets/images/portrait/trail-femme.jpg'),
  'salle-homme': require('../../assets/images/portrait/salle-homme.jpg'),
  'salle-femme': require('../../assets/images/portrait/salle-femme.jpg'),
  'hyrox-homme': require('../../assets/images/portrait/hyrox-homme.jpg'),
  'hyrox-femme': require('../../assets/images/portrait/hyrox-femme.jpg'),
} satisfies Record<string, ImageSourcePropType>;

export type Portrait = keyof typeof PORTRAITS;
export const estPortrait = (valeur: unknown): valeur is Portrait => typeof valeur === 'string' && Object.hasOwn(PORTRAITS, valeur);

const DECOR_PORTRAIT: Record<Sport, string> = { route: 'piste', trail: 'trail', muscu: 'salle', hybride: 'hyrox' };
export const portraitParDefaut = (sport: Sport | undefined, sexe: 'homme' | 'femme') => `${DECOR_PORTRAIT[sport ?? 'route']}-${sexe}` as Portrait;

// Quelqu'un de l'app, tel qu'on le montre. Curtis et Malaurie (proche : false) ont en plus leur avatar dessiné.
type Personne = { prenom: string; proche: boolean; sexe: 'homme' | 'femme'; sport?: Sport; portrait?: string | null };

// Sa tenue en grand (Équipe, Profil) : celle du portrait choisi, sinon celle de son sport ; pour Curtis et Malaurie, celle
// de la maquette validée le 22/12.
export function tenueDe(p: Personne): Portrait {
  if (estPortrait(p.portrait)) return p.portrait;
  if (p.proche) return portraitParDefaut(p.sport, p.sexe);
  return p.prenom === 'Curtis' ? 'salle-homme' : 'hyrox-femme';
}

// Son visage en petit : le portrait choisi, sinon l'avatar dessiné de Curtis et Malaurie (choix du 18/12), sinon sa tenue.
export const visageDe = (p: Personne): ImageSourcePropType => (p.proche || estPortrait(p.portrait) ? PORTRAITS[tenueDe(p)] : AVATARS[p.prenom as Profil]);

// Les mêmes mannequins en pied, détourés (betteru-avatars/duo_silhouettes.py). En points, sur un écran de 393 de large :
// hauteur de l'image, haut de l'image sous le haut du grand mot, et place du corps dans l'image (0 à gauche, 1 à droite).
export const SILHOUETTES: Record<Portrait, { source: ImageSourcePropType; ratio: number; hauteur: number; haut: number; axe: number }> = {
  'piste-homme': { source: require('../../assets/images/duo/piste-homme.webp'), ratio: 468 / 1310, hauteur: 500, haut: 48, axe: 0.5 },
  'piste-femme': { source: require('../../assets/images/duo/piste-femme.webp'), ratio: 462 / 1441, hauteur: 500, haut: 62, axe: 0.5 },
  'trail-homme': { source: require('../../assets/images/duo/trail-homme.webp'), ratio: 504 / 1452, hauteur: 500, haut: 48, axe: 0.5 },
  'trail-femme': { source: require('../../assets/images/duo/trail-femme.webp'), ratio: 438 / 1380, hauteur: 500, haut: 62, axe: 0.5 },
  'salle-homme': { source: require('../../assets/images/duo/salle-homme.webp'), ratio: 541 / 1500, hauteur: 500, haut: 48, axe: 0.5 },
  'salle-femme': { source: require('../../assets/images/duo/salle-femme.webp'), ratio: 481 / 1500, hauteur: 500, haut: 62, axe: 0.5 },
  'hyrox-homme': { source: require('../../assets/images/duo/hyrox-homme.webp'), ratio: 999 / 1450, hauteur: 420, haut: 78, axe: 0.6 },
  'hyrox-femme': { source: require('../../assets/images/duo/hyrox-femme.webp'), ratio: 676 / 1413, hauteur: 478, haut: 20, axe: 0.5 },
};

// Les statues à gagner (regles/statues.ts) : les poses des exercices en statue grise, et la même en menthe
// (betteru-maquettes/equipe-23-12/statuettes.py). hauteur : sur la tablette de la vitrine, en points ; une position
// accroupie est plus basse qu'une debout.
export const STATUES_A_GAGNER: Record<'homme' | 'femme', Record<CleStatue, { source: ImageSourcePropType; menthe: ImageSourcePropType; ratio: number; hauteur: number }>> = {
  homme: {
    'premier-pas': { source: require('../../assets/images/statues/homme-premier-pas.webp'), menthe: require('../../assets/images/statues/homme-premier-pas-menthe.webp'), ratio: 408 / 1290, hauteur: 150 },
    'premiere-foulee': { source: require('../../assets/images/statues/homme-premiere-foulee.webp'), menthe: require('../../assets/images/statues/homme-premiere-foulee-menthe.webp'), ratio: 501 / 1290, hauteur: 152 },
    'semaine-pleine': { source: require('../../assets/images/statues/homme-semaine-pleine.webp'), menthe: require('../../assets/images/statues/homme-semaine-pleine-menthe.webp'), ratio: 956 / 1242, hauteur: 146 },
    'plus-lourd': { source: require('../../assets/images/statues/homme-plus-lourd.webp'), menthe: require('../../assets/images/statues/homme-plus-lourd-menthe.webp'), ratio: 997 / 752, hauteur: 96 },
    'leve-tot': { source: require('../../assets/images/statues/homme-leve-tot.webp'), menthe: require('../../assets/images/statues/homme-leve-tot-menthe.webp'), ratio: 554 / 1261, hauteur: 156 },
    'solide': { source: require('../../assets/images/statues/homme-solide.webp'), menthe: require('../../assets/images/statues/homme-solide-menthe.webp'), ratio: 518 / 1290, hauteur: 150 },
    'cinquante': { source: require('../../assets/images/statues/homme-cinquante.webp'), menthe: require('../../assets/images/statues/homme-cinquante-menthe.webp'), ratio: 746 / 1089, hauteur: 158 },
    'ecoute': { source: require('../../assets/images/statues/homme-ecoute.webp'), menthe: require('../../assets/images/statues/homme-ecoute-menthe.webp'), ratio: 1061 / 1119, hauteur: 116 },
    'dix-bornes': { source: require('../../assets/images/statues/homme-dix-bornes.webp'), menthe: require('../../assets/images/statues/homme-dix-bornes-menthe.webp'), ratio: 613 / 1168, hauteur: 152 },
    'au-sommet': { source: require('../../assets/images/statues/homme-au-sommet.webp'), menthe: require('../../assets/images/statues/homme-au-sommet-menthe.webp'), ratio: 284 / 1121, hauteur: 162 },
    'supporter': { source: require('../../assets/images/statues/homme-supporter.webp'), menthe: require('../../assets/images/statues/homme-supporter-menthe.webp'), ratio: 692 / 1181, hauteur: 142 },
    'centenaire': { source: require('../../assets/images/statues/homme-centenaire.webp'), menthe: require('../../assets/images/statues/homme-centenaire-menthe.webp'), ratio: 996 / 885, hauteur: 112 },
  },
  femme: {
    'premier-pas': { source: require('../../assets/images/statues/femme-premier-pas.webp'), menthe: require('../../assets/images/statues/femme-premier-pas-menthe.webp'), ratio: 383 / 1290, hauteur: 150 },
    'premiere-foulee': { source: require('../../assets/images/statues/femme-premiere-foulee.webp'), menthe: require('../../assets/images/statues/femme-premiere-foulee-menthe.webp'), ratio: 492 / 1287, hauteur: 152 },
    'semaine-pleine': { source: require('../../assets/images/statues/femme-semaine-pleine.webp'), menthe: require('../../assets/images/statues/femme-semaine-pleine-menthe.webp'), ratio: 952 / 1245, hauteur: 146 },
    'plus-lourd': { source: require('../../assets/images/statues/femme-plus-lourd.webp'), menthe: require('../../assets/images/statues/femme-plus-lourd-menthe.webp'), ratio: 996 / 754, hauteur: 96 },
    'leve-tot': { source: require('../../assets/images/statues/femme-leve-tot.webp'), menthe: require('../../assets/images/statues/femme-leve-tot-menthe.webp'), ratio: 550 / 1260, hauteur: 156 },
    'solide': { source: require('../../assets/images/statues/femme-solide.webp'), menthe: require('../../assets/images/statues/femme-solide-menthe.webp'), ratio: 518 / 1290, hauteur: 150 },
    'cinquante': { source: require('../../assets/images/statues/femme-cinquante.webp'), menthe: require('../../assets/images/statues/femme-cinquante-menthe.webp'), ratio: 934 / 1089, hauteur: 158 },
    'ecoute': { source: require('../../assets/images/statues/femme-ecoute.webp'), menthe: require('../../assets/images/statues/femme-ecoute-menthe.webp'), ratio: 1065 / 1122, hauteur: 116 },
    'dix-bornes': { source: require('../../assets/images/statues/femme-dix-bornes.webp'), menthe: require('../../assets/images/statues/femme-dix-bornes-menthe.webp'), ratio: 608 / 1168, hauteur: 152 },
    'au-sommet': { source: require('../../assets/images/statues/femme-au-sommet.webp'), menthe: require('../../assets/images/statues/femme-au-sommet-menthe.webp'), ratio: 256 / 1119, hauteur: 162 },
    'supporter': { source: require('../../assets/images/statues/femme-supporter.webp'), menthe: require('../../assets/images/statues/femme-supporter-menthe.webp'), ratio: 692 / 1174, hauteur: 142 },
    'centenaire': { source: require('../../assets/images/statues/femme-centenaire.webp'), menthe: require('../../assets/images/statues/femme-centenaire-menthe.webp'), ratio: 950 / 858, hauteur: 112 },
  },
};

// Le moment suit le mode sombre de l'iPhone (réglage « Auto » validé le 27/11).
export function useMoment(): Moment {
  return useNuit() ? 'nuit' : 'jour';
}

export function useFond(): Fond {
  return PHOTOS[useMoment()];
}
