// Vous deux, en pied, devant le mot DUO : le haut de l'onglet Duo et de la page « Écrire » (refonte du 22/12).
// Chacun porte la tenue de son portrait. Les jambes se fondent dans le gris de l'app, sous les prénoms.
import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { SILHOUETTES, type Portrait } from '../apparence/images';
import { styleTitre } from '../apparence/polices';
import { MENTHE, THEME } from '../apparence/themes';
import { arrivee } from './mouvement';

const SERRE = -0.05; // lettres serrées ; rendu en marge à droite, sinon l'iPhone rogne la dernière lettre
const HAUTEUR = 442; // du haut du mot aux prénoms, sur un écran de 393 de large
const AXE = { toi: 100, autre: 288 }; // où se tient chacun

type Props = {
  toi: Portrait;
  autre: Portrait;
  haut: number; // le haut du mot
  bas: number; // là où les jambes ont fini de disparaître
};

export function DuoEnGrand({ toi, autre, haut, bas }: Props) {
  const { width: w } = useWindowDimensions();
  const k = Math.min(w / 393, (bas - haut) / HAUTEUR); // petit écran : tout le monde rapetisse, personne ne passe sous les prénoms
  const mot = (172 * w) / 393;
  const place = (portrait: Portrait, axe: number) => {
    const s = SILHOUETTES[portrait];
    const hauteur = s.hauteur * k;
    return { height: hauteur, width: hauteur * s.ratio, left: (axe * w) / 393 - hauteur * s.ratio * s.axe, top: haut + s.haut * k };
  };
  return (
    <View pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel="Vous deux, côte à côte" style={StyleSheet.absoluteFill}>
      <View style={[styles.mot, { top: haut - 0.147 * mot }]}>
        <Text allowFontScaling={false} numberOfLines={1} style={[styleTitre(mot), { color: MENTHE, letterSpacing: SERRE * mot, paddingRight: -SERRE * mot }]}>
          DUO
        </Text>
      </View>
      <Animated.View entering={arrivee(1)} style={StyleSheet.absoluteFill}>
        <Image source={SILHOUETTES[toi].source} style={[styles.perso, place(toi, AXE.toi)]} />
      </Animated.View>
      <Animated.View entering={arrivee(3)} style={StyleSheet.absoluteFill}>
        <Image source={SILHOUETTES[autre].source} style={[styles.perso, place(autre, AXE.autre)]} />
      </Animated.View>
      <LinearGradient colors={['rgba(238,240,243,0)', THEME.fond]} style={[styles.fondu, { top: haut + 282 * k, height: bas - haut - 282 * k }]} />
      <View style={[styles.fondu, { top: bas - 1, bottom: 0, backgroundColor: THEME.fond }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  mot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  perso: { position: 'absolute' },
  fondu: { position: 'absolute', left: 0, right: 0 },
});
