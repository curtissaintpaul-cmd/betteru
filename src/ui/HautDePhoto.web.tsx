// Dans l'app installée depuis Safari, une photo ne peut pas passer derrière l'heure : Apple l'interdit aux sites, ou la floute.
// Pour qu'elle ne s'arrête pas d'un trait, elle sort peu à peu de la couleur du bandeau (23/12).
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { BANDEAU, installeeSurIPhone } from './Marges.web';
import { useDansLeTuto } from './tuto/repere';

const part = (p: number) => `color-mix(in srgb, var(--bandeau) ${p}%, transparent)`;
const FONDU = {
  backgroundImage: `linear-gradient(var(--bandeau) ${BANDEAU}px, ${part(86)} 22%, ${part(58)} 42%, ${part(27)} 64%, ${part(8)} 83%, transparent)`,
} as unknown as ViewStyle;

export function HautDePhoto({ top = 0 }: { top?: number }) {
  const tuto = useDansLeTuto(); // le petit téléphone n'a pas de bandeau
  return installeeSurIPhone && !tuto ? <View style={[styles.haut, FONDU, { top }]} /> : null;
}

const styles = StyleSheet.create({ haut: { position: 'absolute', left: 0, right: 0, height: 150, pointerEvents: 'none' } });
