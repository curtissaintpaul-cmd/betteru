// La croix des petites feuilles, sur le web seulement (voir _layout) : sans elle, impossible de les
// refermer dans l'app installée depuis Safari, qui n'a pas de bouton « retour ».
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME } from '../apparence/themes';
import { Icone } from './Icone';
import { Touchable } from './Touchable';

export function FermerFeuille() {
  const marges = useSafeAreaInsets();
  return (
    <View style={[styles.barre, { paddingTop: marges.top + 8 }]}>
      <Touchable
        libelle="Fermer"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'))}
        style={styles.rond}
      >
        <Icone nom="x" couleur={THEME.texte} taille={20} />
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, backgroundColor: THEME.fond },
  rond: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.surfaceOpaque },
});
