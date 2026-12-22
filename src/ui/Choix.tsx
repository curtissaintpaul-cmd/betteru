// Une rangée de réponses, une seule choisie : une pastille blanche glisse vers la réponse touchée.
// Utilisée par la forme du jour, la fin de séance, la note d'un exercice et les cours réservés.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useMouvementReduit } from './Defilement';
import { Touchable } from './Touchable';

export type Option<T> = { valeur: T; libelle: string };

const BORD = 4;

type Props<T> = { options: readonly Option<T>[]; valeur: T | undefined; onChoisir: (valeur: T) => void; question?: string };

export function Choix<T>({ options, valeur, onChoisir, question }: Props<T>) {
  const reduit = useMouvementReduit();
  const [largeur, setLargeur] = useState(0);
  const rang = options.findIndex((o) => o.valeur === valeur);
  const pas = Math.max(0, (largeur - 2 * BORD) / options.length);
  return (
    <View style={styles.rail} onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
      {rang >= 0 && largeur > 0 && (
        <Animated.View
          style={[
            styles.pastille,
            {
              width: pas,
              transform: [{ translateX: rang * pas }],
              transitionProperty: 'transform',
              transitionDuration: reduit ? 0 : 350,
              transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1),
            },
          ]}
        />
      )}
      {options.map((o) => (
        <Touchable
          key={o.libelle}
          libelle={question ? `${question} : ${o.libelle}` : o.libelle}
          choisi={o.valeur === valeur}
          onPress={() => onChoisir(o.valeur)}
          style={styles.reponse}
        >
          <Text
            style={[styleTexte(15, true), { color: o.valeur === valeur ? THEME.texte : THEME.texteDoux }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {o.libelle}
          </Text>
        </Touchable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { height: 50, padding: BORD, borderRadius: 25, flexDirection: 'row', backgroundColor: 'rgba(12,13,16,0.065)' },
  pastille: { position: 'absolute', left: BORD, top: BORD, bottom: BORD, borderRadius: 21, backgroundColor: '#FFFFFF', boxShadow: '0px 1px 2px rgba(12, 13, 16, 0.10), 0px 4px 12px rgba(12, 13, 16, 0.12)' },
  reponse: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});
