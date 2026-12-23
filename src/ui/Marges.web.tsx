// Les marges de l'écran dans un navigateur (23/12). Expo Router y met zéro partout : la barre du bas touchait le trait
// d'accueil de l'iPhone. On mesure donc les vraies.
//
// En haut, l'app installée commence juste sous l'heure. Depuis iOS 26, l'iPhone floute cette frontière, titres compris,
// sauf si un élément de couleur unie d'au moins 10 points est collé en haut de la page : c'est le bandeau de
// public/index.html, à qui on laisse sa place. Il prolonge sa couleur derrière l'heure (voir teinteDuHaut.web.ts).
import { useLayoutEffect, type ReactNode } from 'react';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets, type Metrics } from 'react-native-safe-area-context';

export const BANDEAU = 12;
export const installeeSurIPhone = (navigator as { standalone?: boolean }).standalone === true;
const depart = (): Metrics => ({
  frame: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
  insets: { top: 0, bottom: 0, left: 0, right: 0 },
});

export function Marges({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={depart()}>
      <Ajustees>{children}</Ajustees>
    </SafeAreaProvider>
  );
}

function Ajustees({ children }: { children: ReactNode }) {
  const mesurees = useSafeAreaInsets();
  // Page déjà sous l'heure : la marge du haut ne compte pas une deuxième fois.
  const sousLHeure = window.innerHeight < window.screen.height - 30;
  const top = installeeSurIPhone ? (sousLHeure ? BANDEAU : Math.max(BANDEAU, mesurees.top)) : mesurees.top;
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--hauteur-bandeau', installeeSurIPhone ? `${top}px` : '0px');
  }, [top]);
  return <SafeAreaInsetsContext.Provider value={{ ...mesurees, top }}>{children}</SafeAreaInsetsContext.Provider>;
}
