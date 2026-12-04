// La page d'un mouvement (choix de Curtis, 04/12) : ouverte en touchant sa ligne dans l'onglet
// Progrès, elle montre la grande courbe et les deux records. Privé : seules ses propres séances.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { mouvements } from '../../regles/progres';
import { CarteMouvement } from '../../ui/CarteMouvement';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { Touchable } from '../../ui/Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function EcranMouvement() {
  const { cle } = useLocalSearchParams<{ cle: string }>();
  const marges = useSafeAreaInsets();
  const { validations } = useEtat();
  const mouvement = mouvements(validations).find((m) => m.cle === cle);
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/progres'));

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: marges.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={styles.entete}>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>Charges</Text>
          <Touchable libelle="Fermer" onPress={fermer}>
            <View style={[styles.croix, { borderColor: BORDURE }]}>
              <Icone nom="x" couleur={THEME.texte} taille={18} />
            </View>
          </Touchable>
        </View>
        <View style={{ marginTop: 16 }}>
          {mouvement ? (
            <CarteMouvement mouvement={mouvement} />
          ) : (
            <Text style={[styleTexte(16), { color: THEME.texte }]}>Ce mouvement n’a pas de charge notée sur cet iPhone.</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  croix: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
