// Une statue à gagner : grise, elle se remplit de menthe en montant. Une position accroupie est plus basse qu'une debout :
// la hauteur donnée est celle d'une statue debout, l'échelle reste la même pour toutes.
import { Image, StyleSheet, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';

import { STATUES_A_GAGNER } from '../apparence/images';
import type { CleStatue } from '../regles/statues';
import { useMouvementReduit } from './Defilement';

const DEBOUT = 162; // la plus haute, dans STATUES_A_GAGNER

export function Statue({ cle, sexe, part = 1, hauteur }: { cle: CleStatue; sexe: 'homme' | 'femme'; part?: number; hauteur: number }) {
  const reduit = useMouvementReduit();
  const s = STATUES_A_GAGNER[sexe][cle];
  const h = (hauteur * s.hauteur) / DEBOUT;
  const cadre = { height: h, width: h * s.ratio };
  return (
    <View style={cadre} pointerEvents="none">
      <Image source={s.source} style={cadre} />
      <Animated.View
        style={[styles.menthe, { height: h * part, transitionProperty: 'height', transitionDuration: reduit ? 0 : 1300, transitionTimingFunction: cubicBezier(0.45, 0, 0.2, 1) }]}
      >
        <Image source={s.menthe} style={[cadre, styles.auFond]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  menthe: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  auFond: { position: 'absolute', left: 0, bottom: 0 },
});
