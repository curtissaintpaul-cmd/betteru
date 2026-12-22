// Les onglets du bas. Un onglet n'apparaît que lorsqu'il fonctionne (PRD, P14) :
// Semaine arrive en marche 2 (29/11) et remplace la feuille « Mes 4 semaines » ; Duo en marche 3 (30/11) ;
// Progrès en marche 4 (04/12), entre Semaine et Duo comme dans le PRD (section 10) ;
// Exercices (la bibliothèque) quitte Aujourd'hui pour son propre onglet le 06/12 (choix de Curtis), puis devient un
// bouton rond à côté de la barre le 22/12 (refonte, voir ui/BarreOnglets.tsx).
import { Tabs } from 'expo-router';

import { useEtat } from '../../donnees/etat';
import { useNotificationsDuo } from '../../donnees/notificationsDuo';
import { BarreOnglets, type Onglet } from '../../ui/BarreOnglets';

const ONGLETS: readonly Onglet[] = [
  { nom: 'aujourdhui', libelle: 'Aujourd’hui', icone: 'sun' },
  { nom: 'semaine', libelle: 'Semaine', icone: 'calendar-week' },
  { nom: 'exercices', libelle: 'Exercices', icone: 'barbell' },
  { nom: 'progres', libelle: 'Progrès', icone: 'chart-line' },
  { nom: 'duo', libelle: 'Duo', icone: 'users' },
];

export default function Onglets() {
  useNotificationsDuo(); // connecté : adresse de notification inscrite, notification touchée → Duo
  const { profil } = useEtat();
  const onglets = profil ? ONGLETS : ONGLETS.filter((o) => o.nom !== 'duo'); // un proche n'a pas Duo (en attendant #42)
  return (
    <Tabs
      tabBar={(props) => <BarreOnglets {...props} onglets={onglets} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="aujourdhui" />
      <Tabs.Screen name="semaine" />
      <Tabs.Screen name="exercices" />
      <Tabs.Screen name="progres" />
      <Tabs.Screen name="duo" />
    </Tabs>
  );
}
