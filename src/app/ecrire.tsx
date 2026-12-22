// Écrire un mot à l'autre (marche 3, retour de Curtis du 01/12 : dans l'onglet Duo, le clavier cachait le champ et on
// écrivait à l'aveugle ; refonte du 22/12, d'après la maquette validée). Une page qui monte, le clavier déjà ouvert : le
// mot s'écrit en direct dans ta bulle, au-dessus de ta tête, et le champ se pose sur le clavier.
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tenueDe } from '../apparence/images';
import { styleTexte } from '../apparence/polices';
import { MENTHE, THEME } from '../apparence/themes';
import { useDuo } from '../donnees/duo';
import { useEtat } from '../donnees/etat';
import { LONGUEUR_MAX, PHRASES_PRETES, texteEnvoyable } from '../regles/duo';
import { Carte } from '../ui/Carte';
import { useMouvementReduit } from '../ui/Defilement';
import { DuoEnGrand } from '../ui/DuoEnGrand';
import { Fermer } from '../ui/Fermer';
import { Icone } from '../ui/Icone';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';

const PRESQUE_PLEIN = 30; // signes restants : avant, le compte n'apprend rien
const PANNEAU = 160; // les phrases et le champ

export default function Ecrire() {
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const clavier = useClavier();
  const { profil, moi } = useEtat();
  const { autre, encourager } = useDuo();
  const { texte: depart } = useLocalSearchParams<{ texte?: string }>();
  const [texte, setTexte] = useState(typeof depart === 'string' ? depart.slice(0, LONGUEUR_MAX) : '');
  const [envoi, setEnvoi] = useState(false);
  const [hauteur, setHauteur] = useState(0);

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/duo'));
  const prenom = autre?.prenom ?? '…';
  const peutEnvoyer = Boolean(texteEnvoyable(texte)) && Boolean(autre?.id) && !envoi;
  const reste = LONGUEUR_MAX - texte.length;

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
    <View style={{ flex: 1 }} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
      {hauteur > 0 && profil && autre && (
        <DuoEnGrand toi={tenueDe(profil, moi?.portrait)} autre={tenueDe(autre.prenom, autre.portrait)} haut={110} bas={hauteur - marges.bottom - PANNEAU} />
      )}

      <View style={[styles.haut, { top: 16 }]}>
        <Text accessibilityRole="header" style={[styleTexte(17, true), styles.pour]}>Pour {prenom}</Text>
        <Fermer libelle="Fermer sans envoyer" onPress={fermer} />
      </View>
      <View style={[styles.bulle, { top: 72 }]} accessible={false} importantForAccessibility="no-hide-descendants">
        <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{texte || '…'}</Text>
      </View>

      <Animated.View
        style={[styles.bas, { paddingBottom: clavier || Math.max(16, marges.bottom), transitionProperty: 'paddingBottom', transitionDuration: reduit ? 0 : 250, transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1) }]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <LinearGradient colors={['rgba(238,240,243,0)', THEME.fond]} style={{ height: 96 }} />
          <View style={{ flex: 1, backgroundColor: THEME.fond }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={styles.rail} contentContainerStyle={styles.phrases}>
          {PHRASES_PRETES.map((phrase) => {
            const choisie = texte === phrase;
            return (
              <Touchable key={phrase} libelle={`Choisir « ${phrase} »`} choisi={choisie} onPress={() => setTexte(choisie ? '' : phrase)}>
                {choisie ? (
                  <View style={[styles.puce, { backgroundColor: THEME.accent }]}>
                    <Text style={[styleTexte(15, true), { color: THEME.surAccent }]}>{phrase}</Text>
                  </View>
                ) : (
                  <Verre theme={THEME} rayon={22} style={styles.puce}>
                    <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{phrase}</Text>
                  </Verre>
                )}
              </Touchable>
            );
          })}
        </ScrollView>
        <Carte style={styles.champ}>
          <View style={{ flex: 1 }}>
            <TextInput
              value={texte}
              onChangeText={setTexte}
              placeholder={`Ton mot pour ${prenom}`}
              placeholderTextColor={THEME.texteDoux}
              maxLength={LONGUEUR_MAX}
              multiline
              autoFocus
              style={[styleTexte(17, true), styles.saisie]}
              accessibilityLabel={`Message pour ${prenom}`}
            />
            {reste <= PRESQUE_PLEIN && (
              <Text style={[styleTexte(12), { color: THEME.texteDoux }]}>
                {reste} signe{reste > 1 ? 's' : ''} restant{reste > 1 ? 's' : ''}
              </Text>
            )}
          </View>
          <Touchable libelle={`Envoyer à ${prenom}`} desactive={!peutEnvoyer} onPress={envoyer}>
            <View style={[styles.envoyer, { opacity: peutEnvoyer ? 1 : 0.25 }]}>
              <Icone nom="send" couleur={THEME.surAccent} taille={22} />
            </View>
          </Touchable>
        </Carte>
      </Animated.View>
    </View>
  );
}

// La hauteur du clavier, 0 quand il est rangé. La page touche le bas de l'écran : c'est exactement ce qu'il recouvre.
function useClavier(): number {
  const [hauteur, setHauteur] = useState(0);
  useEffect(() => {
    const abonnements = [
      Keyboard.addListener('keyboardWillShow', (e) => setHauteur(e.endCoordinates.height + 10)),
      Keyboard.addListener('keyboardWillHide', () => setHauteur(0)),
    ];
    return () => abonnements.forEach((a) => a.remove());
  }, []);
  return hauteur;
}

const styles = StyleSheet.create({
  haut: { position: 'absolute', left: 20, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pour: { color: THEME.texte },
  bulle: { position: 'absolute', left: 16, maxWidth: 290, borderRadius: 26, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: MENTHE, boxShadow: '0px 10px 26px rgba(12, 13, 16, 0.12)' },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 24 },
  rail: { flexGrow: 0, overflow: 'visible' },
  phrases: { gap: 8, paddingHorizontal: 16 },
  puce: { height: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  champ: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12, paddingLeft: 20, paddingRight: 11, paddingVertical: 11, borderRadius: 34 },
  saisie: { color: THEME.texte, maxHeight: 96, padding: 0, position: 'relative' }, // relative : voir ui/Icone.tsx
  envoyer: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent },
});
