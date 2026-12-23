// La croix des petites feuilles, sur le web seulement (voir _layout) : sans elle, impossible de les
// refermer dans l'app installée depuis Safari, qui n'a pas de bouton « retour ».
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME } from '../apparence/themes';
import { Fermer } from './Fermer';
import { revenir } from './revenir';

export function FermerFeuille() {
  const marges = useSafeAreaInsets();
  return (
    <View style={[styles.barre, { paddingTop: marges.top + 8 }]}>
      <Fermer onPress={() => revenir('/aujourdhui')} />
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, backgroundColor: THEME.fond },
});
