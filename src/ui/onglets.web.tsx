// Les onglets dans un navigateur (23/12). Un onglet quitté y était « démonté » de l'écran : Safari oubliait où il en était, et
// l'accueil revenait tout blanc. Il reste maintenant en place, seulement invisible. Et une fois le premier écran affiché,
// les autres onglets se préparent d'avance : on les ouvre sans attendre.
import { useNavigation, type Tabs } from 'expo-router';
import { useEffect, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

type Navigation = { getState: () => { index: number; routes: { key: string }[] } | undefined; addListener: (evenement: 'state', suite: () => void) => () => void };

function Onglet({ cle, children }: { cle: string; children: ReactNode }) {
  const navigation = useNavigation() as unknown as Navigation;
  const ouvert = useSyncExternalStore(
    (prevenir) => navigation.addListener('state', prevenir),
    () => {
      const etat = navigation.getState();
      return !etat || etat.routes[etat.index]?.key === cle;
    },
  );
  return <View style={[styles.onglet, !ouvert && CACHE]}>{children}</View>;
}

const CACHE = { visibility: 'hidden' } as unknown as ViewStyle;
const styles = StyleSheet.create({ onglet: { flex: 1 } });

export const REGLAGE_ONGLETS = {
  detachInactiveScreens: false,
  screenLayout: ({ route, children }: { route: { key: string }; children: ReactNode }) => <Onglet cle={route.key}>{children}</Onglet>,
} as unknown as Pick<ComponentProps<typeof Tabs>, 'detachInactiveScreens' | 'screenLayout'>;

export function useOngletsPrets(): boolean {
  const [prets, setPrets] = useState(false);
  useEffect(() => {
    const depart = setTimeout(() => setPrets(true), 900);
    return () => clearTimeout(depart);
  }, []);
  return prets;
}
