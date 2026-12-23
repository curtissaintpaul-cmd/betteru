import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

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
