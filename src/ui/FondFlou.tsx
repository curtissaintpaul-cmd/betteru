// La photo du moment (jour ou nuit), floutée comme derrière une vitre dépolie, sur tout l'écran.
// Version déjà floutée (voir apparence/images.ts) : elle s'affiche tout de suite.
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useFond } from '../apparence/images';
import { THEME } from '../apparence/themes';

export function FondFlou() {
  const ecran = useWindowDimensions();
  const fond = useFond();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: fond.teinte }]}>
      <Image
        source={fond.flou}
        style={{ position: 'absolute', width: ecran.width, height: ecran.height }}
        resizeMode="cover"
        fadeDuration={0}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: THEME.voile, opacity: 0.3 }]} />
    </View>
  );
}
