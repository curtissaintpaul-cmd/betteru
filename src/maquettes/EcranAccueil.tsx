// Accueil façon Netflix (PRD, section 10) : la photo en haut, les deux profils sur une vitre
// dépolie en bas. Toucher un profil ouvre l'écran Aujourd'hui.
//
// La photo est affichée sur toute la largeur de l'écran, sans être agrandie : on la voit en
// entier. Son bas se fond dans une version floutée d'elle-même, qui remplit le reste de l'écran.
import { BlurView } from 'expo-blur';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ContourIrise, type StyleBord } from '../ui/ContourIrise';
import { Masque } from '../ui/Masque';
import { Touchable } from '../ui/Touchable';
import { AVATARS, type Fond, type Profil } from './images';
import { styleTexte, styleTitre, type PoliceTexte, type PoliceTitre } from './polices';
import type { Theme } from './themes';

type Props = {
  theme: Theme;
  titre: PoliceTitre;
  texte: PoliceTexte;
  fond: Fond;
  bord: StyleBord;
  onChoisir: (profil: Profil) => void;
};

const RAYON_VITRE = 36;
const FORME_VITRE = { borderTopLeftRadius: RAYON_VITRE, borderTopRightRadius: RAYON_VITRE };

export function EcranAccueil({ theme, titre, texte, fond, bord, onChoisir }: Props) {
  const marges = useSafeAreaInsets();
  const ecran = useWindowDimensions();
  // Proportions réelles de la photo (portrait 3:4 par défaut si elles sont inconnues).
  const dimensions = Image.resolveAssetSource(fond.source);
  const proportion = dimensions?.width && dimensions.height ? dimensions.height / dimensions.width : 4 / 3;
  const hauteurAffichee = Math.round(ecran.width * proportion);

  return (
    <View style={[styles.page, { backgroundColor: theme.fond }]}>
      {/* Fond d'ambiance : la même photo, très floutée, sur tout l'écran */}
      <Image source={fond.source} style={{ position: 'absolute', width: ecran.width, height: ecran.height }} resizeMode="cover" blurRadius={40} />

      {/* La photo nette, en entier, qui s'efface doucement vers le bas */}
      <Masque
        style={{ position: 'absolute', top: 0, left: 0, width: ecran.width, height: hauteurAffichee }}
        maskElement={
          <Svg width={ecran.width} height={hauteurAffichee}>
            <Defs>
              <LinearGradient id="fondu" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.72" stopColor="#000" stopOpacity="1" />
                <Stop offset="1" stopColor="#000" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width={ecran.width} height={hauteurAffichee} fill="url(#fondu)" />
          </Svg>
        }
      >
        <Image source={fond.source} style={{ width: ecran.width, height: hauteurAffichee }} />
      </Masque>

      <View style={[styles.vitre, FORME_VITRE, { paddingBottom: marges.bottom + 40 }]}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, FORME_VITRE, styles.coupe]}>
          <BlurView intensity={40} tint="systemUltraThinMaterialLight" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.voile, opacity: 0.62 }]} />
        </View>
        {bord === 'normal' ? (
          <View pointerEvents="none" style={[styles.filet, { backgroundColor: theme.bordure }]} />
        ) : (
          <ContourIrise variante={bord} forme={FORME_VITRE} bordBas={false} suitLeDefilement={false} />
        )}

        <Text style={[styleTitre(titre, 52), { color: theme.texte }]}>BetterU</Text>
        <Text style={[styleTexte(texte, 17), { color: theme.texteDoux, marginTop: 6 }]}>
          Qui s’entraîne aujourd’hui ?
        </Text>

        <View style={styles.profils}>
          {(Object.keys(AVATARS) as Profil[]).map((profil) => (
            <Touchable key={profil} libelle={`Ouvrir le profil de ${profil}`} onPress={() => onChoisir(profil)}>
              <View style={styles.profil}>
                <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: theme.bordure }]} />
                <Text style={[styleTexte(texte, 16, true), { color: theme.texte, marginTop: 12 }]}>{profil}</Text>
              </View>
            </Touchable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end' },
  vitre: { paddingHorizontal: 28, paddingTop: 36 },
  coupe: { overflow: 'hidden' },
  filet: { position: 'absolute', top: 0, left: RAYON_VITRE, right: RAYON_VITRE, height: 1 },
  profils: { flexDirection: 'row', justifyContent: 'center', gap: 40, marginTop: 36 },
  profil: { alignItems: 'center' },
  avatar: { width: 104, height: 104, borderRadius: 52, borderWidth: 2 },
});
