// Surface en verre. Trois cas :
// - « liquide » sur iOS 26 et plus : le vrai verre liquide d'Apple (barre d'onglets, boutons flottants) ;
// - sinon un verre dépoli (flou + voile clair) pour les cartes, avec en option un relief
//   (ombre douce + reflet en haut) et un liseré lumineux qui bouge au défilement ;
// - si l'iPhone a « Réduire la transparence » activé : une surface pleine, toujours lisible.
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Theme } from '../apparence/themes';
import { ContourIrise, type StyleBord } from './ContourIrise';

function useTransparenceReduite(): boolean {
  const [reduite, setReduite] = useState(false);
  useEffect(() => {
    // Réglage propre à iOS : absent ailleurs (web), d'où la vérification.
    if (typeof AccessibilityInfo.isReduceTransparencyEnabled !== 'function') return;
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduite);
    const abonnement = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduite);
    return () => abonnement.remove();
  }, []);
  return reduite;
}

const VERRE_LIQUIDE_DISPONIBLE =
  Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

type Props = {
  theme: Theme;
  rayon: number;
  liquide?: boolean;
  relief?: boolean;
  bord?: StyleBord;
  intensite?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function Verre({ theme, rayon, liquide = false, relief = false, bord = 'reflet', intensite = 55, style, children }: Props) {
  const transparenceReduite = useTransparenceReduite();
  const forme: ViewStyle = { borderRadius: rayon };

  if (transparenceReduite) {
    return (
      <View style={[forme, { backgroundColor: theme.surfaceOpaque, borderWidth: 1, borderColor: theme.bordure }, style]}>
        {children}
      </View>
    );
  }

  if (liquide && VERRE_LIQUIDE_DISPONIBLE) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={theme.sombre ? 'dark' : 'light'}
        isInteractive
        style={[forme, style]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    // L'ombre est posée sur une vue qui ne coupe pas ce qui dépasse, sinon elle serait rognée.
    <View style={[forme, relief && styles.relief, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, forme, styles.coupe]}>
        <BlurView
          intensity={intensite}
          tint={theme.sombre ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.voileCarte }]} />
      </View>
      {children}
      {bord !== 'normal' ? (
        <ContourIrise variante={bord} forme={forme} />
      ) : (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, forme, { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.bordure }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  coupe: { overflow: 'hidden' },
  // Ombre large et douce + petite ombre de contact + reflet de lumière sur le bord haut.
  relief: {
    boxShadow:
      '0px 12px 32px rgba(22, 27, 45, 0.10), 0px 2px 6px rgba(22, 27, 45, 0.06), inset 0px 1px 0px rgba(255, 255, 255, 0.85)',
  },
});
