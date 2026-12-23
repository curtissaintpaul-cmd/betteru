// La bulle claire de la barre du bas : elle glisse vers l'onglet ouvert.
import { StyleSheet } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';

import { THEME } from '../apparence/themes';

export type PropsBulle = { x: number; largeur: number; bord: number; rayon: number; visible: boolean; reduit: boolean };

export function Bulle({ x, largeur, bord, rayon, visible, reduit }: PropsBulle) {
  return (
    <Animated.View
      style={[
        styles.bulle,
        {
          left: bord,
          top: bord,
          bottom: bord,
          borderRadius: rayon,
          width: largeur,
          opacity: visible ? 1 : 0,
          transform: [{ translateX: x }],
          transitionProperty: ['transform', 'opacity'],
          transitionDuration: reduit ? 0 : 350,
          transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1),
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  bulle: { position: 'absolute', backgroundColor: THEME.surVerre, boxShadow: '0px 2px 8px rgba(12, 13, 16, 0.10)' },
});
