// La même bulle dans un navigateur (23/12) : du verre, comme sur l'iPhone. En route, elle s'étire et s'aplatit comme une
// goutte, puis reprend sa forme avec un léger rebond.
import { useLayoutEffect, useRef } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';

import { double } from '../apparence/double';
import type { PropsBulle } from './Bulle';

const MATIERE = double('rgba(255,255,255,0.80)', 'rgba(255,255,255,0.15)');
const LUMIERE = double('rgba(255,255,255,1)', 'rgba(255,255,255,0.28)');
const OMBRE = double('rgba(30,36,50,0.13)', 'rgba(0,0,0,0.30)');

export function Bulle({ x, largeur, bord, rayon, visible, reduit }: PropsBulle) {
  const vue = useRef<ViewInstance>(null);
  const avant = useRef<number | null>(null);
  useLayoutEffect(() => {
    const depart = avant.current;
    avant.current = visible ? x : null;
    if (depart === null || !visible || depart === x || reduit) return;
    const goutte = vue.current as unknown as HTMLElement;
    const etire = Math.min(1.34, 1.14 + Math.abs(x - depart) / 900);
    const pose = (tx: number, sx: number, sy: number) => `translateX(${tx}px) scale(${sx}, ${sy})`;
    const trajet = goutte.animate(
      [
        { transform: pose(depart, 1, 1), easing: 'cubic-bezier(0.4, 0, 0.7, 0.6)' },
        { transform: pose(depart + (x - depart) * 0.62, etire, 0.9), offset: 0.36, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' },
        { transform: pose(x, 0.965, 1.035), offset: 0.74, easing: 'ease-in-out' },
        { transform: pose(x, 1, 1) },
      ],
      { duration: 460 },
    );
    return () => trajet.cancel();
  }, [x, visible, reduit]);
  return (
    <View
      ref={vue}
      style={[styles.bulle, { left: bord, top: bord, bottom: bord, borderRadius: rayon, width: largeur, opacity: visible ? 1 : 0, transform: [{ translateX: x }] }]}
    />
  );
}

const styles = StyleSheet.create({
  bulle: {
    position: 'absolute',
    pointerEvents: 'none',
    backgroundColor: MATIERE,
    boxShadow: `0px 2px 9px ${String(OMBRE)}, inset 0px 1px 1px ${String(LUMIERE)}, inset 0px -1px 1px ${String(LUMIERE)}`,
  },
});
