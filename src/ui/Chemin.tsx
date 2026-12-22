// Où on en est, en un trait par semaine (ou par séance) : ce qui est fait est plein, celui en cours se remplit.
import { StyleSheet, View } from 'react-native';

import { THEME } from '../apparence/themes';

type Props = { total: number; faits: number; part?: number; libelle: string };

export function Chemin({ total, faits, part = 0, libelle }: Props) {
  return (
    <View style={[styles.rang, { gap: total > 20 ? 2 : 4 }]} accessible accessibilityLabel={libelle}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={styles.trait}>
          <View style={[styles.plein, { width: `${i < faits ? 100 : i === faits ? Math.round(part * 100) : 0}%` }]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rang: { flexDirection: 'row', marginTop: 12 },
  trait: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(12,13,16,0.12)' },
  plein: { height: 8, backgroundColor: THEME.accent },
});
