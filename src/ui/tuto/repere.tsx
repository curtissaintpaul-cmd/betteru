// Ce qui permet aux vrais écrans de l'app de se dessiner dans le petit téléphone du tuto : sa largeur, ce que le doigt peut
// y faire défiler, et où regarder (un anneau vert autour du bouton, un doigt qui montre le geste). Hors du tuto, rien de tout
// ça n'existe : la vraie largeur, tout défile, et `Cible` ne dessine rien.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { double } from '../../apparence/double';
import type { Geste } from '../../regles/tuto';
import { useMouvementReduit } from '../Defilement';

export const LARGEUR = 393; // le petit téléphone est un vrai écran de 393 points, réduit

type Ecran = {
  libre: 'cote' | 'haut' | null; // le sens que le doigt peut suivre
  montre: Geste | null; // le geste à montrer
  refus: number; // change quand on touche à côté : l'anneau insiste
};
export const EcranDuTuto = createContext<Ecran | null>(null);

export const useDansLeTuto = (): boolean => useContext(EcranDuTuto) !== null;
export function useLargeur(): number {
  const { width } = useWindowDimensions();
  return useDansLeTuto() ? LARGEUR : width;
}
export function useLibre(sens: 'cote' | 'haut'): boolean {
  const ecran = useContext(EcranDuTuto);
  return ecran === null || ecran.libre === sens;
}

const SIGNAL = double('#22C777', '#9CFFC4');
const TRAIT = 4;
const ECART = 9; // du bouton au bord extérieur de l'anneau

// De 0 à 1, en boucle.
function useTour(duree: number, reduit: boolean): Animated.Value {
  const [temps] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduit) return;
    const boucle = Animated.loop(Animated.timing(temps, { toValue: 1, duration: duree, easing: Easing.linear, useNativeDriver: true }));
    boucle.start();
    return () => boucle.stop();
  }, [temps, duree, reduit]);
  return temps;
}

type PropsCible = { geste: Geste; rayon: number; style?: StyleProp<ViewStyle>; children: ReactNode };

export function Cible(props: PropsCible) {
  const ecran = useContext(EcranDuTuto);
  if (!ecran) return props.children;
  return <Entoure {...props} actif={ecran.montre === props.geste} refus={ecran.refus} />;
}

function Entoure({ actif, refus, rayon, style, children }: PropsCible & { actif: boolean; refus: number }) {
  const reduit = useMouvementReduit();
  const [taille, setTaille] = useState({ l: 0, h: 0 });
  const [bosse] = useState(() => new Animated.Value(1));
  const vu = useRef(refus);
  useEffect(() => {
    if (vu.current === refus) return;
    vu.current = refus;
    if (!actif || reduit) return;
    Animated.sequence([1.06, 1].map((toValue) => Animated.timing(bosse, { toValue, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }))).start();
  }, [refus, actif, reduit, bosse]);
  return (
    <Animated.View style={[style, { transform: [{ scale: bosse }] }]} onLayout={(e) => setTaille({ l: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {children}
      {actif && taille.l > 0 && <Anneau rayon={rayon + ECART} largeur={taille.l + 2 * ECART} hauteur={taille.h + 2 * ECART} reduit={reduit} />}
    </Animated.View>
  );
}

function Anneau({ rayon, largeur, hauteur, reduit }: { rayon: number; largeur: number; hauteur: number; reduit: boolean }) {
  const temps = useTour(1500, reduit);
  const grandir = (cote: number) => temps.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1 + 26 / cote, 1 + 26 / cote], easing: Easing.out(Easing.cubic) });
  return (
    <>
      {!reduit && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.anneau,
            { borderRadius: rayon, opacity: temps.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.9, 0, 0] }), transform: [{ scaleX: grandir(largeur) }, { scaleY: grandir(hauteur) }] },
          ]}
        />
      )}
      <View pointerEvents="none" style={[styles.anneau, { borderRadius: rayon }]} />
    </>
  );
}

// Le doigt qui montre un geste : il se pose, glisse de (dx, dy) et disparaît. `appui` : il reste appuyé.
export function Doigt({ x, y, dx = 0, dy = 0, appui = false }: { x: number; y: number; dx?: number; dy?: number; appui?: boolean }) {
  const reduit = useMouvementReduit();
  const temps = useTour(appui ? 1900 : 2100, reduit);
  const pose = appui ? [0, 0.22, 0.78, 1] : [0, 0.16, 0.66, 0.84, 1];
  const suivre = (sortie: number[]) => temps.interpolate({ inputRange: pose, outputRange: sortie, easing: Easing.bezier(0.45, 0, 0.2, 1) });
  const vie = suivre(appui ? [0, 1, 1, 0] : [0, 1, 1, 0, 0]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.doigt,
        { left: x - 33, top: y - 33 },
        !reduit && {
          opacity: vie,
          transform: [
            ...(appui ? [] : [{ translateX: suivre([0, 0, dx, dx, dx]) }, { translateY: suivre([0, 0, dy, dy, dy]) }]),
            { scale: suivre(appui ? [1.5, 1, 1, 1.5] : [1.35, 1, 1, 1.35, 1.35]) },
          ],
        },
      ]}
    >
      {appui && <View style={styles.halo} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anneau: { position: 'absolute', left: -ECART, right: -ECART, top: -ECART, bottom: -ECART, borderWidth: TRAIT, borderColor: SIGNAL },
  doigt: { position: 'absolute', width: 66, height: 66, borderRadius: 33, borderWidth: TRAIT, borderColor: '#FFFFFF', backgroundColor: 'rgba(156,255,196,0.72)', boxShadow: '0px 6px 22px rgba(12, 13, 16, 0.35)' },
  halo: { position: 'absolute', left: -19, right: -19, top: -19, bottom: -19, borderRadius: 48, borderWidth: 15, borderColor: 'rgba(156,255,196,0.45)' },
});
