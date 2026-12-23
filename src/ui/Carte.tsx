// La carte : tout le contenu de l'app est posé dessus, blanche sur le fond gris clair, gris nuit sur le fond noir (refonte du 22/12).
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { THEME } from '../apparence/themes';

export function Carte({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return <View style={[styles.carte, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  carte: {
    borderRadius: 28,
    backgroundColor: THEME.carte,
    boxShadow: '0px 1px 2px rgba(12, 13, 16, 0.04), 0px 10px 30px rgba(12, 13, 16, 0.06)',
  },
});
