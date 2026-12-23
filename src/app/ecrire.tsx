// Écrire un mot à quelqu'un de l'équipe (pour), ou à tout le monde (refonte du 22/12, Équipe du 23/12, d'après les
// maquettes validées). Une page qui monte, le clavier déjà ouvert : le mot s'écrit en direct dans ta bulle, au-dessus de
// ta tête, et le champ se pose sur le clavier.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tenueDe } from '../apparence/images';
import { styleTexte } from '../apparence/polices';
import { MENTHE, SUR_MENTHE, THEME } from '../apparence/themes';
import { useEquipe } from '../donnees/equipe';
import { LONGUEUR_MAX, PHRASES_A_TOUS, PHRASES_PRETES, texteEnvoyable } from '../regles/equipe';
import { Carte } from '../ui/Carte';
import { useMouvementReduit } from '../ui/Defilement';
import { EquipeEnGrand } from '../ui/EquipeEnGrand';
import { Fermer } from '../ui/Fermer';
import { Fondu } from '../ui/Fondu';
import { Icone } from '../ui/Icone';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';

const PRESQUE_PLEIN = 30; // signes restants : avant, le compte n'apprend rien
const PANNEAU = 160; // les phrases et le champ

export default function Ecrire() {
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const clavier = useClavier();
  const { equipe, autres, encourager } = useEquipe();
  const { texte: depart, pour } = useLocalSearchParams<{ texte?: string; pour?: string }>();
  const [texte, setTexte] = useState(typeof depart === 'string' ? depart.slice(0, LONGUEUR_MAX) : '');
  const [envoi, setEnvoi] = useState(false);
  const [hauteur, setHauteur] = useState(0);

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/equipe'));
  const lui = autres.find((m) => m.id === pour);
  const destinataires = lui ? [lui] : pour ? [] : autres;
  const moi = equipe?.membres.find((m) => !autres.includes(m));
  const aQui = destinataires.length === 1 ? destinataires[0].prenom : destinataires.length > 1 ? 'toute l’équipe' : '…';
  const peutEnvoyer = Boolean(texteEnvoyable(texte)) && destinataires.length > 0 && !envoi;
  const reste = LONGUEUR_MAX - texte.length;

  const envoyer = async () => {
    if (!peutEnvoyer) return;
    setEnvoi(true);
    if (await encourager(texte, destinataires.map((m) => m.id))) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      fermer();
    } else {
      setEnvoi(false);
    }
  };

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
      {/* Deux au plus : au-delà, le clavier et les phrases cacheraient les visages */}
      {hauteur > 0 && moi && equipe && (
        <EquipeEnGrand
          personnes={[moi, ...destinataires.slice(0, 1)].map((m) => ({ id: m.id, tenue: tenueDe(m), libelle: m === moi ? 'Toi' : m.prenom }))}
          nom={lui ? lui.prenom : equipe.nom}
          haut={134}
          bas={hauteur - marges.bottom - PANNEAU}
        />
      )}

      <View style={[styles.haut, { top: 16 }]}>
        <Text accessibilityRole="header" style={[styleTexte(17, true), styles.pour]}>Pour {aQui}</Text>
        <Fermer libelle="Fermer sans envoyer" onPress={fermer} />
      </View>
      {texte !== '' && (
        <View style={[styles.bulle, { top: 68 }]} accessible={false} importantForAccessibility="no-hide-descendants">
          <Text style={[styleTexte(16, true), { color: SUR_MENTHE }]}>{texte}</Text>
        </View>
      )}

      <Animated.View
        style={[styles.bas, { paddingBottom: clavier || Math.max(16, marges.bottom), transitionProperty: 'paddingBottom', transitionDuration: reduit ? 0 : 250, transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1) }]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Fondu style={{ height: 96 }} />
          <View style={{ flex: 1, backgroundColor: THEME.fond }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={styles.rail} contentContainerStyle={styles.phrases}>
          {(destinataires.length > 1 ? PHRASES_A_TOUS : PHRASES_PRETES).map((phrase) => {
            const choisie = texte === phrase;
            return (
              <Touchable key={phrase} libelle={`Choisir « ${phrase} »`} choisi={choisie} onPress={() => setTexte(choisie ? '' : phrase)}>
                {choisie ? (
                  <View style={[styles.puce, { backgroundColor: THEME.accent }]}>
                    <Text style={[styleTexte(15, true), { color: THEME.surAccent }]}>{phrase}</Text>
                  </View>
                ) : (
                  <Verre rayon={22} style={styles.puce}>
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
              placeholder={`Ton mot pour ${aQui}`}
              placeholderTextColor={THEME.texteDoux}
              maxLength={LONGUEUR_MAX}
              multiline
              autoFocus
              style={[styleTexte(17, true), styles.saisie]}
              accessibilityLabel={`Message pour ${aQui}`}
            />
            {reste <= PRESQUE_PLEIN && (
              <Text style={[styleTexte(12), { color: THEME.texteDoux }]}>
                {reste} signe{reste > 1 ? 's' : ''} restant{reste > 1 ? 's' : ''}
              </Text>
            )}
          </View>
          <Touchable libelle={`Envoyer à ${aQui}`} desactive={!peutEnvoyer} onPress={envoyer}>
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
  bulle: { position: 'absolute', left: 16, maxWidth: 290, borderRadius: 26, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: MENTHE, borderWidth: 3, borderColor: THEME.fond },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 24 },
  rail: { flexGrow: 0, overflow: 'visible' },
  phrases: { gap: 8, paddingHorizontal: 16 },
  puce: { height: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  champ: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12, paddingLeft: 20, paddingRight: 11, paddingVertical: 11, borderRadius: 34 },
  saisie: { color: THEME.texte, maxHeight: 96, padding: 0, position: 'relative' }, // relative : voir ui/Icone.tsx
  envoyer: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent },
});
