// La page d'un mouvement (choix de Curtis, 04/12 ; refonte du 22/12) : le poids en géant, et la courbe qu'on parcourt du
// doigt, séance par séance. Les deux records restent en bas : les toucher y emmène. Privé : seules ses propres séances.
// Courbe : le tour le plus lourd de chaque séance. Point plein : toutes les répétitions ; creux : pas toutes.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { aLEchelle, styleTexte, styleTitre } from '../../apparence/polices';
import { encre, MENTHE, THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { jourEnClair } from '../../regles/programme';
import { detailMouvement, evolution, jourCourt, kgEnClair, mouvements, type Mouvement, type PointCharge } from '../../regles/progres';
import { useMouvementReduit } from '../../ui/Defilement';
import { Fermer } from '../../ui/Fermer';
import { Touchable } from '../../ui/Touchable';
import { surAppareil } from '../../ui/appareil';

type PointPese = PointCharge & { plusLourd: number };

export default function EcranMouvement() {
  const { cle } = useLocalSearchParams<{ cle: string }>();
  const marges = useSafeAreaInsets();
  const { validations } = useEtat();
  const m = mouvements(validations).find((x) => x.cle === cle);
  const points = (m?.points ?? []).filter((p): p is PointPese => p.plusLourd !== null);

  return (
    <View style={[styles.page, { paddingBottom: Math.max(marges.bottom, 16) + 8 }]}>
      <View style={styles.fermer}><Fermer onPress={() => (router.canGoBack() ? router.back() : router.replace('/progres'))} /></View>
      <Text accessibilityRole="header" style={[styleTitre(26), styles.nom]}>{m?.nom ?? surAppareil('Ce mouvement n’a pas de charge notée sur cet iPhone.')}</Text>
      {m && points.length === 0 && <Text style={[styleTexte(16), { color: THEME.texteDoux, marginTop: 10, paddingHorizontal: 20 }]}>{detailMouvement(m)}</Text>}
      {m && points.length > 0 && <Parcours mouvement={m} points={points} />}
    </View>
  );
}

function Parcours({ mouvement: m, points }: { mouvement: Mouvement; points: readonly PointPese[] }) {
  const reduit = useMouvementReduit();
  const [i, setI] = useState(points.length - 1);
  const [cadre, setCadre] = useState({ l: 0, h: 0 });
  const point = points[i];

  const aller = (vers: number) => {
    const ou = Math.max(0, Math.min(points.length - 1, vers));
    if (ou === i) return;
    Haptics.selectionAsync();
    setI(ou);
  };
  // La courbe traverse la page ; les dates tiennent dessous, le point le plus haut garde la place de son rond.
  const { l, h } = cadre;
  const bas = h - 46;
  const poids = points.map((p) => p.plusLourd);
  const [min, max] = [Math.min(...poids), Math.max(...poids)];
  const xy = points.map((p, k) => ({
    x: points.length === 1 ? l / 2 : 52 + (k * (l - 116)) / (points.length - 1),
    y: max === min ? h * 0.42 : 26 + ((max - p.plusLourd) * (bas - 26 - 40)) / (max - min),
  }));
  const trait = xy.map((p, k) => {
    if (k === 0) return `M0 ${p.y + 8} Q${p.x / 2} ${p.y + 6} ${p.x} ${p.y}`;
    const milieu = (xy[k - 1].x + p.x) / 2;
    return `C${milieu} ${xy[k - 1].y} ${milieu} ${p.y} ${p.x} ${p.y}`;
  }).join(' ');
  const suivre = (x: number) => aller(xy.reduce((mieux, p, k) => (Math.abs(p.x - x) < Math.abs(xy[mieux].x - x) ? k : mieux), 0));

  const records = [
    { nom: 'Le plus lourd', record: m.plusLourd },
    { nom: 'Toutes les répétitions', record: m.serieComplete },
  ];
  return (
    <>
      <View style={styles.dit} accessible accessibilityLiveRegion="polite">
        <Text style={[styleTitre(132), styles.geant]} numberOfLines={1} adjustsFontSizeToFit>
          {String(point.plusLourd).replace('.', ',')}
          <Text style={{ fontSize: aLEchelle(26), letterSpacing: -0.4 }}> kg</Text>
        </Text>
        <Text style={[styleTexte(16, true), styles.phrase]}>
          Le {jourEnClair(point.jour, null).split(' ').slice(1).join(' ')}, {evolution(points, i)}.
        </Text>
      </View>

      <View
        style={styles.courbe}
        onLayout={(e) => setCadre({ l: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => suivre(e.nativeEvent.pageX)}
        onResponderMove={(e) => suivre(e.nativeEvent.pageX)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Tes séances"
        accessibilityValue={{ text: `${jourCourt(point.jour)}, ${kgEnClair(point.plusLourd)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => aller(i + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      >
        {l > 0 && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width={l} height={h}>
              <Defs>
                <LinearGradient id="pente" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={MENTHE} />
                  <Stop offset="1" stopColor={MENTHE} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Path d={`${trait} L${l} ${xy[xy.length - 1].y - 6} V${h} H0 Z`} fill="url(#pente)" />
              <Path d={trait} fill="none" stroke={THEME.texte} strokeWidth={5} strokeLinecap="round" />
              {xy.map((p, k) => <Circle key={points[k].jour + k} cx={p.x} cy={p.y} r={6} fill={points[k].toutFait ? THEME.texte : THEME.carte} stroke={THEME.texte} strokeWidth={3} />)}
            </Svg>
            <Animated.View style={[styles.repere, { transform: [{ translateX: xy[i].x }], transitionProperty: 'transform', transitionDuration: reduit ? 0 : 320, transitionTimingFunction: cubicBezier(0.22, 0.8, 0.24, 1) }]}>
              <View style={styles.filet} />
              <Animated.View style={[styles.rond, { transform: [{ translateY: xy[i].y - 17 }], transitionProperty: 'transform', transitionDuration: reduit ? 0 : 320, transitionTimingFunction: cubicBezier(0.22, 0.8, 0.24, 1) }]} />
            </Animated.View>
            {xy.map((p, k) => (points.length <= 4 || k === 0 || k === points.length - 1) && (
              <Text key={points[k].jour + k} style={[styleTexte(14, true), styles.date, { left: p.x - 40 }]}>{jourCourt(points[k].jour)}</Text>
            ))}
          </View>
        )}
      </View>
      <Text style={[styleTexte(15), styles.aide]}>{points.length > 1 ? 'Glisse ton doigt sur la courbe' : 'La courbe se dessine dès la 2ᵉ séance.'}</Text>

      <View style={styles.records}>
        {records.map(({ nom, record }) => {
          const ou = record ? points.findIndex((p) => p.jour === record.jour) : -1;
          return (
            <Touchable key={nom} libelle={record ? `${nom} : ${kgEnClair(record.kg)}, le ${jourCourt(record.jour)}` : `${nom} : pas encore`} desactive={ou < 0} onPress={() => aller(ou)} style={styles.record}>
              <Text style={[styleTitre(24), { color: record ? THEME.texte : THEME.texteDoux }]}>{record ? kgEnClair(record.kg) : 'Pas encore'}</Text>
              <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]} numberOfLines={2}>{nom}{record ? `, le ${jourCourt(record.jour)}` : ''}</Text>
            </Touchable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  fermer: { position: 'absolute', top: 16, right: 16, zIndex: 1 },
  nom: { color: THEME.texte, marginTop: 72, paddingHorizontal: 20 },
  dit: { paddingHorizontal: 20, marginTop: 10 },
  geant: { color: THEME.texte, lineHeight: aLEchelle(136), marginLeft: -5 },
  phrase: { color: THEME.texteDoux, minHeight: 46 }, // toujours la place de deux lignes : la courbe ne saute pas
  courbe: { flex: 1, minHeight: 200, marginTop: 14 },
  repere: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 0 },
  filet: { position: 'absolute', top: 0, bottom: 0, left: -1, width: 2, backgroundColor: encre(0.16) },
  rond: { position: 'absolute', left: -17, width: 34, height: 34, borderRadius: 17, borderWidth: 5, borderColor: THEME.texte, backgroundColor: THEME.carte },
  date: { position: 'absolute', bottom: 12, width: 80, textAlign: 'center', color: THEME.texte, opacity: 0.6 },
  aide: { color: THEME.texteDoux, textAlign: 'center', marginTop: 10 },
  records: { flexDirection: 'row', gap: 8, marginTop: 16, paddingHorizontal: 16 },
  record: { flex: 1, backgroundColor: THEME.carte, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 13 },
});
