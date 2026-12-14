// L'avatar d'Aujourd'hui, direction « Halo » choisie par Curtis le 07/12 : le mannequin 3D des illustrations
// d'exercices, détouré (betteru-avatars/detourer.swift), seul au centre, avec les muscles du jour allumés.
// Une pose par zone, prise parmi les illustrations existantes ; la course a sa propre pose.
// shortcut: poses d'exercices existantes (avec matériel, version jour seulement) ; à remplacer par les poses
// générées (debout neutre avec une zone allumée par image, vraie foulée, versions nuit) avant l'ouverture au public.
import type { ImageSourcePropType } from 'react-native';

import type { Zone } from '../regles/zones';
import type { Profil } from './images';

type Pose = '44a' | '126b' | '46b' | '41a' | '31a' | '28a' | '4a' | '1c';
type Image = { source: ImageSourcePropType; proportion: number }; // proportion = hauteur / largeur

export const POSE_DE_ZONE: Record<Zone, Pose> = {
  epaules: '44a', // tirage menton, départ
  dos: '126b', // écarté à l'élastique
  pectoraux: '46b', // poussée à la kettlebell
  bras: '41a', // curl, départ
  abdos: '31a', // farmer's walk
  fessiers: '28a', // soulevé de terre jambes tendues, départ
  cuisses: '4a', // fente arrière, départ
  mollets: '1c', // demi-fente sur la pointe
};
export const POSE_COURSE: Pose = '1c'; // en foulée, cuisses et mollets allumés
export const POSE_REPOS: Pose = '44a'; // pas de séance : debout

// L'avatar par sport (Curtis, 07/12) : une tenue pour la muscu et le CrossFit, une pour la course (déjà en foulée,
// sans muscles allumés). En muscu, les muscles de la séance s'allument sur la tenue : une image par groupe de zones.
// Un profil sans avatar par sport garde le mannequin des exercices ci-dessous.
// Générés directement sur fond transparent par ChatGPT (bords propres, ombre au sol) ; le détourage du Mac faisait « autocollant ».
type AvatarSport = { muscu: Image; course: Image; lueurs: readonly { zones: readonly Zone[]; image: Image }[] };
export const AVATAR_SPORT: Partial<Record<Profil, AvatarSport>> = {
  Curtis: {
    muscu: { source: require('../../assets/images/avatar/curtis/muscu.png'), proportion: 1306 / 450 }, // sa tenue de salle
    course: { source: require('../../assets/images/avatar/curtis/course.png'), proportion: 1448 / 546 }, // H3, sur la piste
    lueurs: [
      { zones: ['epaules', 'dos'], image: { source: require('../../assets/images/avatar/curtis/muscu-epaules-dos.png'), proportion: 1296 / 450 } },
    ],
  },
};

// Le fond d'Aujourd'hui selon la séance (Curtis, 14/12), flouté derrière l'avatar : le mannequin dans son décor, tiré du catalogue de tenues
// (betteru-avatars/catalogue : 06 piste, 24 salle, 04 repos, 10 et 27 trail, hyrox-*). Pour qui n'a pas d'avatar par sport.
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
