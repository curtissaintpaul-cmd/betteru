// L'exercice en grand : ses poses se fondent l'une dans l'autre, en boucle, et l'écran entier prend la couleur de leur décor
// (refonte du 22/12). « Réduire les animations » : la première pose, immobile ; toutes les étapes restent dans la fiche.
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View, type ColorValue } from 'react-native';

import { double } from '../apparence/double';
import { POSES, type Pose } from '../apparence/poses';
import { useNuit } from '../apparence/themes';

const PAS = 1300; // ms par pose
const FONDU = 0.35; // part du pas prise par le passage à la pose suivante
export const SANS_POSE = { jour: ['#EDF3FD', '#DCE7FA', '#BAD0F5'], nuit: ['#0B0C0F', '#14161B', '#262930'] } as const;

export type Lot = keyof typeof POSES; // le mannequin et son décor : bleu clair le jour, noir la nuit
export const useLot = (sexe: 'homme' | 'femme'): Lot => (useNuit() ? `${sexe}-nuit` : sexe);
export const posesDe = (lot: Lot, numero: number | null): readonly Pose[] => (numero === null ? [] : (POSES[lot][numero] ?? []));

// L'opacité de chaque pose : les suivantes passent par-dessus la première, chacune à son tour.
export function useBoucle(nombre: number, reduit: boolean): Animated.AnimatedInterpolation<number>[] {
  const [temps] = useState(() => new Animated.Value(0));
  useEffect(() => {
    temps.setValue(0);
    if (reduit || nombre < 2) return;
    const boucle = Animated.loop(Animated.timing(temps, { toValue: nombre, duration: nombre * PAS, easing: Easing.linear, useNativeDriver: true }));
    boucle.start();
    return () => boucle.stop();
  }, [temps, nombre, reduit]);
  return useMemo(
    () =>
      Array.from({ length: nombre }, (_, i) => {
        // La première s'efface une fois recouverte : sinon son décor se voit en bandes au travers des bords fondus des autres.
        if (i === 0 && nombre < 2) return temps.interpolate({ inputRange: [0, 1], outputRange: [1, 1] });
        if (i === 0) return temps.interpolate({ inputRange: [1, 1.15, nombre - FONDU - 0.15, nombre - FONDU], outputRange: [1, 0, 0, 1], extrapolate: 'clamp' });
        const derniere = i === nombre - 1;
        return temps.interpolate({
          inputRange: [i - FONDU, i, derniere ? i + 1 - FONDU : i + 1, i + 1.001],
          outputRange: [0, 1, 1, 0],
          extrapolate: 'clamp',
        });
      }),
    [temps, nombre],
  );
}

export type Cadre = { haut: number; hauteur: number; largeur: number; ecran: number }; // où va la pose, en points

// Une pose entière dans son cadre, au milieu.
function place(pose: Pose, c: Cadre) {
  const largeur = Math.min(c.largeur, c.hauteur / pose.proportion);
  const hauteur = largeur * pose.proportion;
  return { width: largeur, height: hauteur, left: (c.largeur - largeur) / 2, top: c.haut + (c.hauteur - hauteur) / 2 };
}

// La couleur de ce fond tout en haut de l'écran.
export const hautDuFond = (poses: readonly Pose[]): ColorValue => poses[0]?.fond[0] ?? double(SANS_POSE.jour[0], SANS_POSE.nuit[0]);

export function FondPose({ poses, opacites, cadre }: { poses: readonly Pose[]; opacites: readonly Animated.AnimatedInterpolation<number>[]; cadre: Cadre }) {
  const nuit = useNuit();
  if (!poses.length) return <LinearGradient colors={SANS_POSE[nuit ? 'nuit' : 'jour']} style={StyleSheet.absoluteFill} />;
  return poses.map((pose, i) => {
    const { top, height } = place(pose, cadre);
    // Chaque couleur à la hauteur où elle est dans l'image ; au-dessus et au-dessous, la première et la dernière continuent.
    const reperes = pose.fond.map((_, k) => Math.min(1, Math.max(0, (top + (height * k) / (pose.fond.length - 1)) / cadre.ecran)));
    return (
      <Animated.View key={i} style={[StyleSheet.absoluteFill, i > 0 && { opacity: opacites[i] }]}>
        <LinearGradient colors={pose.fond} locations={reperes as [number, number, ...number[]]} style={StyleSheet.absoluteFill} />
      </Animated.View>
    );
  });
}

export function PoseGrande({ poses, opacites, cadre }: { poses: readonly Pose[]; opacites: readonly Animated.AnimatedInterpolation<number>[]; cadre: Cadre }) {
  return poses.map((pose, i) => (
    <Animated.Image key={i} source={pose.image} style={[styles.pose, place(pose, cadre), { opacity: opacites[i] }]} accessibilityIgnoresInvertColors />
  ));
}

// Les poses de l'exercice suivant, chargées d'avance : rien ne clignote quand on y passe.
export function PosesDAvance({ poses }: { poses: readonly Pose[] }) {
  return (
    <View style={styles.avance} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {poses.map((pose, i) => <Image key={i} source={pose.image} style={styles.point} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  pose: { position: 'absolute' },
  avance: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  point: { position: 'absolute', width: 1, height: 1 },
});
