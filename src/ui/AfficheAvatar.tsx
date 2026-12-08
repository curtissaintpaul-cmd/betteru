// L'avatar d'Aujourd'hui, direction « Halo » (Curtis, 07/12) : son avatar par sport (sinon le mannequin des
// exercices) seul au centre, muscles du jour allumés en muscu, une ombre au sol, et derrière lui un halo de lumière
// qui prend la couleur de la forme du jour une fois donnée. Aucun trait ni étiquette sur le corps : la séance le dit
// déjà, juste en dessous.
import { useId } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { AVATAR, AVATAR_SPORT, POSE_COURSE, POSE_DE_ZONE, POSE_REPOS } from '../apparence/affiches';
import { SEXE, type Profil } from '../apparence/images';
import { NOM_ZONE, type Zone } from '../regles/zones';

const HALO_NEUTRE = '#7A8CB4'; // tant que la forme n'est pas donnée

// hauteur : la place réservée à l'avatar ; halo : la couleur de la forme du jour, ou null.
export function AfficheAvatar({ profil, zones, course, halo, hauteur }: { profil: Profil; zones: readonly Zone[]; course: boolean; halo: string | null; hauteur: number }) {
  const ecran = useWindowDimensions();
  const id = useId().replace(/:/g, ''); // un dégradé par dessin : deux avatars à l'écran ne se volent pas leur halo
  // shortcut: les poses d'exercices « bras en croix avec l'élastique » et « à genoux » font schéma ; on prend une autre
  // zone de la séance quand il y en a une. Inutile une fois les poses debout neutres générées.
  const poses = zones.map((z) => POSE_DE_ZONE[z]);
  const pose = course ? POSE_COURSE : (poses.find((p) => p !== '126b' && p !== '46b') ?? poses[0] ?? POSE_REPOS);
  // Avatar par sport s'il existe : la course telle quelle ; en muscu, la tenue avec la zone principale allumée si on l'a.
  const sport = AVATAR_SPORT[profil];
  const lueur = sport && zones.map((z) => sport.lueurs.find((l) => l.zones.includes(z))).find(Boolean);
  const { source, proportion } = sport ? (course ? sport.course : (lueur?.image ?? sport.muscu)) : AVATAR[SEXE[profil]][pose];
  // Les poses bras écartés sont larges : l'avatar tient toujours dans l'écran, ombre au sol comprise.
  const h = Math.min(hauteur - 16, (ecran.width - 40) * proportion);
  const w = h / proportion;
  const lumiere = Math.min(ecran.width * 1.2, hauteur * 1.1);

  return (
    <View
      pointerEvents="none"
      style={{ height: hauteur, alignItems: 'center', justifyContent: 'flex-end' }}
      accessible
      accessibilityLabel={course ? 'Ton avatar, en course' : zones.length ? `Ton avatar. Travaillé : ${zones.map((z) => NOM_ZONE[z]).join(', ')}` : 'Ton avatar'}
    >
      <Svg width={ecran.width} height={hauteur} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`halo${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={halo ?? HALO_NEUTRE} stopOpacity={halo ? 0.5 : 0.18} />
            <Stop offset="1" stopColor={halo ?? HALO_NEUTRE} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`sol${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#28406A" stopOpacity={0.24} />
            <Stop offset="1" stopColor="#28406A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={ecran.width / 2} cy={hauteur - 8 - h * 0.55} rx={lumiere / 2} ry={lumiere / 2} fill={`url(#halo${id})`} />
        <Ellipse cx={ecran.width / 2} cy={hauteur - 14} rx={Math.max(w * 0.6, 90)} ry={16} fill={`url(#sol${id})`} />
      </Svg>
      <Image source={source} style={{ width: w, height: h, marginBottom: 8 }} />
    </View>
  );
}
