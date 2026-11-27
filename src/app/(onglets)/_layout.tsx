// Les onglets du bas. Un onglet n'apparaît que lorsqu'il fonctionne (PRD, P14) :
// Coach arrive en 1B, Semaine en marche 2…
import { Tabs } from 'expo-router';

import { BarreOnglets, type Onglet } from '../../ui/BarreOnglets';

const ONGLETS: readonly Onglet[] = [{ nom: 'aujourdhui', libelle: 'Aujourd’hui', icone: 'sun' }];

export default function Onglets() {
  return (
    <Tabs
      tabBar={(props) => <BarreOnglets {...props} onglets={ONGLETS} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="aujourdhui" />
    </Tabs>
  );
}
