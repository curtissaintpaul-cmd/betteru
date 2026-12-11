// Choisir sa variante, plus facile ou plus dure, pour le même temps (#91, Curtis 11/12).
// S'ouvre sous l'exercice. La plus dure engage : un pacte à signer en gardant le doigt appuyé,
// comme à l'onboarding (« j'accepte et j'assume »), puis on n'en revient plus. Une vraie douleur
// passe avant le pacte : c'est écrit dans le pacte lui-même, et « J'ai mal » reste sous l'exercice.
// Le pacte reste privé : rien n'en part dans le casier, seule la variante faite y est notée.
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { avecVariante, type ExercicePrevu, type NiveauVariante, type Variante } from '../regles/programme';
import { Icone } from './Icone';
import { Touchable } from './Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';
const SIGNER_MS = 1200;

type Props = {
  exercice: ExercicePrevu; // tel que prévu
  facile: Variante | undefined; // déjà filtrées : permises au profil
  dure: Variante | undefined;
  choix: NiveauVariante | undefined;
  onChoisir: (niveau: NiveauVariante | undefined) => void;
  retrait: number; // aligné sur le nom de l'exercice
};

export function Variantes({ exercice, facile, dure, choix, onChoisir, retrait }: Props) {
  const [pacte, setPacte] = useState(false);
  const options: { niveau: NiveauVariante | undefined; titre: string; v: Pick<Variante, 'nom' | 'volume'> }[] = [
    ...(facile ? [{ niveau: 'facile' as const, titre: 'Plus facile', v: avecVariante(exercice, 'facile') }] : []),
    { niveau: undefined, titre: 'Prévue', v: exercice },
    ...(dure ? [{ niveau: 'dure' as const, titre: 'Plus dure', v: avecVariante(exercice, 'dure') }] : []),
  ];

  return (
    <View style={[styles.zone, { paddingLeft: retrait }]}>
      {options.map((o) => {
        const choisie = pacte ? o.niveau === 'dure' : o.niveau === choix; // le pacte en attente prend la main
        return (
          <Touchable
            key={o.titre}
            libelle={`${o.titre} : ${o.v.nom}`}
            onPress={() => {
              Haptics.selectionAsync();
              if (o.niveau === 'dure') setPacte(true);
              else {
                setPacte(false);
                onChoisir(o.niveau);
              }
            }}
            style={[styles.option, { borderColor: choisie ? THEME.accent : BORDURE }]}
          >
            <Text style={[styleTexte(12, true), styles.capitale, { color: THEME.texteDoux }]}>{o.titre}</Text>
            <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{o.v.nom}</Text>
            {o.v.volume ? <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>{o.v.volume}</Text> : null}
          </Touchable>
        );
      })}
      {pacte && dure && <Pacte variante={avecVariante(exercice, 'dure')} onSigner={() => onChoisir('dure')} />}
    </View>
  );
}

function Pacte({ variante, onSigner }: { variante: Variante; onSigner: () => void }) {
  const avance = useSharedValue(0);
  const remplissage = useAnimatedStyle(() => ({ width: `${avance.value * 100}%` }));
  return (
    <View style={[styles.pacte, { borderColor: THEME.accent }]}>
      <Text style={[styleTexte(15), { color: THEME.texte }]}>
        Je prends la variante dure : <Text style={styleTexte(15, true)}>{variante.nom}</Text>
        {variante.volume ? `, ${variante.volume}` : ''}. J’accepte et j’assume : je vais au bout, fatigué ou pas, sans revenir en arrière.
      </Text>
      <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 8 }]}>
        Une seule exception : une vraie douleur. Là, j’arrête et je demande un avis médical.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Signer le pacte : garder le doigt appuyé"
        delayLongPress={SIGNER_MS}
        onPressIn={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          avance.value = withTiming(1, { duration: SIGNER_MS });
        }}
        onPressOut={() => {
          cancelAnimation(avance);
          avance.value = withTiming(0, { duration: 180 });
        }}
        onLongPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onSigner();
        }}
        style={[styles.signer, { backgroundColor: THEME.accent }]}
      >
        <Animated.View style={[styles.jauge, remplissage]} />
        <Icone nom="flame" couleur={THEME.surAccent} taille={18} />
        <Text style={[styleTexte(16, true), { color: THEME.surAccent }]}>Garde le doigt pour signer</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { gap: 8, paddingBottom: 12 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  option: { borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  pacte: { borderWidth: 1.5, borderRadius: 18, padding: 14 },
  signer: { marginTop: 14, height: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, overflow: 'hidden' },
  jauge: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(156,255,196,0.45)' },
});
