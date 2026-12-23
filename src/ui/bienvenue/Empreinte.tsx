// Signature du pacte : garder le doigt 1,2 s sur l'empreinte. L'anneau se remplit en vert ; lâcher
// avant la fin le vide. Un geste de signature : rien n'est lu ni enregistré de l'empreinte.
// L'écran suivant attend que le doigt se lève (onLeve) : s'il change sous le doigt, React Native croit le doigt toujours
// posé, et le premier appui après chaque saisie est perdu (vu le 23/12).
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { styleTexte } from '../../apparence/polices';

const TOUR = 295.3; // 2π × 47
const DUREE = 1200;
const VERT = '#12B865';
const DOIGT = ['M18.9 7a8 8 0 0 1 1.1 5v1a6 6 0 0 0 .8 3', 'M8 11a4 4 0 0 1 8 0v1a10 10 0 0 0 2 6', 'M12 11v2a14 14 0 0 0 2.5 8', 'M8 15a18 18 0 0 0 1.8 6', 'M4.9 19a22 22 0 0 1 -.9 -7v-1a8 8 0 0 1 12 -6.95'];

export function Empreinte({ signe, desactive, onSigne, onLeve }: { signe: boolean; desactive: boolean; onSigne: () => void; onLeve: () => void }) {
  const [progres] = useState(() => new Animated.Value(signe ? 1 : 0));
  const [tient, setTient] = useState(false);
  const vientDeSigner = useRef(false);
  // L'anneau suit la valeur animée (un cercle animé directement fait une erreur sur le web).
  const [rempli, setRempli] = useState(signe ? 1 : 0);
  useEffect(() => {
    const id = progres.addListener(({ value }) => setRempli(value));
    return () => progres.removeListener(id);
  }, [progres]);

  const tenir = () => {
    if (signe || desactive) return;
    setTient(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.timing(progres, { toValue: 1, duration: DUREE, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
      if (!finished) return;
      setTient(false);
      vientDeSigner.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSigne();
    });
  };
  const lacher = () => {
    if (signe) return;
    setTient(false);
    progres.stopAnimation();
    Animated.timing(progres, { toValue: 0, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  };

  return (
    <View style={styles.signer}>
      <Pressable
        onPressIn={tenir}
        onPressOut={lacher}
        onTouchEnd={() => {
          if (!vientDeSigner.current) return;
          vientDeSigner.current = false;
          onLeve();
        }}
        delayLongPress={5000}
        accessibilityRole="button"
        accessibilityLabel={signe ? 'Pacte signé' : 'Garde le doigt appuyé pour signer ton pacte'}
        accessibilityState={{ disabled: signe || desactive }}
        style={[styles.empreinte, { transform: [{ scale: tient ? 0.94 : 1 }] }]}
      >
        <Svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={signe ? VERT : '#0C0D10'} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          {DOIGT.map((d) => <Path key={d} d={d} />)}
        </Svg>
        <Svg style={styles.anneau} viewBox="0 0 100 100" pointerEvents="none">
          <Circle cx={50} cy={50} r={47} stroke="rgba(12,13,16,0.08)" strokeWidth={4} fill="none" />
          <Circle
            cx={50}
            cy={50}
            r={47}
            stroke={VERT}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={TOUR}
            strokeDashoffset={TOUR * (1 - rempli)}
          />
        </Svg>
      </Pressable>
      <Text style={[styleTexte(14, true), styles.aide]}>{signe ? 'Pacte signé' : tient ? 'Encore un peu…' : 'Garde ton doigt appuyé pour signer'}</Text>
      {!signe && <Text style={[styleTexte(12), styles.note]}>Un geste de signature : ton empreinte n’est ni lue ni enregistrée.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  signer: { alignItems: 'center', gap: 8, paddingTop: 6, paddingHorizontal: 20 },
  empreinte: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0px 0px 0px 0.5px rgba(12,13,16,0.05), 0px 1px 2px rgba(20,30,60,0.05), 0px 12px 28px -16px rgba(20,30,60,0.28)',
  },
  anneau: { position: 'absolute', top: -6, left: -6, width: 100, height: 100, transform: [{ rotate: '-90deg' }] },
  aide: { color: '#0C0D10', minHeight: 20, textAlign: 'center' },
  note: { color: 'rgba(12,13,16,0.56)', textAlign: 'center' },
});
