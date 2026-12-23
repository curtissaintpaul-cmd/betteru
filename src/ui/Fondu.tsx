// Le contenu qui défile se perd dans le fond de l'écran, en haut ou en bas.
import { LinearGradient } from 'expo-linear-gradient';
import type { StyleProp, ViewStyle } from 'react-native';

import { usePalette } from '../apparence/themes';

export function Fondu({ versLeHaut = false, plein = 1, style }: { versLeHaut?: boolean; plein?: number; style?: StyleProp<ViewStyle> }) {
  const { fond, fondNul } = usePalette();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={versLeHaut ? [fond, fondNul] : [fondNul, fond]}
      locations={versLeHaut ? [0, 1] : [0, plein]}
      style={style}
    />
  );
}
