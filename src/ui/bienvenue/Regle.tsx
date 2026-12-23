// Règle graduée du parcours d'accueil : on la fait glisser au doigt, elle s'arrête sur chaque cran
// (12 px), un petit retour haptique à chaque valeur. Graduations centrées, repère épais au milieu.
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { formater, unite, valeurAuCran, type Mesure } from '../../regles/onboarding';

const CRAN = 12;
const FOND = '#EEF0F3';
const ENCRE = '#0C0D10';
const DOUX = 'rgba(12,13,16,0.56)';

export function Regle({ d, depart, onChange }: { d: Mesure; depart: number; onChange: (v: number) => void }) {
  const [v, setV] = useState(depart);
  const [largeur, setLargeur] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const avant = useRef(depart);
  const n = Math.round((d.max - d.min) / d.pas);
  const crans = Array.from({ length: n + 1 }, (_, i) => i);

  const lire = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nv = valeurAuCran(d, Math.round(e.nativeEvent.contentOffset.x / CRAN));
    if (nv === avant.current) return;
    avant.current = nv;
    Haptics.selectionAsync();
    setV(nv);
    onChange(nv);
  };

  return (
    <View>
      <Text style={styles.valeur} accessibilityElementsHidden>
        {formater(d, v)}
        <Text style={[styleTexte(17, true), { color: DOUX }]}>{`  ${unite(d)}`}</Text>
      </Text>
      <View
        style={styles.cadre}
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={d.q}
        accessibilityValue={{ text: `${formater(d, v)} ${unite(d)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const pas = e.nativeEvent.actionName === 'increment' ? 1 : -1;
          const cran = Math.round((v - d.min) / d.pas) + pas;
          ref.current?.scrollTo({ x: Math.max(0, Math.min(n, cran)) * CRAN, animated: true });
        }}
      >
        {largeur > 0 && (
          <ScrollView
            ref={ref}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={CRAN}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={lire}
            contentOffset={{ x: ((depart - d.min) / d.pas) * CRAN, y: 0 }}
            onLayout={() => ref.current?.scrollTo({ x: ((depart - d.min) / d.pas) * CRAN, animated: false })}
            contentContainerStyle={{ paddingHorizontal: largeur / 2 - CRAN / 2 }}
          >
            {crans.map((i) => {
              const grand = i % d.g === 0, moyen = d.m > 0 && i % d.m === 0;
              const hauteur = grand ? 36 : moyen ? 24 : 14;
              return (
                <View key={i} style={styles.cran}>
                  <View style={[styles.trait, { height: hauteur, top: 42 - hauteur / 2, backgroundColor: grand ? 'rgba(12,13,16,0.6)' : moyen ? 'rgba(12,13,16,0.36)' : 'rgba(12,13,16,0.22)' }]} />
                  {grand && <Text style={styles.chiffre}>{formater(d, valeurAuCran(d, i))}</Text>}
                </View>
              );
            })}
          </ScrollView>
        )}
        {/* Les bords se fondent dans le fond */}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="bords" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={FOND} stopOpacity="1" />
              <Stop offset="0.22" stopColor={FOND} stopOpacity="0" />
              <Stop offset="0.78" stopColor={FOND} stopOpacity="0" />
              <Stop offset="1" stopColor={FOND} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#bords)" />
        </Svg>
        <View pointerEvents="none" style={styles.repere} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  valeur: { ...styleTitre(56), lineHeight: 60, letterSpacing: -1.1, color: ENCRE, textAlign: 'center', fontVariant: ['tabular-nums'] },
  cadre: { height: 88, marginTop: 6, marginHorizontal: -20 },
  cran: { width: CRAN, height: 88 },
  trait: { position: 'absolute', left: 5, width: 2, borderRadius: 1 },
  chiffre: { ...styleTexte(11, true), lineHeight: 14, color: DOUX, position: 'absolute', top: 66, left: -14, width: 40, textAlign: 'center', fontVariant: ['tabular-nums'] },
  repere: { position: 'absolute', left: '50%', top: 18, width: 4, height: 48, marginLeft: -2, borderRadius: 2, backgroundColor: ENCRE, boxShadow: `0px 0px 0px 3px ${FOND}` },
});
