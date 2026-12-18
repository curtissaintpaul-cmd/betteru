// Les images d'Aujourd'hui : la scène de chaque séance (fond flouté et mannequin détouré, ci-dessous).
// Les portraits de profil sont dans images.ts.
import type { ImageSourcePropType } from 'react-native';

type Image = { source: ImageSourcePropType; proportion: number }; // proportion = hauteur / largeur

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
