// Web seulement : prévient quand le navigateur refuse d'ouvrir la poche (donnees/poche.ts), c'est-à-dire
// en navigation privée, ou quand BetterU est déjà ouvert dans un autre onglet.
// Sans ce message, l'app afficherait le programme d'exemple comme si de rien n'était.
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { essayerPoche } from '../donnees/poche';
import { Touchable } from './Touchable';

export function AlertePoche() {
  const [fermee, setFermee] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    essayerPoche().catch(() => setFermee(true));
  }, []);
  if (!fermee) return null;
  return (
    <View style={styles.page}>
      <Text style={[styleTitre(28), { color: THEME.texte }]}>BetterU ne peut rien garder ici</Text>
      <Text style={[styleTexte(16), styles.ligne]}>
        L’app a besoin d’un petit espace de rangement pour tes séances, et ton navigateur le refuse.
      </Text>
      <Text style={[styleTexte(16), styles.ligne]}>• BetterU est ouvert dans un autre onglet ? Ferme-le.</Text>
      <Text style={[styleTexte(16), styles.ligne]}>• Tu es en navigation privée ? Ouvre le lien dans un onglet normal.</Text>
      <Touchable libelle="Réessayer" onPress={() => window.location.reload()} style={styles.bouton}>
        <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Réessayer</Text>
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: 28, backgroundColor: THEME.fond },
  ligne: { color: THEME.texte, marginTop: 14 },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 28, backgroundColor: THEME.accent },
});
