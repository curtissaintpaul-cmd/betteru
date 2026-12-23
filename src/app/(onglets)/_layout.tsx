// Les onglets du bas. Un onglet n'apparaît que lorsqu'il fonctionne (PRD, P14) :
// Semaine arrive en marche 2 (29/11) et remplace la feuille « Mes 4 semaines » ; Duo en marche 3 (30/11), devenu Équipe le 23/12 (#42) ;
// Progrès en marche 4 (04/12), entre Semaine et Équipe comme dans le PRD (section 10) ;
// Exercices (la bibliothèque) quitte Aujourd'hui pour son propre onglet le 06/12 (choix de Curtis), puis devient un
// bouton rond à côté de la barre le 22/12 (refonte, voir ui/BarreOnglets.tsx).
import { Tabs, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { THEME } from '../../apparence/themes';
import { useEquipe } from '../../donnees/equipe';
import { useNotificationsEquipe } from '../../donnees/notificationsEquipe';
import { BarreOnglets, type Onglet } from '../../ui/BarreOnglets';
import { REGLAGE_ONGLETS, useOngletsPrets } from '../../ui/onglets';

const ONGLETS: readonly Onglet[] = [
  { nom: 'aujourdhui', libelle: 'Aujourd’hui', icone: 'sun' },
  { nom: 'semaine', libelle: 'Semaine', icone: 'calendar-week' },
  { nom: 'exercices', libelle: 'Exercices', icone: 'barbell' },
  { nom: 'progres', libelle: 'Progrès', icone: 'chart-line' },
  { nom: 'equipe', libelle: 'Équipe', icone: 'users' },
];

// Un navigateur garde les onglets quittés SOUS l'onglet ouvert : sans fond, on les voit au travers (vu le 23/12).
const FOND = Platform.OS === 'web' ? THEME.fond : 'transparent';

export default function Onglets() {
  useNotificationsEquipe(); // connecté : adresse de notification inscrite, notification touchée → l'écran concerné
  useFeteStatue();
  const prets = useOngletsPrets();
  return (
    <Tabs
      {...REGLAGE_ONGLETS}
      tabBar={(props) => <BarreOnglets {...props} onglets={ONGLETS} />}
      screenOptions={{ lazy: !prets, headerShown: false, sceneStyle: { backgroundColor: FOND } }}
    >
      <Tabs.Screen name="aujourdhui" />
      <Tabs.Screen name="semaine" />
      <Tabs.Screen name="exercices" />
      <Tabs.Screen name="progres" />
      <Tabs.Screen name="equipe" />
    </Tabs>
  );
}

// Une statue vient d'être gagnée : elle s'ouvre toute seule, une fois revenu sur un onglet (jamais pendant une séance ni
// par-dessus « BRAVO »).
function useFeteStatue() {
  const { aFeter, fetee } = useEquipe();
  const chemin = usePathname();
  const surUnOnglet = ONGLETS.some((o) => chemin === `/${o.nom}`);
  useEffect(() => {
    if (!aFeter || !surUnOnglet) return;
    const depart = setTimeout(() => {
      fetee();
      router.push({ pathname: '/statue/[cle]', params: { cle: aFeter.cle, fete: '1', autres: String(aFeter.autres) } });
    }, 900);
    return () => clearTimeout(depart);
  }, [aFeter, surUnOnglet, fetee]);
}
