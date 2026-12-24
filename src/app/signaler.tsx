// « Signaler » (demande de Curtis, 23/12), depuis Profil : un bug ou une idée, en quelques mots. Le message part au casier,
// d'où il est lu et traité. S'il ne part pas, le texte reste à l'écran.
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Platform, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { versionIos } from '../regles/appareil';
import { THEME } from '../apparence/themes';
import { envoyerSignalement, type Genre } from '../donnees/signalements';
import { Carte } from '../ui/Carte';
import { Choix } from '../ui/Choix';
import { Fermer } from '../ui/Fermer';
import { dire } from '../ui/MotBref';
import { Touchable } from '../ui/Touchable';
import { revenir } from '../ui/revenir';

const GENRES: readonly { valeur: Genre; libelle: string }[] = [
  { valeur: 'bug', libelle: 'Un bug' },
  { valeur: 'idee', libelle: 'Une idée' },
];
const AIDE: Record<Genre, string> = {
  bug: 'Où tu étais, ce que tu as touché, ce qui s’est passé',
  idee: 'Ce qui te manque, ou ce que tu ferais autrement',
};

// L'écran entier, pas la zone visible : clavier ouvert, la fenêtre ne fait plus que la moitié.
const ecranEntier = () => {
  const { width, height } = Dimensions.get('screen');
  return `${Math.round(width)}x${Math.round(height)}`;
};

export default function Signaler() {
  const marges = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const [id] = useState(() => Crypto.randomUUID());
  const [genre, setGenre] = useState<Genre>('bug');
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);
  const page = useRef<ScrollViewInstance>(null);
  const enBas = () => page.current?.scrollToEnd({ animated: true });
  const pret = texte.trim().length >= 3 && !envoi;

  const envoyer = async () => {
    if (!pret) return;
    setEnvoi(true);
    setErreur(false);
    try {
      await envoyerSignalement({ id, genre, texte: texte.trim(), contexte: { ios: Platform.OS === 'web' ? versionIos(navigator.userAgent) : String(Platform.Version), ecran: ecranEntier(), texte: fontScale } });
    } catch (probleme) {
      console.warn(`Signalement non envoyé : ${probleme instanceof Error ? probleme.message : String(probleme)}`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErreur(true);
      return setEnvoi(false);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    revenir('/profil');
    dire('Bien reçu, merci');
  };

  return (
    <ScrollView
      ref={page}
      style={{ backgroundColor: THEME.fond }}
      contentContainerStyle={[styles.page, { paddingBottom: marges.bottom + 20 }]}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.haut}>
        <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte, flex: 1 }]}>{genre === 'bug' ? 'Qu’est-ce qui cloche ?' : 'Ton idée'}</Text>
        <Fermer libelle="Fermer sans envoyer" onPress={() => revenir('/profil')} />
      </View>
      <View style={{ marginTop: 18 }}>
        <Choix question="Tu signales" options={GENRES} valeur={genre} onChoisir={setGenre} />
      </View>
      <Carte style={styles.carte}>
        <TextInput
          value={texte}
          onChangeText={(t) => {
            setTexte(t);
            setErreur(false);
          }}
          onContentSizeChange={() => texte && enBas()}
          autoFocus
          multiline
          scrollEnabled={false}
          maxLength={2000} // la même limite que la base
          editable={!envoi}
          placeholder={AIDE[genre]}
          placeholderTextColor={THEME.texteDoux}
          accessibilityLabel="Ton message"
          style={[styleTexte(17), styles.champ]}
        />
      </Carte>
      <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 10 }]}>Lu par Curtis et par Claude, l’IA qui répare l’app. N’y mets rien sur ta santé.</Text>
      {erreur && <Text accessibilityLiveRegion="polite" style={[styleTexte(15, true), { color: THEME.texte, marginTop: 14 }]}>Pas parti. Vérifie ta connexion et réessaie : ton texte est toujours là.</Text>}
      <Touchable libelle="Envoyer" desactive={!pret} onPress={() => void envoyer()} style={[styles.bouton, { opacity: pret ? 1 : 0.35 }]}>
        {envoi ? <ActivityIndicator color={THEME.surAccent} /> : <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>Envoyer</Text>}
      </Touchable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 20 },
  haut: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  carte: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 16 },
  champ: { color: THEME.texte, minHeight: 130, padding: 0, textAlignVertical: 'top' },
  bouton: { height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: 18, backgroundColor: THEME.accent },
});
