// Barre d'onglets flottante en verre liquide (celle des maquettes).
//
// Pourquoi pas la barre native d'iOS : Snack (qui fait tourner l'app Mac éteint) ne la connaît pas
// (« Unable to resolve module expo-router/native-tabs », vu le 27/11). Celle-ci passe partout et
// utilise la même matière : le vrai verre liquide d'Apple sur iOS 26.
import * as Haptics from 'expo-haptics';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { Icone } from './Icone';
import type { NomIcone } from './icones-tabler';
import { Touchable } from './Touchable';
import { Verre } from './Verre';

export type Onglet = { nom: string; libelle: string; icone: NomIcone };

// Le strict nécessaire des propriétés qu'Expo Router donne à une barre d'onglets.
// navigateToTab (versions récentes) ou navigation.navigate (versions plus anciennes, dont Snack).
type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab?: (cle: string) => void;
  navigation?: { navigate: (nom: string) => void };
  onglets: readonly Onglet[];
};

export function BarreOnglets({ state, navigateToTab, navigation, onglets }: Props) {
  const marges = useSafeAreaInsets();

  const ouvrir = (cle: string, nom: string) => {
    if (navigateToTab) navigateToTab(cle);
    else navigation?.navigate(nom);
  };

  return (
    <View pointerEvents="box-none" style={[styles.conteneur, { bottom: marges.bottom + 6 }]}>
      <Verre theme={THEME} rayon={30} liquide intensite={80} style={styles.barre}>
        {state.routes.map((route, index) => {
          const onglet = onglets.find((o) => o.nom === route.name);
          if (!onglet) return null;
          const actif = index === state.index;
          const couleur = actif ? THEME.texte : THEME.texteDoux;
          return (
            <Touchable
              key={route.key}
              libelle={onglet.libelle}
              onPress={() => {
                if (!actif) Haptics.selectionAsync();
                ouvrir(route.key, route.name);
              }}
              style={styles.onglet}
            >
              <Icone nom={onglet.icone} couleur={couleur} taille={22} />
              <Text style={[styleTexte(11, actif), { color: couleur, lineHeight: 14 }]}>{onglet.libelle}</Text>
            </Touchable>
          );
        })}
      </Verre>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  barre: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, gap: 4 },
  onglet: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 68, paddingVertical: 4 }, // 5 onglets tiennent sur 375 pt
});
