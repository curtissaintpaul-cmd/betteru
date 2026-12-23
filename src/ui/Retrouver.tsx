// « J'ai déjà un compte », dans la vitre de l'accueil : son prénom et son code perso, une seule fois sur cet iPhone.
// Le même écran pour tous (duo et proches) : on ne montre pas qui a un compte.
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import type { ProblemeEntree } from '../donnees/comptes';
import { useEtat } from '../donnees/etat';
import { codeValide, LONGUEUR_MAX, nettoyerSaisie } from '../regles/code';
import { Touchable } from './Touchable';
import { surAppareil } from './appareil';

const REFUS: Partial<Record<ProblemeEntree, string>> = {
  'code-incorrect': 'Ce prénom et ce code ne vont pas ensemble.',
  reseau: surAppareil('Pas de réseau. Réessaie quand l’iPhone est connecté.'),
  'trop-d-essais': 'Trop d’essais d’affilée. Attends quelques minutes.',
};

export function Retrouver({ onEntre, onInvitation }: { onEntre: () => void; onInvitation: () => void }) {
  const { retrouver } = useEtat();
  const [prenom, setPrenom] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const champCode = useRef<TextInputInstance>(null);
  const pret = !!prenom.trim() && codeValide(code) && !envoi;

  const valider = async () => {
    if (!pret) return;
    setEnvoi(true);
    setMessage(null);
    const resultat = await retrouver(prenom, code);
    setEnvoi(false);
    Haptics.notificationAsync(resultat.ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    if (resultat.ok) return onEntre();
    setCode('');
    setMessage(REFUS[resultat.probleme] ?? 'Le casier n’a pas répondu comme prévu. Réessaie dans un instant.');
  };

  return (
    <View>
      <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte }]}>Te revoilà</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>{surAppareil('Ton prénom et ton code. Une seule fois sur cet iPhone.')}</Text>
      <TextInput
        value={prenom}
        onChangeText={(t) => { setPrenom(t); setMessage(null); }}
        placeholder="Ton prénom"
        placeholderTextColor={THEME.texteDoux}
        accessibilityLabel="Ton prénom"
        autoCorrect={false}
        maxLength={30}
        returnKeyType="next"
        onSubmitEditing={() => champCode.current?.focus()}
        style={[styleTexte(19, true), styles.champ]}
      />
      <TextInput
        ref={champCode}
        value={code}
        onChangeText={(t) => { setCode(nettoyerSaisie(t)); setMessage(null); }}
        placeholder="Ton code"
        placeholderTextColor={THEME.texteDoux}
        accessibilityLabel="Ton code"
        secureTextEntry
        keyboardType="number-pad"
        textContentType="none"
        autoComplete="off"
        maxLength={LONGUEUR_MAX}
        style={[styleTexte(19, true), styles.champ]}
      />
      {message && <Text accessibilityLiveRegion="polite" style={[styleTexte(14, true), { color: THEME.texte, marginTop: 12 }]}>{message}</Text>}
      <Touchable libelle="Entrer" desactive={!pret} onPress={() => void valider()} style={[styles.bouton, { opacity: pret ? 1 : 0.35 }]}>
        {envoi ? <ActivityIndicator color={THEME.surAccent} /> : <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Entrer</Text>}
      </Touchable>
      <Touchable libelle="J’ai un code d’invitation" onPress={onInvitation} style={styles.lien}>
        <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>J’ai un code d’invitation</Text>
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  champ: { height: 58, borderRadius: 20, paddingHorizontal: 20, marginTop: 12, color: THEME.texte, lineHeight: undefined, letterSpacing: 0, backgroundColor: THEME.champ }, // 0 : iOS réutilise le champ du code d'invitation, avec ses lettres espacées
  bouton: { height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: 16, backgroundColor: THEME.accent },
  lien: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
