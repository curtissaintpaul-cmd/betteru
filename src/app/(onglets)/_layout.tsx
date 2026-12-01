// Les onglets du bas. Un onglet n'apparaît que lorsqu'il fonctionne (PRD, P14) :
// Semaine arrive en marche 2 (29/11) et remplace la feuille « Mes 4 semaines » ; Duo en marche 3 (30/11).
import { Tabs } from 'expo-router';

import { useNotificationsDuo } from '../../donnees/notificationsDuo';
import { BarreOnglets, type Onglet } from '../../ui/BarreOnglets';

const ONGLETS: readonly Onglet[] = [
  { nom: 'aujourdhui', libelle: 'Aujourd’hui', icone: 'sun' },
  { nom: 'semaine', libelle: 'Semaine', icone: 'calendar-week' },
  { nom: 'duo', libelle: 'Duo', icone: 'users' },
];

export default function Onglets() {
  useNotificationsDuo(); // connecté : adresse de notification inscrite, notification touchée → Duo
  return (
    <Tabs
      tabBar={(props) => <BarreOnglets {...props} onglets={ONGLETS} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="aujourdhui" />
      <Tabs.Screen name="semaine" />
      <Tabs.Screen name="duo" />
    </Tabs>
  );
}
