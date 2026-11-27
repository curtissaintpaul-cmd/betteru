// Zone touchable : réagit dès que le doigt se pose (léger enfoncement + vibration discrète),
// l'action part quand le doigt se lève.
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  libelle: string; // lu par VoiceOver
  desactive?: boolean; // tant qu'il manque quelque chose : ne réagit pas au toucher
  children: ReactNode;
};

export function Touchable({ onPress, style, libelle, desactive = false, children }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: desactive }}
      disabled={desactive}
      hitSlop={8}
      onPressIn={() => Haptics.selectionAsync()}
      onPress={onPress}
      style={({ pressed }) => [style, { transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.92 : 1 }]}
    >
      {children}
    </Pressable>
  );
}
