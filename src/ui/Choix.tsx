// Une rangée de grosses pastilles, une seule choisie (Oui / Non, Facile / Moyen / Dur…).
// Utilisée par la feuille de fin de séance et le panneau de note d'un exercice.
import { StyleSheet, Text, View } from 'react-native';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { Touchable } from './Touchable';

export type Option<T> = { valeur: T; libelle: string };

export function Choix<T>({ options, valeur, onChoisir }: { options: Option<T>[]; valeur: T | undefined; onChoisir: (valeur: T) => void }) {
  return (
    <View style={styles.choix}>
      {options.map((option) => {
        const choisi = option.valeur === valeur;
        return (
          <Touchable
            key={option.libelle}
            libelle={option.libelle}
            onPress={() => onChoisir(option.valeur)}
            style={[styles.pastille, { borderColor: choisi ? THEME.accent : 'rgba(12,13,16,0.14)', backgroundColor: choisi ? THEME.accent : 'transparent' }]}
          >
            <Text style={[styleTexte(16, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{option.libelle}</Text>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  choix: { flexDirection: 'row', gap: 10 },
  pastille: { flex: 1, height: 50, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
