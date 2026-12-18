// Zone touchable : réagit dès que le doigt se pose (léger enfoncement + vibration discrète),
// l'action part quand le doigt se lève.
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  libelle: string; // lu par VoiceOver
  desactive?: boolean; // tant qu'il manque quelque chose : ne réagit pas au toucher
  choisi?: boolean; // dans une liste de choix : dit à VoiceOver lequel est pris
  children: ReactNode;
};

export function Touchable({ onPress, style, libelle, desactive = false, choisi, children }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: desactive, selected: choisi }}
      disabled={desactive}
      hitSlop={8}
      onPressIn={() => Haptics.selectionAsync()}
      onPress={onPress}
      // L'opacité « appuyé » ne s'ajoute que pendant l'appui : sinon elle écrasait celle du bouton
      // (« Valider » restait noir alors qu'il devait être grisé, vu au banc d'essai le 27/11).
      style={({ pressed }) => [style, { transform: [{ scale: pressed ? 0.97 : 1 }] }, pressed && styles.appuye]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({ appuye: { opacity: 0.92 } });
