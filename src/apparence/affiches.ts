// Les scènes d'Aujourd'hui (refonte du 22/12) : le décor sans personne, et le mannequin découpé, tous deux au même
// format (393 × 786) et déjà cadrés, donc posés l'un sur l'autre sans calcul. Fabriquées à partir du catalogue de tenues
// par betteru-avatars/scenes-refonte/fabriquer.mjs. Les portraits de profil sont dans images.ts.
import type { ImageSourcePropType } from 'react-native';

import type { Sport } from '../regles/onboarding';

export type Decor = 'piste' | 'trail' | 'salle' | 'hyrox' | 'repos';
// mot : le haut du grand mot, pour un écran de 393 de large. motLong : pareil dès 4 lettres, quand le mannequin en cacherait le milieu.
type SceneImage = { decor: ImageSourcePropType; devant: ImageSourcePropType; mot: number; motLong?: number };

// Le décor d'une séance à la salle, selon le sport du profil.
export const decorDeSalle = (sport: Sport | undefined): Decor => (sport === 'hybride' ? 'hyrox' : 'salle');

export const FORMAT_SCENE = { largeur: 393, hauteur: 786 };

export const SCENES: Record<Decor, Record<'homme' | 'femme', SceneImage>> = {
  piste: {
    homme: { decor: require('../../assets/images/scene/piste-homme-decor.webp'), devant: require('../../assets/images/scene/piste-homme-devant.webp'), mot: 112 },
    femme: { decor: require('../../assets/images/scene/piste-femme-decor.webp'), devant: require('../../assets/images/scene/piste-femme-devant.webp'), mot: 112 },
  },
  trail: {
    homme: { decor: require('../../assets/images/scene/trail-homme-decor.webp'), devant: require('../../assets/images/scene/trail-homme-devant.webp'), mot: 104 },
    femme: { decor: require('../../assets/images/scene/trail-femme-decor.webp'), devant: require('../../assets/images/scene/trail-femme-devant.webp'), mot: 168 },
  },
  salle: {
    homme: { decor: require('../../assets/images/scene/salle-homme-decor.webp'), devant: require('../../assets/images/scene/salle-homme-devant.webp'), mot: 204, motLong: 120 },
    femme: { decor: require('../../assets/images/scene/salle-femme-decor.webp'), devant: require('../../assets/images/scene/salle-femme-devant.webp'), mot: 204, motLong: 120 },
  },
  hyrox: {
    homme: { decor: require('../../assets/images/scene/hyrox-homme-decor.webp'), devant: require('../../assets/images/scene/hyrox-homme-devant.webp'), mot: 150 },
    femme: { decor: require('../../assets/images/scene/hyrox-femme-decor.webp'), devant: require('../../assets/images/scene/hyrox-femme-devant.webp'), mot: 336, motLong: 256 },
  },
  repos: {
    homme: { decor: require('../../assets/images/scene/repos-homme-decor.webp'), devant: require('../../assets/images/scene/repos-homme-devant.webp'), mot: 122 },
    femme: { decor: require('../../assets/images/scene/repos-femme-decor.webp'), devant: require('../../assets/images/scene/repos-femme-devant.webp'), mot: 122 },
  },
};
