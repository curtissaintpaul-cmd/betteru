// Partage la position de défilement d'un écran avec les éléments qui en dépendent
// (les contours irisés des cartes), sans la faire passer de composant en composant.
import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

const SANS_DEFILEMENT = new Animated.Value(0);

export const DefilementContexte = createContext<Animated.Value>(SANS_DEFILEMENT);

export function useDefilement(): Animated.Value {
  return useContext(DefilementContexte);
}

// « Réduire les animations » activé dans l'iPhone : rien ne bouge au défilement.
export function useMouvementReduit(): boolean {
  const [reduit, setReduit] = useState(false);
  useEffect(() => {
    if (typeof AccessibilityInfo.isReduceMotionEnabled !== 'function') return;
    AccessibilityInfo.isReduceMotionEnabled().then(setReduit);
    const abonnement = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduit);
    return () => abonnement.remove();
  }, []);
  return reduit;
}
