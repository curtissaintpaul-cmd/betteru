// Le verre : uniquement pour ce qui flotte au-dessus de l'écran (barre d'onglets, panneau de la scène, boutons ronds),
// jamais pour le contenu, qui est posé sur des cartes (Carte.tsx). Trois cas :
// - iOS 26 et plus : le vrai verre liquide d'Apple ;
// - ailleurs : un verre dépoli (flou + voile clair) ;
// - « Réduire la transparence » activé dans l'iPhone : une surface pleine, toujours lisible.
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { THEME, useNuit } from '../apparence/themes';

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
  rayon: number;
  panneau?: boolean; // grande surface avec du texte : plus claire, et elle ne se déforme pas sous le doigt
  intensite?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function Verre({ rayon, panneau = false, intensite = 55, style, children }: Props) {
  const transparenceReduite = useTransparenceReduite();
  const nuit = useNuit();
  const forme: ViewStyle = { borderRadius: rayon };

  if (transparenceReduite) {
    return <View style={[forme, styles.ombre, { backgroundColor: THEME.carte }, style]}>{children}</View>;
  }

  if (VERRE_LIQUIDE_DISPONIBLE) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={nuit ? 'dark' : 'light'}
        tintColor={panneau ? (nuit ? 'rgba(16,18,22,0.40)' : 'rgba(255,255,255,0.28)') : undefined}
        isInteractive={!panneau}
        style={[forme, style]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    // L'ombre est posée sur une vue qui ne coupe pas ce qui dépasse, sinon elle serait rognée.
    <View style={[forme, styles.ombre, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, forme, styles.coupe, { borderColor: THEME.bordure }]}>
        <BlurView
          intensity={intensite}
          tint={nuit ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: THEME.voileCarte }]} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  coupe: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  ombre: { boxShadow: '0px 12px 32px rgba(12, 13, 16, 0.14), 0px 1px 2px rgba(12, 13, 16, 0.08)' },
});
