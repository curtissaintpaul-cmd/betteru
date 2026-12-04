// Un objectif de course en grand (choix de Curtis, 04/12) : ouvert en touchant une course de la
// liste « Ensuite » de l'onglet Semaine, il montre son billet comme celui de la prochaine course.
// Privé : seuls ses propres objectifs sont sur l'iPhone.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useProgramme } from '../../donnees/programme';
import { jourLocal } from '../../regles/validation';
import { CarteObjectif } from '../../ui/CarteObjectif';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { Touchable } from '../../ui/Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function EcranObjectif() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const marges = useSafeAreaInsets();
  const { objectifs } = useProgramme();
  const objectif = objectifs.find((o) => o.id === id);
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: marges.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={styles.entete}>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>Objectif</Text>
          <Touchable libelle="Fermer" onPress={fermer}>
            <View style={[styles.croix, { borderColor: BORDURE }]}>
              <Icone nom="x" couleur={THEME.texte} taille={18} />
            </View>
          </Touchable>
        </View>
        <View style={{ marginTop: 16 }}>
          {objectif ? (
            <CarteObjectif objectif={objectif} aujourdhui={jourLocal(new Date())} />
          ) : (
            <Text style={[styleTexte(16), { color: THEME.texte }]}>Cette course n’est plus dans tes objectifs.</Text>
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
