// Les onglets du bas. Un onglet n'apparaît que lorsqu'il fonctionne (PRD, P14) :
// Semaine arrive en marche 2 (29/11) et remplace la feuille « Mes 4 semaines ».
import { Tabs } from 'expo-router';

import { BarreOnglets, type Onglet } from '../../ui/BarreOnglets';

const ONGLETS: readonly Onglet[] = [
  { nom: 'aujourdhui', libelle: 'Aujourd’hui', icone: 'sun' },
  { nom: 'semaine', libelle: 'Semaine', icone: 'calendar-week' },
];

export default function Onglets() {
  return (
    <Tabs
      tabBar={(props) => <BarreOnglets {...props} onglets={ONGLETS} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="aujourdhui" />
      <Tabs.Screen name="semaine" />
    </Tabs>
  );
}
