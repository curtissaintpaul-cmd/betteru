// Une carte qu'on décolle en gardant le doigt dessus, pour la porter ailleurs (Semaine, et le tuto). Elle rapetisse dès
// qu'elle bouge, pour laisser voir où on la pose.
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, type ViewInstance } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { runOnJS } from 'react-native-worklets';

import { useMouvementReduit } from './Defilement';
import { RESSORT } from './mouvement';

type Props = {
  levee: boolean;
  onLever: () => void;
  onSurvol: (y: number) => void;
  onLacher: (y: number) => boolean;
  reduction?: number; // l'écran dessiné en plus petit (tuto) : le doigt, lui, parcourt de vrais points
  children: ReactNode;
};

export function Portable({ levee, onLever, onSurvol, onLacher, reduction = 1, children }: Props) {
  const surPlace = Platform.OS === 'web' ? reduction : 1; // un navigateur donne la place du doigt dans la carte telle qu'on la voit
  const reduit = useMouvementReduit();
  const y = useSharedValue(0);
  const hauteur = useSharedValue(0);
  const prise = useSharedValue(0); // où le doigt tient la carte, depuis son milieu
  const soulevee = useSharedValue(0);
  const enMain = useSharedValue(0);

  useEffect(() => {
    soulevee.set(reduit ? (levee ? 1 : 0) : withSpring(levee ? 1 : 0, RESSORT.vif));
  }, [levee, reduit, soulevee]);

  // Dans un navigateur, la page doit défiler quand le doigt part d'une carte (`pan-y`), sauf une fois la carte décollée.
  // L'écoute est posée d'avance : Safari ignore celle qu'on ajoute quand le doigt est déjà là.
  const carte = useRef<ViewInstance>(null);
  const tenue = useRef(false);
  useEffect(() => {
    tenue.current = levee;
  }, [levee]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = carte.current as unknown as HTMLElement;
    const retenir = (e: TouchEvent) => {
      if (tenue.current && e.cancelable) e.preventDefault();
    };
    element.addEventListener('touchmove', retenir, { passive: false });
    return () => element.removeEventListener('touchmove', retenir);
  }, []);

  const revenir = () => {
    y.set(withSpring(0, RESSORT.calme));
    enMain.set(withSpring(0, RESSORT.calme));
  };
  const lacher = (ou: number, bougee: boolean) => {
    if (!bougee || !onLacher(ou)) revenir();
  };
  const geste = Gesture.Pan()
    .activateAfterLongPress(350)
    .onStart((e) => {
      prise.set(e.y / surPlace - hauteur.get() / 2);
      runOnJS(onLever)();
    })
    .onUpdate((e) => {
      y.set(e.translationY / reduction);
      if (enMain.get() === 0 && Math.abs(e.translationY) > 6) enMain.set(withSpring(1, { duration: 300, dampingRatio: 1 }));
      runOnJS(onSurvol)(e.absoluteY);
    })
    .onEnd((e) => runOnJS(lacher)(e.absoluteY, Math.abs(e.translationY) > 6))
    .onFinalize((_e, reussi) => {
      if (!reussi) runOnJS(revenir)();
    });

  const porte = useAnimatedStyle(() => {
    const echelle = 1 + 0.02 * soulevee.get() * (1 - enMain.get()) - 0.44 * enMain.get();
    return {
      transform: [
        { translateY: y.get() + prise.get() * (1 - echelle) * enMain.get() },
        { scale: echelle },
        { rotate: `${reduit ? 0 : -1.6 * soulevee.get() * (1 - enMain.get())}deg` },
      ],
    };
  });

  return (
    <GestureDetector gesture={geste} touchAction="pan-y">
      <Animated.View ref={carte} onLayout={(e) => hauteur.set(e.nativeEvent.layout.height)} style={[styles.portable, levee && styles.levee, porte]}>{children}</Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  portable: { borderRadius: 26 },
  levee: { zIndex: 5, boxShadow: '0px 26px 50px rgba(12, 13, 16, 0.42)' },
});
