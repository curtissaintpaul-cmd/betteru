// Barre d'onglets flottante en verre : quatre onglets, et la bibliothèque d'exercices dans un bouton rond à côté
// (refonte du 22/12, comme la recherche dans les apps d'Apple). Une pastille claire glisse vers l'onglet ouvert.
//
// Pourquoi pas la barre native d'iOS : Snack (qui fait tourner l'app Mac éteint) ne la connaît pas
// (« Unable to resolve module expo-router/native-tabs », vu le 27/11). Celle-ci passe partout et
// utilise la même matière : le vrai verre liquide d'Apple sur iOS 26.
import * as Haptics from 'expo-haptics';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

import { aLEchelle, styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { Bulle } from './Bulle';
import { useMouvementReduit } from './Defilement';
import { Icone } from './Icone';
import type { NomIcone } from './icones-tabler';
import { Touchable } from './Touchable';
import { useDansLeTuto } from './tuto/repere';
import { Verre } from './Verre';

export type Onglet = { nom: string; libelle: string; icone: NomIcone };
export const ONGLETS: readonly Onglet[] = [
  { nom: 'aujourdhui', libelle: 'Aujourd’hui', icone: 'sun' },
  { nom: 'semaine', libelle: 'Semaine', icone: 'calendar-week' },
  { nom: 'exercices', libelle: 'Exercices', icone: 'barbell' },
  { nom: 'progres', libelle: 'Progrès', icone: 'chart-line' },
  { nom: 'equipe', libelle: 'Équipe', icone: 'users' },
];

const HAUTEUR = 62;
const BORD = 4; // entre le verre et la pastille
const A_PART = 'exercices'; // l'onglet affiché en bouton rond

const basDeLaBarre = (marges: EdgeInsets) => Math.max(12, marges.bottom - 8);
// Le haut de la barre, depuis le bas de l'écran : ce qui flotte se pose au-dessus.
export const hautDeLaBarre = (marges: EdgeInsets) => basDeLaBarre(marges) + HAUTEUR;

// Retoucher l'onglet ouvert remonte en haut de la page, comme partout sur iPhone : la page dit ici comment.
const remontees = new Map<string, () => void>();
export function useRemontee(onglet: string, remonter: () => void) {
  const tuto = useDansLeTuto(); // sa page d'exemple ne prend pas la place de la vraie
  useEffect(() => {
    if (tuto) return;
    remontees.set(onglet, remonter);
    return () => void remontees.delete(onglet);
  });
}

// Pendant qu'on porte une séance d'un jour à l'autre, la barre s'efface : elle cacherait les derniers jours.
let cachee = false;
const abonnes = new Set<() => void>();
export function cacherLaBarre(oui: boolean) {
  cachee = oui;
  abonnes.forEach((prevenir) => prevenir());
}
const sAbonner = (prevenir: () => void) => {
  abonnes.add(prevenir);
  return () => void abonnes.delete(prevenir);
};

// Le strict nécessaire des propriétés qu'Expo Router donne à une barre d'onglets.
// navigateToTab (versions récentes) ou navigation.navigate (versions plus anciennes, dont Snack).
type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab?: (cle: string) => void;
  navigation?: { navigate: (nom: string) => void };
};

export function BarreOnglets({ state, navigateToTab, navigation }: Props) {
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const [largeur, setLargeur] = useState(0);
  const effacee = useSyncExternalStore(sAbonner, () => cachee, () => false);
  const ouvert = state.routes[state.index]?.name;
  const visibles = ONGLETS.flatMap((o) => {
    const route = state.routes.find((r) => r.name === o.nom);
    return route ? [{ ...o, cle: route.key }] : [];
  });
  const dansLaBarre = visibles.filter((o) => o.nom !== A_PART);
  const aPart = visibles.find((o) => o.nom === A_PART);
  const rang = dansLaBarre.findIndex((o) => o.nom === ouvert);
  const pas = Math.max(0, (largeur - 2 * BORD) / dansLaBarre.length);

  const ouvrir = (o: { cle: string; nom: string }) => {
    if (o.nom === ouvert) return remontees.get(o.nom)?.();
    Haptics.selectionAsync();
    if (navigateToTab) navigateToTab(o.cle);
    else navigation?.navigate(o.nom);
  };

  return (
    <Animated.View
      pointerEvents={effacee ? 'none' : 'box-none'}
      style={[
        styles.conteneur,
        { bottom: basDeLaBarre(marges), transform: [{ translateY: effacee ? HAUTEUR + 40 : 0 }], transitionProperty: 'transform', transitionDuration: reduit ? 0 : 350, transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1) },
      ]}
    >
      <View style={styles.pousse} onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
        <Verre rayon={HAUTEUR / 2} intensite={80} style={styles.barre}>
          <Bulle x={Math.max(0, rang) * pas} largeur={pas} bord={BORD} rayon={HAUTEUR / 2 - BORD} visible={rang >= 0 && largeur > 0} reduit={reduit} />
          {dansLaBarre.map((o) => (
            <Touchable key={o.cle} libelle={o.libelle} choisi={o.nom === ouvert} onPress={() => ouvrir(o)} style={styles.onglet}>
              <Icone nom={o.icone} couleur={THEME.texte} taille={22} epaisseur={2} />
              <Text style={[styleTexte(11, true), { color: THEME.texte, lineHeight: aLEchelle(14) }]} numberOfLines={1}>{o.libelle}</Text>
            </Touchable>
          ))}
        </Verre>
      </View>
      {aPart && (
        <Touchable libelle={aPart.libelle} choisi={aPart.nom === ouvert} onPress={() => ouvrir(aPart)}>
          <Verre rayon={HAUTEUR / 2} intensite={80} style={styles.rond}>
            {aPart.nom === ouvert && <View style={styles.rondOuvert} />}
            <Icone nom={aPart.icone} couleur={aPart.nom === ouvert ? THEME.surAccent : THEME.texte} taille={24} epaisseur={2} />
          </Verre>
        </Touchable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  conteneur: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', gap: 9 },
  pousse: { flex: 1 },
  barre: { height: HAUTEUR, padding: BORD, flexDirection: 'row' },
  onglet: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  rond: { width: HAUTEUR, height: HAUTEUR, alignItems: 'center', justifyContent: 'center' },
  rondOuvert: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: HAUTEUR / 2, backgroundColor: THEME.accent },
});
