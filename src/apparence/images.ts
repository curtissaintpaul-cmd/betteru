// Photos envoyées par Curtis, rangées dans assets/prive/ (ignoré par Git, jamais publié sur Snack).
// Choix du 26/11 : Crête du volcan le jour, Horizon noir et blanc la nuit.
import { useColorScheme, type ImageSourcePropType } from 'react-native';

export type Moment = 'jour' | 'nuit';

// « flou » : la même photo, déjà floutée et réduite (≈ 6 Ko, faite une fois avec ffmpeg).
// Flouter la grande photo dans l'iPhone à chaque écran prenait du temps : on voyait une page
// blanche et l'animation saccadait. « teinte » est sa couleur moyenne, affichée pendant le
// chargement, pour qu'aucun blanc n'apparaisse.
export type Fond = { nom: string; source: ImageSourcePropType; flou: ImageSourcePropType; teinte: string };

export const PHOTOS: Record<Moment, Fond> = {
  jour: {
    nom: 'Crête du volcan',
    source: require('../../assets/prive/fond-crete-volcan.jpg'),
    flou: require('../../assets/prive/fond-crete-volcan-flou.jpg'),
    teinte: '#848587',
  },
  nuit: {
    nom: 'Horizon noir et blanc',
    source: require('../../assets/prive/fond-horizon-nb.jpg'),
    flou: require('../../assets/prive/fond-horizon-nb-flou.jpg'),
    teinte: '#929292',
  },
};

export const AVATARS = {
  Curtis: require('../../assets/prive/avatar-curtis.jpg') as ImageSourcePropType,
  Malaurie: require('../../assets/prive/avatar-malaurie.jpg') as ImageSourcePropType,
};

export type Profil = keyof typeof AVATARS;

// La photo suit le mode sombre de l'iPhone (réglage « Auto » validé le 27/11).
export function useFond(): Fond {
  return useColorScheme() === 'dark' ? PHOTOS.nuit : PHOTOS.jour;
}
