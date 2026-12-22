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

// La statue grise de la fin de séance, et sa largeur pour 1 de haut (betteru-avatars/statues_fin.py).
export const STATUES_FIN = {
  homme: { source: require('../../assets/images/fin/homme.webp'), ratio: 457 / 1664 },
  femme: { source: require('../../assets/images/fin/femme.webp'), ratio: 432 / 1664 },
};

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

// Curtis ou Malaurie : le portrait choisi, sinon leur avatar dessiné (choix de Curtis, 18/12).
export const imageDuo = (prenom: Profil, portrait?: Portrait | null): ImageSourcePropType => (portrait ? PORTRAITS[portrait] : AVATARS[prenom]);

// Soi : le portrait choisi, sinon l'avatar dessiné du duo, sinon celui de son sport et de son sexe.
export function imageDeMoi(profil: Profil | null, moi: { sexe: 'homme' | 'femme'; sport?: Sport; portrait?: Portrait | null }): ImageSourcePropType {
  if (profil) return imageDuo(profil, moi.portrait);
  return PORTRAITS[moi.portrait ?? portraitParDefaut(moi.sport, moi.sexe)];
}

// Le moment suit le mode sombre de l'iPhone (réglage « Auto » validé le 27/11).
export function useMoment(): Moment {
  return useColorScheme() === 'dark' ? 'nuit' : 'jour';
}

export function useFond(): Fond {
  return PHOTOS[useMoment()];
}
