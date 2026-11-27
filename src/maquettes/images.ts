// Photos envoyées par Curtis, rangées dans assets/prive/ (ignoré par Git, jamais publié sur Snack).
// Choix du 26/11 : Crête du volcan le jour, Horizon noir et blanc la nuit.
import type { ImageSourcePropType } from 'react-native';

export type Moment = 'jour' | 'nuit';

export type Fond = { nom: string; source: ImageSourcePropType };

export const PHOTOS: Record<Moment, Fond> = {
  jour: { nom: 'Crête du volcan', source: require('../../assets/prive/fond-crete-volcan.jpg') },
  nuit: { nom: 'Horizon noir et blanc', source: require('../../assets/prive/fond-horizon-nb.jpg') },
};

export const AVATARS = {
  Curtis: require('../../assets/prive/avatar-curtis.jpg') as ImageSourcePropType,
  Malaurie: require('../../assets/prive/avatar-malaurie.jpg') as ImageSourcePropType,
};

export type Profil = keyof typeof AVATARS;
