// Un mot bref (« En forme, c'est noté ») qui sort de l'îlot noir de l'iPhone puis y rentre. Sur un iPhone sans îlot,
// il descend du haut de l'écran. Un seul à la fois. Posé une fois dans app/_layout.tsx ; de partout : dire('…').
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { styleTexte } from '../apparence/polices';
import { useMouvementReduit } from './Defilement';

export const RESTE = 2400; // ms : le temps de lire une courte phrase
const ILOT = { largeur: 94, hauteur: 36 }; // le plus petit des îlots : le mot part de derrière lui
const TEMPS = 420;

// Un navigateur n'a pas de fenêtre au-dessus des autres : sans ceci, le mot se poserait sous le bas de l'écran.
const FIXE_WEB = { position: 'fixed', zIndex: 9999 } as unknown as ViewStyle;

let afficher: ((texte: string) => void) | null = null;
export const dire = (texte: string) => afficher?.(texte);

export function MotBref() {
  const [mot, setMot] = useState<{ texte: string; n: number } | null>(null);
  useEffect(() => {
    let fin: ReturnType<typeof setTimeout> | undefined;
    afficher = (texte) => {
      clearTimeout(fin);
      setMot({ texte, n: Date.now() });
      AccessibilityInfo.announceForAccessibility?.(texte); // absent du web
      fin = setTimeout(() => setMot(null), RESTE + TEMPS);
    };
    return () => {
      clearTimeout(fin);
      afficher = null;
    };
  }, []);
  // Par-dessus tout, feuilles comprises : sans cette fenêtre, une page ouverte (Profil) cacherait le mot.
  return mot && <FullWindowOverlay><Bulle key={mot.n} texte={mot.texte} /></FullWindowOverlay>;
}

// `ilot` : le petit téléphone du tuto en a toujours un ; sinon, c'est l'iPhone qui le dit.
export function Bulle({ texte, ilot: force = false }: { texte: string; ilot?: boolean }) {
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const ilot = force || (Platform.OS !== 'web' && marges.top >= 59); // iPhone 14 Pro et suivants ; en dessous, encoche ou pas d'îlot
  const haut = ilot ? (marges.top >= 62 ? 14 : 11) : marges.top + 6;
  const [taille, setTaille] = useState({ largeur: 0, hauteur: 0 });
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    if (!taille.largeur) return;
    const ouvrir = requestAnimationFrame(() => setOuvert(true));
    const fermer = setTimeout(() => setOuvert(false), RESTE);
    return () => {
      cancelAnimationFrame(ouvrir);
      clearTimeout(fermer);
    };
  }, [taille.largeur]);

  const deploye = ouvert || (reduit && taille.largeur > 0);
  return (
    <View pointerEvents="none" style={[styles.zone, Platform.OS === 'web' && !force && FIXE_WEB, { top: haut }]}>
      <Animated.View
        entering={reduit || !ilot ? FadeIn.duration(180) : undefined}
        exiting={reduit || !ilot ? FadeOut.duration(180) : undefined}
        style={[
          styles.bulle,
          {
            width: deploye ? taille.largeur : ILOT.largeur,
            height: deploye ? taille.hauteur : ILOT.hauteur,
            borderRadius: deploye ? 30 : ILOT.hauteur / 2,
            transitionProperty: ['width', 'height', 'borderRadius'],
            transitionDuration: reduit ? 0 : TEMPS,
            transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1),
          },
        ]}
      >
        {/* Mesuré à l'aise dans une zone large : la bulle fermée est plus étroite que le mot */}
        <View style={styles.mesure}>
          <View
            style={[styles.texte, { paddingTop: ilot ? ILOT.hauteur + 6 : 14 }]}
            onLayout={(e) => setTaille({ largeur: Math.ceil(e.nativeEvent.layout.width), hauteur: Math.ceil(e.nativeEvent.layout.height) })}
          >
            <Text style={[styleTexte(16, true), { color: '#FFFFFF' }]} numberOfLines={1}>{texte}</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bulle: { backgroundColor: '#000000', overflow: 'hidden', alignItems: 'center' },
  mesure: { position: 'absolute', top: 0, width: 340, alignItems: 'center' },
  texte: { minWidth: 190, paddingHorizontal: 24, paddingBottom: 14, alignItems: 'center' },
});
