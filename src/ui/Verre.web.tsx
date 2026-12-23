// Le verre, dans un navigateur (23/12). Apple garde son verre liquide pour les vraies apps : ici, on l'imite. Les teintes sont
// mesurées sur l'app iPhone de Curtis (même écran, avec et sans verre) : très clair, un flou léger qui laisse deviner ce qui
// passe dessous, un fil de lumière en haut et en bas, un trait gris très fin autour. Manque la déformation des bords,
// que Safari ne sait pas faire.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { double } from '../apparence/double';

type Props = {
  rayon: number;
  panneau?: boolean; // grande surface avec du texte : plus de flou
  intensite?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

const TEINTE = double('rgba(255,255,255,0.74)', 'rgba(34,37,44,0.58)');
const LUMIERE = double('rgba(255,255,255,0.95)', 'rgba(255,255,255,0.22)');
const LUMIERE_COTE = double('rgba(255,255,255,0.55)', 'rgba(255,255,255,0.10)');
const CREUX = double('rgba(70,78,96,0.10)', 'rgba(0,0,0,0.25)');
const TRAIT = double('rgba(30,36,50,0.17)', 'rgba(255,255,255,0.10)');
const PORTEE = double('rgba(12,13,16,0.07)', 'rgba(0,0,0,0.35)');

const flou = (points: number) => ({ backdropFilter: `blur(${points}px) saturate(170%)`, WebkitBackdropFilter: `blur(${points}px) saturate(170%)` }) as ViewStyle;
const FLOU = { petit: flou(5), panneau: flou(14) };
const RESSORT = { transitionProperty: 'transform', transitionDuration: '260ms', transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)' } as unknown as ViewStyle;

export function Verre({ rayon, panneau = false, style, children }: Props) {
  // Sous le doigt, un petit verre gonfle un peu, comme celui d'Apple.
  const [appuye, setAppuye] = useState(false);
  const relacher = () => setAppuye(false);
  return (
    // Le flou est sur la vue qui porte le contenu, jamais sur une vue posée derrière lui : dans ce cas Safari floute aussi le
    // contenu, à l'intérieur d'une page qui défile (panneau de l'accueil illisible sur l'iPhone, 23/12).
    <View
      onPointerDown={panneau ? undefined : () => setAppuye(true)}
      onPointerUp={relacher}
      onPointerCancel={relacher}
      onPointerLeave={relacher}
      style={[{ borderRadius: rayon }, styles.verre, panneau ? FLOU.panneau : [FLOU.petit, RESSORT], appuye && styles.gonfle, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  gonfle: { transform: [{ scale: 1.03 }] },
  verre: {
    backgroundColor: TEINTE,
    boxShadow: [
      `inset 0px 1.2px 0.8px ${String(LUMIERE)}`,
      `inset 0px -1.2px 0.8px ${String(LUMIERE)}`,
      `inset 1px 0px 0.6px ${String(LUMIERE_COTE)}`,
      `inset -1px 0px 0.6px ${String(LUMIERE_COTE)}`,
      `inset 0px 7px 9px -7px ${String(CREUX)}`,
      `inset 0px -7px 9px -7px ${String(CREUX)}`,
      `0px 0px 0px 0.6px ${String(TRAIT)}`,
      `0px 4px 14px ${String(PORTEE)}`,
    ].join(', '),
  },
});
