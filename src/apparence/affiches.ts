// Les images d'Aujourd'hui : la scène de chaque séance (fond flouté et mannequin détouré, ci-dessous), et le
// mannequin des exercices, debout, en photo de profil d'un proche.
import type { ImageSourcePropType } from 'react-native';

type Pose = '44a' | '126b' | '46b' | '41a' | '31a' | '28a' | '4a' | '1c';
type Image = { source: ImageSourcePropType; proportion: number }; // proportion = hauteur / largeur

export const POSE_REPOS: Pose = '44a'; // debout

// Le fond d'Aujourd'hui selon la séance (Curtis, 14/12), flouté derrière l'avatar : le mannequin dans son décor, tiré du catalogue de tenues
// (betteru-avatars/catalogue : 06 piste, 24 salle, 04 repos, 10 et 27 trail, hyrox-*). Pour tout le monde depuis le 14/12.
export type Decor = 'piste' | 'trail' | 'salle' | 'hyrox' | 'repos';
export const PHOTO_SCENE: Record<Decor, Record<'homme' | 'femme', ImageSourcePropType>> = {
  piste: { homme: require('../../assets/images/scene/piste-homme.jpg'), femme: require('../../assets/images/scene/piste-femme.jpg') },
  trail: { homme: require('../../assets/images/scene/trail-homme.jpg'), femme: require('../../assets/images/scene/trail-femme.jpg') },
  salle: { homme: require('../../assets/images/scene/salle-homme.jpg'), femme: require('../../assets/images/scene/salle-femme.jpg') },
  hyrox: { homme: require('../../assets/images/scene/hyrox-homme.jpg'), femme: require('../../assets/images/scene/hyrox-femme.jpg') },
  repos: { homme: require('../../assets/images/scene/repos-homme.jpg'), femme: require('../../assets/images/scene/repos-femme.jpg') },
};

// Le même mannequin détouré (ChatGPT, fond transparent, 14/12) : il passe devant la photo floutée, avec le mot de la séance entre les deux.
export const AVATAR_SCENE: Record<Decor, Record<'homme' | 'femme', Image>> = {
  piste: { homme: { source: require('../../assets/images/scene/piste-homme-avatar.png'), proportion: 1000 / 356 }, femme: { source: require('../../assets/images/scene/piste-femme-avatar.png'), proportion: 1000 / 320 } },
  trail: { homme: { source: require('../../assets/images/scene/trail-homme-avatar.png'), proportion: 1000 / 346 }, femme: { source: require('../../assets/images/scene/trail-femme-avatar.png'), proportion: 1000 / 318 } },
  salle: { homme: { source: require('../../assets/images/scene/salle-homme-avatar.png'), proportion: 1000 / 360 }, femme: { source: require('../../assets/images/scene/salle-femme-avatar.png'), proportion: 1000 / 320 } },
  hyrox: { homme: { source: require('../../assets/images/scene/hyrox-homme-avatar.png'), proportion: 1000 / 696 }, femme: { source: require('../../assets/images/scene/hyrox-femme-avatar.png'), proportion: 1000 / 476 } },
  repos: { homme: { source: require('../../assets/images/scene/repos-homme-avatar.png'), proportion: 1000 / 482 }, femme: { source: require('../../assets/images/scene/repos-femme-avatar.png'), proportion: 1000 / 398 } },
};

export const AVATAR: Record<'homme' | 'femme', Record<Pose, Image>> = {
  homme: {
    '44a': { source: require('../../assets/images/avatar/homme-jour/44a.png'), proportion: 900 / 236 },
    '126b': { source: require('../../assets/images/avatar/homme-jour/126b.png'), proportion: 900 / 694 },
    '46b': { source: require('../../assets/images/avatar/homme-jour/46b.png'), proportion: 900 / 596 },
    '41a': { source: require('../../assets/images/avatar/homme-jour/41a.png'), proportion: 900 / 335 },
    '31a': { source: require('../../assets/images/avatar/homme-jour/31a.png'), proportion: 900 / 358 },
    '28a': { source: require('../../assets/images/avatar/homme-jour/28a.png'), proportion: 900 / 283 },
    '4a': { source: require('../../assets/images/avatar/homme-jour/4a.png'), proportion: 900 / 343 },
    '1c': { source: require('../../assets/images/avatar/homme-jour/1c.png'), proportion: 900 / 434 },
  },
  femme: {
    '44a': { source: require('../../assets/images/avatar/femme-jour/44a.png'), proportion: 900 / 221 },
    '126b': { source: require('../../assets/images/avatar/femme-jour/126b.png'), proportion: 900 / 688 },
    '46b': { source: require('../../assets/images/avatar/femme-jour/46b.png'), proportion: 900 / 690 },
    '41a': { source: require('../../assets/images/avatar/femme-jour/41a.png'), proportion: 900 / 333 },
    '31a': { source: require('../../assets/images/avatar/femme-jour/31a.png'), proportion: 900 / 345 },
    '28a': { source: require('../../assets/images/avatar/femme-jour/28a.png'), proportion: 900 / 266 },
    '4a': { source: require('../../assets/images/avatar/femme-jour/4a.png'), proportion: 900 / 341 },
    '1c': { source: require('../../assets/images/avatar/femme-jour/1c.png'), proportion: 900 / 432 },
  },
};
