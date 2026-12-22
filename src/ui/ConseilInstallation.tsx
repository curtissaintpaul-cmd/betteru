// « Installe BetterU d'abord » : affiché dans Safari sur iPhone, jamais dans l'app installée ni dans
// Expo Go.
//
// Pourquoi avant d'entrer son code : l'iPhone range les données de Safari et celles de l'app installée
// dans deux tiroirs séparés. Un code entré dans Safari serait à retaper dans l'app, et ce qui n'est
// gardé que sur l'iPhone resterait dans le mauvais tiroir.
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { Touchable } from './Touchable';

function dansSafariSurIPhone(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  // Un iPad se présente comme un Mac, mais lui a un écran tactile.
  const appareilApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const installee = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return appareilApple && !installee && !dejaVu();
}

// « Continuer dans Safari quand même » vaut pour cet onglet, même si la page se recharge.
const CLE = 'conseil-installation-vu';
function dejaVu(): boolean {
  try {
    return sessionStorage.getItem(CLE) !== null;
  } catch {
    return false; // stockage refusé par le navigateur : on remontre le conseil, sans gravité
  }
}
function retenir() {
  try {
    sessionStorage.setItem(CLE, 'oui');
  } catch {
    // idem
  }
}

export function ConseilInstallation() {
  const marges = useSafeAreaInsets();
  const [visible, setVisible] = useState(dansSafariSurIPhone);
  if (!visible) return null;
  const continuer = () => {
    retenir();
    setVisible(false);
  };
  return (
    <View style={styles.voile}>
      <View style={[styles.carte, { paddingBottom: marges.bottom + 20 }]}>
        <Text style={[styleTitre(28), { color: THEME.texte }]}>Installe BetterU d’abord</Text>
        <Text style={[styleTexte(16), styles.etape]}>1. Touche le bouton Partager de Safari (carré avec une flèche vers le haut, parfois rangé dans le menu •••).</Text>
        <Text style={[styleTexte(16), styles.etape]}>2. Choisis « Sur l’écran d’accueil », puis « Ajouter ».</Text>
        <Text style={[styleTexte(16), styles.etape]}>3. Ouvre BetterU avec sa nouvelle icône, et entre ton code là-bas.</Text>
        <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 14 }]}>
          Ce que tu fais ici, dans Safari, ne suit pas dans l’app installée.
        </Text>
        <Touchable libelle="Continuer dans Safari" onPress={continuer} style={styles.lien}>
          <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Continuer dans Safari quand même</Text>
        </Touchable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  voile: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: 'rgba(12,13,16,0.45)' },
  carte: { backgroundColor: THEME.fond, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 28 },
  etape: { color: THEME.texte, marginTop: 14 },
  lien: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
});
