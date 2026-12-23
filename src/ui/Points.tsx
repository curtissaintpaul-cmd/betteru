// La semaine de quelqu'un : un point par jour, plein quand une séance est faite, cerclé aujourd'hui. Jamais « pas fait ».
import { StyleSheet, View } from 'react-native';

import { encre, THEME, VERT } from '../apparence/themes';
import type { JourDePoints } from '../regles/equipe';

export function Points({ jours, taille = 12 }: { jours: readonly JourDePoints[]; taille?: number }) {
  const n = jours.filter((j) => j.faite).length;
  const rond = { width: taille, height: taille, borderRadius: taille / 2 };
  return (
    <View style={styles.points} accessible accessibilityLabel={n === 0 ? 'Cette semaine : rien pour l’instant' : `Cette semaine : ${n} jour${n > 1 ? 's' : ''} avec une séance`}>
      {jours.map((j) => (
        <View key={j.date} style={[styles.point, rond, j.faite ? { backgroundColor: VERT } : j.aujourdhui && styles.jour]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  points: { flexDirection: 'row', gap: 5, marginTop: 6 },
  point: { backgroundColor: encre(0.1) },
  jour: { backgroundColor: 'transparent', borderWidth: 2, borderColor: THEME.texte },
});
