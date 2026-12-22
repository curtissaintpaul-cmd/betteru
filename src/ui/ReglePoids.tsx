// La règle des poids (refonte du 22/12) : on la fait glisser au doigt, elle s'arrête tous les demi-kilos, avec un petit
// retour sous le doigt. Un repère vert montre ce qui a été noté la dernière fois. VoiceOver l'ajuste par kilo ; à côté, le
// nombre se tape aussi au clavier.
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { poidsEnClair, POIDS_MAX } from '../regles/charges';

const KILO = 14; // points par kilo
const CRAN = KILO / 2;
const ORANGE = '#FF6A2B';
const VERT = '#2FCB7C';
const VERT_TEXTE = '#14804A';
const BORDS = ['#EEF0F3', 'rgba(238,240,243,0)', 'rgba(238,240,243,0)', '#EEF0F3'] as const; // THEME.fond, qui se fond

type Props = { valeur: number; repere: number | null | undefined; onChange: (kilos: number) => void };

export function ReglePoids({ valeur, repere, onChange }: Props) {
  const [largeur, setLargeur] = useState(0);
  const defile = useRef<ScrollViewInstance>(null);
  const auDoigt = useRef(false); // un déplacement demandé par l'app (clavier, tour choisi) ne change pas la valeur
  const vu = useRef(valeur);

  useEffect(() => {
    if (auDoigt.current || largeur === 0) return;
    vu.current = valeur;
    defile.current?.scrollTo({ x: valeur * KILO, animated: false });
  }, [valeur, largeur]);

  const lire = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!auDoigt.current) return;
    const kilos = Math.min(POIDS_MAX, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / CRAN) / 2));
    if (kilos === vu.current) return;
    vu.current = kilos;
    Haptics.selectionAsync();
    onChange(kilos);
  };

  return (
    <View
      style={styles.cadre}
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Poids"
      accessibilityValue={{ text: poidsEnClair(valeur || null) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.min(POIDS_MAX, Math.max(0, valeur + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
    >
      {largeur > 0 && (
        <ScrollView
          ref={defile}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={CRAN}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScrollBeginDrag={() => { auDoigt.current = true; }}
          onScrollEndDrag={(e) => { if (!e.nativeEvent.velocity?.x) auDoigt.current = false; }}
          onMomentumScrollEnd={(e) => { lire(e); auDoigt.current = false; }}
          onScroll={lire}
          contentOffset={{ x: valeur * KILO, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: largeur / 2 }}
        >
          <Graduations />
          {repere ? (
            <View style={[styles.repere, { left: largeur / 2 + repere * KILO }]} pointerEvents="none">
              <View style={styles.traitRepere} />
              <Text style={[styleTexte(12, true), styles.motRepere]}>la dernière fois</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
      {/* Sur iPhone, un dégradé garde le doigt pour lui même avec pointerEvents="none" : c'est la vue autour qui le laisse passer */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LinearGradient colors={BORDS} locations={[0, 0.16, 0.84, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <View style={styles.curseur} />
      </View>
    </View>
  );
}

// De 0 à 300 kg, un trait par kilo, un grand tous les cinq. Dessinée une seule fois.
const Graduations = memo(function Graduations() {
  return (
    <View style={styles.rail}>
      {Array.from({ length: POIDS_MAX + 1 }, (_, i) => (
        <View key={i} style={[styles.trait, { left: i * KILO - 1 }, i % 5 === 0 && styles.grand]} />
      ))}
      {Array.from({ length: POIDS_MAX / 5 + 1 }, (_, i) => (
        <Text key={i} style={[styleTexte(13, true), styles.nombre, { left: i * 5 * KILO - 20 }]}>{i * 5}</Text>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  cadre: { height: 104, marginHorizontal: -24 },
  rail: { width: POIDS_MAX * KILO, height: 104 },
  trait: { position: 'absolute', top: 6, width: 2, height: 26, borderRadius: 1, backgroundColor: 'rgba(12,13,16,0.22)' },
  grand: { height: 44, backgroundColor: THEME.texte },
  nombre: { position: 'absolute', top: 56, width: 40, textAlign: 'center', color: THEME.texteDoux, fontVariant: ['tabular-nums'] },
  repere: { position: 'absolute', top: 6, width: 0, alignItems: 'center' },
  traitRepere: { width: 4, height: 44, borderRadius: 2, backgroundColor: VERT },
  motRepere: { width: 120, marginTop: 28, textAlign: 'center', color: VERT_TEXTE },
  curseur: { position: 'absolute', left: '50%', top: 0, width: 4, height: 58, marginLeft: -2, borderRadius: 2, backgroundColor: ORANGE },
});
