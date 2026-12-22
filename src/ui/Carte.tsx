// La carte blanche : tout le contenu de l'app est posé dessus, sur le fond gris clair (refonte du 22/12).
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export function Carte({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return <View style={[styles.carte, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  carte: {
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 1px 2px rgba(12, 13, 16, 0.04), 0px 10px 30px rgba(12, 13, 16, 0.06)',
  },
});
