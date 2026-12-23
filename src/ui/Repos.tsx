// Le repos écrit par le coach (#88) : « Repos 60 s entre les séries ». Une simple ligne : le décompte a été retiré (Curtis,
// 22/12 : il ne le lance jamais) ; il reste dans l'historique Git (c7476ff), et ses règles dans regles/repos.ts.
import { StyleSheet, Text, View } from 'react-native';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { Icone } from './Icone';

export function Repos({ texte, quand }: { texte: string; quand: string }) {
  return (
    <View style={styles.ligne}>
      <Icone nom="clock" couleur={THEME.texteDoux} taille={16} />
      <Text style={[styleTexte(14), { color: THEME.texteDoux, flex: 1 }]}>Repos {texte} {quand}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
});
