// Panneau pour comparer les maquettes : couleurs, polices, photo, écran.
// Il n'existe que pendant la marche 1A et disparaîtra une fois les choix faits.
import { BlurView } from 'expo-blur';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Touchable } from '../ui/Touchable';
import { styleTexte, type PoliceTexte } from './polices';
import type { Theme } from './themes';

export type Choix = { id: string; nom: string };
export type Rangee = { titre: string; choix: readonly Choix[]; actif: string; onChoisir: (id: string) => void };

type Props = {
  visible: boolean;
  onFermer: () => void;
  theme: Theme;
  texte: PoliceTexte;
  rangees: Rangee[];
};

export function PanneauMaquette({ visible, onFermer, theme, texte, rangees }: Props) {
  const marges = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onFermer}>
      <Pressable style={styles.voile} onPress={onFermer} accessibilityLabel="Fermer les réglages" />
      <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
        <BlurView
          intensity={90}
          tint={theme.sombre ? 'systemThickMaterialDark' : 'systemThickMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.poignee, { backgroundColor: theme.texteDoux }]} />
        <ScrollView contentContainerStyle={{ padding: 20, gap: 22 }} style={styles.liste}>
          {rangees.map((rangee) => (
            <View key={rangee.titre}>
              <Text style={[styleTexte(texte, 13, true), styles.titreRangee, { color: theme.texteDoux }]}>
                {rangee.titre}
              </Text>
              <View style={styles.puces}>
                {rangee.choix.map((choix) => {
                  const actif = choix.id === rangee.actif;
                  return (
                    <Touchable
                      key={choix.id}
                      libelle={`${rangee.titre} : ${choix.nom}`}
                      onPress={() => rangee.onChoisir(choix.id)}
                      style={[
                        styles.puce,
                        { borderColor: actif ? theme.accent : theme.bordure },
                        actif && { backgroundColor: theme.accent },
                      ]}
                    >
                      <Text style={[styleTexte(texte, 15, actif), { color: actif ? theme.surAccent : theme.texte }]}>
                        {choix.nom}
                      </Text>
                    </Touchable>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
        {/* Hors de la zone qui défile : toujours visible en entier */}
        <View style={styles.pied}>
          <Touchable libelle="Terminé" onPress={onFermer} style={[styles.termine, { backgroundColor: theme.accent }]}>
            <Text style={[styleTexte(texte, 17, true), { color: theme.surAccent }]}>Terminé</Text>
          </Touchable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  voile: { flex: 1 },
  feuille: { maxHeight: '82%', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  liste: { flexShrink: 1 },
  poignee: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginTop: 8, opacity: 0.5 },
  titreRangee: { textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  pied: { paddingHorizontal: 20, paddingTop: 8 },
  termine: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
