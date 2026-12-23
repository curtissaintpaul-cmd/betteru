// Le code perso d'un proche (choix de Curtis, 12/12 et 23/12) : 6 chiffres ou plus, choisis ici et retapés. Avec son
// prénom, il rend le compte sur un autre iPhone (« J'ai déjà un compte »). Le code n'est jamais gardé par l'app.
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { codeValide, LONGUEUR_MAX, nettoyerSaisie } from '../regles/code';
import { Carte } from '../ui/Carte';
import { Fermer } from '../ui/Fermer';
import { dire } from '../ui/MotBref';
import { Touchable } from '../ui/Touchable';
import { revenir } from '../ui/revenir';
import { surAppareil } from '../ui/appareil';

export default function CodePerso() {
  const marges = useSafeAreaInsets();
  const { moi, choisirCode } = useEtat();
  const [premier, setPremier] = useState(''); // gardé le temps de le retaper
  const [saisie, setSaisie] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const pret = codeValide(saisie) && !envoi;

  const valider = async () => {
    if (!pret) return;
    setMessage(null);
    if (!premier) {
      setPremier(saisie);
      return setSaisie('');
    }
    if (saisie !== premier) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPremier('');
      setSaisie('');
      return setMessage('Les deux codes sont différents. Recommence.');
    }
    setEnvoi(true);
    const resultat = await choisirCode(saisie);
    setEnvoi(false);
    if (!resultat.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return setMessage(resultat.probleme === 'reseau' ? surAppareil('Pas de réseau. Réessaie quand l’iPhone est connecté.') : 'Ton code n’est pas enregistré. Réessaie dans un instant.');
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    revenir('/profil');
    dire('Ton code est choisi');
  };

  return (
    <ScrollView style={{ backgroundColor: THEME.fond }} contentContainerStyle={[styles.page, { paddingBottom: marges.bottom + 20 }]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <View style={styles.haut}>
        <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte, flex: 1 }]}>{premier ? 'Retape-le' : 'Choisis ton code'}</Text>
        <Fermer libelle="Fermer sans enregistrer" onPress={() => revenir('/profil')} />
      </View>
      <Text style={[styleTexte(16), { color: THEME.texteDoux, marginTop: 8 }]}>
        {premier ? 'Garde-le bien : personne ne pourra le retrouver.' : surAppareil(`6 chiffres ou plus. Avec ton prénom, ${moi?.prenom ?? ''}, il te rend ton compte sur un autre iPhone.`)}
      </Text>
      <Carte style={styles.carte}>
        <TextInput
          key={premier ? 'encore' : 'choisir'} // un champ neuf (et le clavier) à chaque étape
          value={saisie}
          onChangeText={(texte) => {
            setSaisie(nettoyerSaisie(texte));
            setMessage(null);
          }}
          accessibilityLabel={premier ? 'Retape ton code' : 'Ton code, 6 chiffres ou plus'}
          autoFocus
          secureTextEntry
          keyboardType="number-pad"
          textContentType="none"
          autoComplete="off"
          maxLength={LONGUEUR_MAX}
          editable={!envoi}
          placeholder="••••••"
          placeholderTextColor={THEME.texteDoux}
          style={[{ ...styleTitre(34), lineHeight: undefined }, styles.champ]}
        />
      </Carte>
      {message && <Text accessibilityLiveRegion="polite" style={[styleTexte(15, true), { color: THEME.texte, marginTop: 14 }]}>{message}</Text>}
      <Touchable libelle={premier ? 'C’est mon code' : 'Continuer'} desactive={!pret} onPress={() => void valider()} style={[styles.bouton, { opacity: pret ? 1 : 0.35 }]}>
        {envoi ? <ActivityIndicator color={THEME.surAccent} /> : <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>{premier ? 'C’est mon code' : 'Continuer'}</Text>}
      </Touchable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 20 },
  haut: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  carte: { marginTop: 20 },
  champ: { height: 76, textAlign: 'center', letterSpacing: 8, color: THEME.texte },
  bouton: { height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: 18, backgroundColor: THEME.accent },
});
