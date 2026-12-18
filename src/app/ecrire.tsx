// Écrire un mot à l'autre (marche 3, retour de Curtis du 01/12 : dans l'onglet Duo, le clavier
// cachait le champ et on écrivait à l'aveugle). Une page qui monte, le champ tout en haut et le
// clavier déjà ouvert, comme un nouveau message dans Messages : le clavier, en bas, ne peut rien
// cacher. Ouverte depuis l'onglet Duo (champ ou phrase prête, qui remplit le champ) et depuis le bloc
// « … a fait son open gym » d'Aujourd'hui (« Écrire un mot »).
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { imageDuo } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useDuo } from '../donnees/duo';
import { LONGUEUR_MAX, PHRASES_PRETES, texteEnvoyable } from '../regles/duo';
import { FondFlou } from '../ui/FondFlou';
import { Icone } from '../ui/Icone';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function Ecrire() {
  const marges = useSafeAreaInsets();
  const { autre, encourager } = useDuo();
  const { texte: depart } = useLocalSearchParams<{ texte?: string }>();
  const [texte, setTexte] = useState(typeof depart === 'string' ? depart.slice(0, LONGUEUR_MAX) : '');
  const [envoi, setEnvoi] = useState(false);

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/duo'));
  const prenom = autre?.prenom ?? '…';
  const peutEnvoyer = Boolean(texteEnvoyable(texte)) && Boolean(autre?.id) && !envoi;

  const envoyer = async () => {
    if (!peutEnvoyer) return;
    setEnvoi(true);
    if (await encourager(texte)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      fermer();
    } else {
      setEnvoi(false);
    }
  };

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 40, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.barreHaut}>
          {autre && <Image source={imageDuo(autre.prenom, autre.portrait)} style={styles.avatar} />}
          <Text style={[styleTitre(28), { color: THEME.texte, flex: 1 }]} numberOfLines={1}>
            Pour {prenom}
          </Text>
          <Touchable libelle="Fermer sans envoyer" onPress={fermer}>
            <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
              <Icone nom="x" couleur={THEME.texte} taille={20} />
            </Verre>
          </Touchable>
        </View>

        <Verre theme={THEME} rayon={24} relief style={styles.carte}>
          <TextInput
            value={texte}
            onChangeText={setTexte}
            placeholder={`Ton mot pour ${prenom}`}
            placeholderTextColor={THEME.texteDoux}
            maxLength={LONGUEUR_MAX}
            multiline
            autoFocus
            style={[styleTexte(18), styles.saisie, { color: THEME.texte }]}
            accessibilityLabel={`Message pour ${prenom}`}
          />
          <View style={[styles.ligne, styles.pied, { borderColor: BORDURE }]}>
            <Text style={[styleTexte(13), { color: THEME.texteDoux, flex: 1 }]}>
              {LONGUEUR_MAX - texte.length} signe{LONGUEUR_MAX - texte.length > 1 ? 's' : ''} restant{LONGUEUR_MAX - texte.length > 1 ? 's' : ''}
            </Text>
            <Touchable libelle={`Envoyer à ${prenom}`} desactive={!peutEnvoyer} onPress={envoyer}>
              <View style={[styles.ligne, styles.envoyer, { backgroundColor: THEME.accent, opacity: peutEnvoyer ? 1 : 0.25 }]}>
                <Icone nom="send" couleur={THEME.surAccent} taille={18} />
                <Text style={[styleTexte(16, true), { color: THEME.surAccent }]}>Envoyer</Text>
              </View>
            </Touchable>
          </View>
        </Verre>

        <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 20 }]}>Ou une phrase prête</Text>
        <View style={styles.phrases}>
          {PHRASES_PRETES.map((phrase) => {
            const choisie = texte === phrase;
            return (
              <Touchable key={phrase} libelle={`Choisir « ${phrase} »`} onPress={() => setTexte(choisie ? '' : phrase)}>
                <View style={[styles.phrase, choisie ? { backgroundColor: THEME.accent, borderColor: THEME.accent } : { borderColor: BORDURE }]}>
                  <Text style={[styleTexte(14, choisie), { color: choisie ? THEME.surAccent : THEME.texte }]}>{phrase}</Text>
                </View>
              </Touchable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  barreHaut: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  carte: { padding: 18 },
  saisie: { minHeight: 110, textAlignVertical: 'top', padding: 0, position: 'relative' }, // relative : voir ui/Icone.tsx
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pied: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  envoyer: { height: 40, borderRadius: 20, paddingHorizontal: 16 },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  phrase: { height: 36, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
});
