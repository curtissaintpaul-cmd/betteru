// Une ligne de repos dans la séance (#88) : « Repos 60 s », écrite entre les séries et entre les
// exercices. Pendant la séance, la toucher lance le décompte (une seule à la fois, gérée par
// l'écran) ; la retoucher l'arrête. Vibration à la fin. Le temps se recalcule depuis l'heure de fin :
// un iPhone mis en veille en plein repos retombe juste.
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { enMinutes, secondesDeRepos } from '../regles/repos';
import { Icone } from './Icone';
import { Touchable } from './Touchable';

// Décompte mis de côté (Curtis, 22/12 : il ne lance jamais le repos). La ligne reste écrite ;
// remettre à true pour que « · lancer » revienne.
const DECOMPTE = false;

type Props = {
  texte: string; // tel qu'écrit par le coach : « 60 s »
  quand: string; // « entre les séries », « avant l'exercice suivant »
  fin: number | null; // heure de fin du décompte en cours (ms), null s'il ne tourne pas ici
  actif: boolean; // pendant la séance : touchable
  onLancer: (fin: number | null) => void; // null : arrêter
  retrait: number; // aligné sur le nom de l'exercice
};

export function Repos({ texte, quand, fin, actif, onLancer, retrait }: Props) {
  const secondes = secondesDeRepos(texte);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    if (fin === null) return;
    const tic = setInterval(() => {
      const t = Date.now();
      setMaintenant(t);
      if (t >= fin) {
        clearInterval(tic);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onLancer(null);
      }
    }, 250);
    return () => clearInterval(tic);
  }, [fin, onLancer]);

  // Plafonné à la durée prévue : au premier rendu, « maintenant » date encore d'avant le lancement.
  const restant = fin === null ? null : Math.min(secondes ?? 0, Math.max(0, (fin - maintenant) / 1000));
  const touchable = DECOMPTE && actif && secondes !== null;
  const contenu = (
    <View style={styles.ligne}>
      <Icone nom="clock" couleur={restant !== null ? THEME.texte : THEME.texteDoux} taille={16} />
      {restant !== null ? (
        <Text style={[styleTexte(14, true), { color: THEME.texte, flex: 1 }]}>
          Repos · {enMinutes(restant)} <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>touche pour arrêter</Text>
        </Text>
      ) : (
        <Text style={[styleTexte(13), { color: THEME.texteDoux, flex: 1 }]}>
          Repos {texte} {quand}
          {touchable ? <Text style={styleTexte(13, true)}> · lancer</Text> : null}
        </Text>
      )}
    </View>
  );
  const barre =
    restant !== null && secondes ? (
      <View style={[styles.fond, { backgroundColor: 'rgba(12,13,16,0.10)' }]}>
        <View style={[styles.rempli, { backgroundColor: THEME.accent, width: `${Math.min(100, (1 - restant / secondes) * 100)}%` }]} />
      </View>
    ) : null;

  if (!touchable) return <View style={[styles.zone, { paddingLeft: retrait }]}>{contenu}</View>;
  return (
    <Touchable
      libelle={restant !== null ? 'Arrêter le repos' : `Lancer le repos de ${texte}`}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onLancer(restant !== null ? null : Date.now() + secondes * 1000);
      }}
      style={[styles.zone, { paddingLeft: retrait }]}
    >
      {contenu}
      {barre}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  zone: { minHeight: 40, justifyContent: 'center', paddingBottom: 4 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fond: { height: 3, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  rempli: { height: 3, borderRadius: 2 },
});
