// Images de l'app (dossier assets/images). Elles partent avec l'app publiée sur Snack, donc
// publiques : les avatars sont des avatars dessinés par Curtis (pas des photos), les fonds des
// paysages. Choix du 26/11 : Crête du volcan le jour, Horizon noir et blanc la nuit.
// Les autres images d'inspiration restent dans le dossier privé (jamais dans Git ni sur Snack).
import { useColorScheme, type ImageSourcePropType } from 'react-native';

import type { Sport } from '../regles/onboarding';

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

// Le moment suit le mode sombre de l'iPhone (réglage « Auto » validé le 27/11).
export function useMoment(): Moment {
  return useColorScheme() === 'dark' ? 'nuit' : 'jour';
}

export function useFond(): Fond {
  return PHOTOS[useMoment()];
}
