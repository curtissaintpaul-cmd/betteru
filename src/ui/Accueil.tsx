// Les morceaux d'Aujourd'hui, d'après la maquette validée par Curtis le 22/12 (betteru-maquettes/refonte-22-12).
// - L'accueil tient en un écran : la scène du jour (on glisse vers les suivants) et un panneau de verre avec la séance,
//   un seul grand bouton, la bille de la forme et l'autre.
// - En descendant, il reste derrière, rétrécit, s'assombrit et se floute ; la suite monte par-dessus comme une
//   feuille. Défilement aimanté : l'accueil ou la suite, jamais entre les deux.
// Ils ne lisent aucune donnée : la page (app/(onglets)/aujourdhui.tsx) les remplit.
import { BlurView } from 'expo-blur';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, Text, View, type ImageSourcePropType, type RefreshControlProps, type ScrollViewInstance } from 'react-native';
import ReAnimated, { cubicBezier } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { MENTHE, THEME } from '../apparence/themes';
import type { JourDuo } from '../regles/duo';
import { hautDeLaBarre } from './BarreOnglets';
import { Bille } from './Bille';
import { useMouvementReduit } from './Defilement';
import { Icone } from './Icone';
import { SceneRelief, type Scene } from './SceneRelief';
import { Touchable } from './Touchable';
import { Verre } from './Verre';

const BAS = 100; // la barre d'onglets flotte en bas : rien d'important dessous (en plus de la marge de l'iPhone)

// ───────────── L'écran : accueil derrière, suite par-dessus ─────────────

type PropsFeuille = {
  defilement: Animated.Value;
  rafraichir?: ReactElement<RefreshControlProps>;
  accueil: ReactNode;
  children: ReactNode;
};

// Pour descendre à la suite depuis l'accueil (la flèche, la barre).
const AllerALaSuite = createContext<() => void>(() => {});

export function EcranFeuille({ defilement, rafraichir, accueil, children }: PropsFeuille) {
  const marges = useSafeAreaInsets();
  const [hauteur, setHauteur] = useState(0);
  const [hauteurFeuille, setHauteurFeuille] = useState(0);
  const defile = useRef<ScrollViewInstance>(null);
  const reduit = useMouvementReduit();
  const devant = useIsFocused();
  const [heureSombre, setHeureSombre] = useState(false); // la feuille claire est arrivée sous l'heure et la batterie
  // La feuille garde la hauteur de son contenu, comme une feuille iOS : courte, elle s'arrête plus bas et laisse voir le
  // haut de l'accueil (reculé, flouté) plutôt qu'un grand vide sous « Ta journée » (retour de Curtis, 08/12).
  const course = Math.min(hauteur, hauteurFeuille || hauteur);
  const h = Math.max(1, course);
  const recul = (sortie: number[]) => defilement.interpolate({ inputRange: [0, h], outputRange: sortie, extrapolate: 'clamp' });
  // L'accueil suit le défilement à l'envers : il reste en place (en remontant de 24 pt) pendant que la suite le recouvre.
  // Tiré vers le bas (actualiser), il descend normalement.
  const fige = defilement.interpolate({ inputRange: [0, h, h + 1], outputRange: [0, h - 24, h - 23], extrapolateLeft: 'clamp' });

  return (
    <View style={[styles.page, { backgroundColor: THEME.fond }]} onLayout={(e) => setHauteur(Math.round(e.nativeEvent.layout.height))}>
      {devant && <StatusBar style={heureSombre ? 'dark' : 'light'} animated />}
      {hauteur > 0 && (
        <Animated.ScrollView
          ref={defile}
          snapToOffsets={[0, course]}
          snapToEnd={false}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          refreshControl={rafraichir}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: defilement } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => setHeureSombre(hauteur - e.nativeEvent.contentOffset.y < marges.top),
          })}
        >
          <Animated.View style={[styles.accueil, { height: hauteur, transform: [{ translateY: fige }] }]}>
            <AllerALaSuite.Provider value={() => defile.current?.scrollTo({ y: course, animated: !reduit })}>{accueil}</AllerALaSuite.Provider>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: recul([0, 1]) }]}>
              <BlurView intensity={18} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,16,26,0.3)' }]} />
            </Animated.View>
          </Animated.View>
          <View
            style={[styles.feuille, { paddingBottom: marges.bottom + BAS, backgroundColor: THEME.fond }]}
            onLayout={(e) => setHauteurFeuille(Math.round(e.nativeEvent.layout.height))}
          >
            <View style={[styles.poignee, { backgroundColor: THEME.bordure }]} />
            {children}
          </View>
        </Animated.ScrollView>
      )}
    </View>
  );
}

// ───────────── L'accueil ─────────────

export type JourScene = {
  scene: Scene;
  date: string; // « Aujourd’hui », « Demain », « Jeudi 24 »
  aujourdhui: boolean;
  titre: string;
  detail: string | null;
  action: { libelle: string; onPress: () => void; commencer?: boolean } | null;
};

type PropsAccueil = {
  sexe: 'homme' | 'femme';
  jours: readonly JourScene[];
  actif: number;
  onActif: (i: number) => void;
  imageProfil: ImageSourcePropType;
  onProfil: () => void;
  forme: { couleur: string | null; titre: string; onPress: () => void };
  autre: { image: ImageSourcePropType; prenom: string; faite: boolean } | null;
};

export function PageAccueil({ sexe, jours, actif, onActif, imageProfil, onProfil, forme, autre }: PropsAccueil) {
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  return (
    <View style={[styles.page, { backgroundColor: THEME.fond }]}>
      <SceneRelief sexe={sexe} scenes={jours.map((j) => j.scene)} actif={actif} onActif={onActif} panneau={(i) => <Panneau jour={jours[i]} forme={forme} autre={autre} />} />
      <View style={[styles.entete, { top: marges.top + 4 }]} pointerEvents="box-none">
        <View style={{ flex: 1 }} pointerEvents="none">
          <Text style={[styleTexte(17, true), { color: '#FFFFFF' }]}>{jours[actif].date}</Text>
          {jours.length > 1 && (
            <View style={styles.points} accessible accessibilityLabel={`Écran ${actif + 1} sur ${jours.length}. Glisse pour voir les jours suivants.`}>
              {jours.map((j, i) => (
                <ReAnimated.View
                  key={j.scene.cle}
                  style={[
                    styles.pointJour,
                    { width: i === actif ? 20 : 6, opacity: i === actif ? 1 : 0.45, transitionProperty: ['width', 'opacity'], transitionDuration: reduit ? 0 : 350, transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1) },
                  ]}
                />
              ))}
            </View>
          )}
        </View>
        <Touchable libelle="Ouvrir mon profil" onPress={onProfil}>
          <Image source={imageProfil} style={styles.profil} />
        </Touchable>
      </View>
    </View>
  );
}

// Le panneau de verre : la séance, un seul grand bouton, et aujourd'hui la forme et la suite de la journée.
function Panneau({ jour, forme, autre }: { jour: JourScene } & Pick<PropsAccueil, 'forme' | 'autre'>) {
  const marges = useSafeAreaInsets();
  const allerALaSuite = useContext(AllerALaSuite);
  const { action } = jour;
  return (
    <Verre theme={THEME} rayon={36} panneau style={[styles.panneau, { bottom: hautDeLaBarre(marges) + 10 }]}>
      <Text style={[styleTitre(37), styles.titreSeance]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{jour.titre}</Text>
      {jour.detail && <Text style={[styleTexte(15, true), styles.detailSeance]} numberOfLines={2}>{jour.detail}</Text>}
      {(action || jour.aujourdhui) && (
        <View style={styles.boutons}>
          {action && (
            <Touchable libelle={`${action.libelle} : ${jour.titre}`} onPress={action.onPress} style={styles.grand}>
              {action.commencer && (
                <Svg width={20} height={20} viewBox="0 0 24 24">
                  <Path d="M7 4.5v15a1 1 0 0 0 1.5 .86l12 -7.5a1 1 0 0 0 0 -1.72l-12 -7.5a1 1 0 0 0 -1.5 .86z" fill={THEME.surAccent} />
                </Svg>
              )}
              <Text style={[styleTexte(17, true), { color: THEME.surAccent }]} numberOfLines={1}>{action.libelle}</Text>
            </Touchable>
          )}
          {jour.aujourdhui && (
            <>
              <Touchable libelle={`Ta forme du jour : ${forme.titre}`} onPress={forme.onPress} style={[styles.rond, !action && styles.rondLarge]}>
                <Bille couleur={forme.couleur} taille={30} />
                {!action && <Text style={[styleTexte(16, true), { color: THEME.texte }]} numberOfLines={1}>{forme.titre}</Text>}
              </Touchable>
              <Touchable libelle={autre ? `Ta journée. ${autre.prenom} ${autre.faite ? 'a fait sa séance' : 'n’a pas encore fait de séance aujourd’hui'}` : 'Ta journée'} onPress={allerALaSuite} style={styles.rond}>
                {autre ? (
                  <View>
                    <Image source={autre.image} style={styles.rond44} />
                    {autre.faite && (
                      <View style={styles.coche}>
                        <Icone nom="check" couleur={THEME.texte} taille={14} epaisseur={3.2} />
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={{ transform: [{ rotate: '-90deg' }] }}>
                    <Icone nom="chevron-right" couleur={THEME.texte} taille={24} epaisseur={2.2} />
                  </View>
                )}
              </Touchable>
            </>
          )}
        </View>
      )}
    </Verre>
  );
}

// ───────────── La suite ─────────────

export function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <View style={styles.bloc}>
      <Text style={[styleTexte(19, true), { color: THEME.texte, marginBottom: 12 }]}>{titre}</Text>
      {children}
    </View>
  );
}

function Tuile({ libelle, onPress, large = false, children }: { libelle: string; onPress?: () => void; large?: boolean; children: ReactNode }) {
  const contenu = <View style={[styles.tuile, large && { minHeight: 0 }]}>{children}</View>;
  return (
    <View style={large ? styles.large : styles.moitie}>
      {onPress ? (
        <Touchable libelle={libelle} onPress={onPress} style={styles.etire}>
          {contenu}
        </Touchable>
      ) : (
        contenu
      )}
    </View>
  );
}

function Puce({ libelle, principale = false, petite = false, onPress }: { libelle: string; principale?: boolean; petite?: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress} style={{ maxWidth: '100%' }}>
      <View style={[styles.puce, petite && { paddingHorizontal: 12 }, { backgroundColor: principale ? THEME.accent : '#EEF1F5' }]}>
        <Text style={[styleTexte(petite ? 13 : 14, true), { color: principale ? THEME.surAccent : THEME.texte }]} numberOfLines={1}>{libelle}</Text>
      </View>
    </Touchable>
  );
}

// La forme du jour : les vraies questions sont dans l'écran /forme (règles de regles/forme.ts).
export function TuileForme({ forme, onPress }: { forme: { couleur: string; titre: string; phrase: string } | null; onPress: () => void }) {
  return (
    <Tuile large libelle={forme ? `Ta forme : ${forme.titre}` : 'Donner ta forme du jour'}>
      {forme ? (
        <View style={styles.ligne}>
          <View style={[styles.point28, { backgroundColor: forme.couleur }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{forme.titre}</Text>
            <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{forme.phrase}</Text>
          </View>
        </View>
      ) : (
        <View>
          <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Comment ça va ?</Text>
          <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>Cinq questions, vingt secondes. Ta séance s’adapte.</Text>
        </View>
      )}
      <View style={styles.puces}>
        <Puce libelle={forme ? 'Modifier' : 'Répondre'} principale={!forme} onPress={onPress} />
      </View>
    </Tuile>
  );
}

export function TuileSemaine({ faites, prevues, jours, onPress }: { faites: number; prevues: number | null; jours: readonly JourDuo[]; onPress: () => void }) {
  return (
    <Tuile libelle={`Ta semaine : ${faites} séance${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''}`} onPress={onPress}>
      <Text style={[styleTitre(40), { color: THEME.texte }]}>
        {faites}
        {prevues !== null && <Text style={[styleTitre(20), { color: THEME.texteDoux }]}>{` / ${prevues}`}</Text>}
      </Text>
      <View>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Ta semaine</Text>
        <View style={styles.jours}>
          {jours.map((j) => (
            <View key={j.date} style={styles.jour}>
              <View style={[styles.rondJour, { backgroundColor: j.faite ? THEME.accent : '#E3E7ED' }, j.aujourdhui && { borderWidth: 2, borderColor: THEME.texte }]} />
              <Text style={[styleTexte(11, true), { color: THEME.texteDoux, lineHeight: 14 }]}>{j.lettre}</Text>
            </View>
          ))}
        </View>
      </View>
    </Tuile>
  );
}

// L'autre : sa dernière séance, à encourager en un geste.
export function TuileAutre(props: { prenom: string; image: ImageSourcePropType; ligne: string; phrases: readonly string[]; envoye: string | null; onPhrase: (p: string) => void; onPress: () => void }) {
  const { prenom, image, ligne, phrases, envoye, onPhrase, onPress } = props;
  return (
    <Tuile libelle={`Ouvrir le Duo avec ${prenom}`} onPress={phrases.length ? undefined : onPress}>
      <Image source={image} style={styles.rond34} />
      <View>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{envoye ? 'Envoyé' : prenom}</Text>
        <Text style={[styleTexte(14), { color: THEME.texteDoux }]} numberOfLines={2}>{envoye ? `« ${envoye} »` : ligne}</Text>
        {!envoye && phrases.length > 0 && (
          <View style={styles.puces}>
            {phrases.map((p) => (
              <Puce key={p} libelle={p} petite onPress={() => onPhrase(p)} />
            ))}
          </View>
        )}
      </View>
    </Tuile>
  );
}

export function Mosaique({ children }: { children: ReactNode }) {
  return <View style={styles.mosaique}>{children}</View>;
}

export type Etape = { heure: string; titre: string; detail: string; faite: boolean; onPress?: () => void };

// Ta journée, de haut en bas : un fil, un point par moment (plein une fois fait).
export function FilJournee({ etapes }: { etapes: readonly Etape[] }) {
  return (
    <View style={styles.fil}>
      <View style={[styles.trait, { backgroundColor: THEME.bordure }]} />
      {etapes.map((e) => {
        const contenu = (
          <View style={styles.etape}>
            <View style={[styles.repere, e.faite ? { backgroundColor: THEME.accent, borderColor: THEME.accent } : { backgroundColor: THEME.fond, borderColor: THEME.texteDoux }]} />
            <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>{e.heure}</Text>
            <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{e.titre}</Text>
            <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{e.detail}</Text>
          </View>
        );
        return e.onPress ? (
          <Touchable key={`${e.heure}${e.titre}`} libelle={e.titre} onPress={e.onPress}>
            {contenu}
          </Touchable>
        ) : (
          <View key={`${e.heure}${e.titre}`}>{contenu}</View>
        );
      })}
    </View>
  );
}

const ombre = { shadowColor: '#141E3C', shadowOpacity: 0.07, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 2 };

const styles = StyleSheet.create({
  page: { flex: 1 },
  // Ni réduit ni arrondi : ses bords ne se voient pas quand la feuille monte (Curtis, 08/12).
  accueil: { overflow: 'hidden' },
  feuille: {
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingTop: 10,
    shadowColor: '#141E3C',
    shadowOpacity: 0.16,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: -18 },
    elevation: 12,
  },
  poignee: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 4 },
  entete: { position: 'absolute', left: 20, right: 18, flexDirection: 'row', alignItems: 'flex-start' },
  profil: { width: 46, height: 46, borderRadius: 23 },
  points: { flexDirection: 'row', gap: 5, marginTop: 7 },
  pointJour: { height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  panneau: { position: 'absolute', left: 10, right: 10, paddingTop: 18, paddingHorizontal: 14, paddingBottom: 14 },
  titreSeance: { color: THEME.texte, paddingHorizontal: 8 },
  detailSeance: { color: THEME.texte, opacity: 0.72, paddingHorizontal: 8, marginTop: 4 },
  boutons: { flexDirection: 'row', gap: 8, marginTop: 14 },
  grand: { flex: 1, height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: THEME.accent },
  rond: { width: 58, height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.78)' },
  rondLarge: { flex: 1, width: undefined },
  rond44: { width: 44, height: 44, borderRadius: 22 },
  coche: { position: 'absolute', right: -3, bottom: -3, width: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: MENTHE },
  bloc: { paddingHorizontal: 20, paddingTop: 26 },
  mosaique: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  large: { width: '100%' },
  etire: { flexGrow: 1 },
  moitie: { flexGrow: 1, flexBasis: '40%' },
  tuile: { flexGrow: 1, minHeight: 150, borderRadius: 24, padding: 16, gap: 10, justifyContent: 'space-between', backgroundColor: '#FFFFFF', ...ombre },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  point28: { width: 28, height: 28, borderRadius: 14 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  puce: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  jours: { flexDirection: 'row', gap: 4, marginTop: 6 },
  jour: { width: 16, alignItems: 'center', gap: 3 },
  rondJour: { width: 14, height: 14, borderRadius: 7 },
  rond34: { width: 34, height: 34, borderRadius: 17 },
  fil: { paddingLeft: 34 },
  trait: { position: 'absolute', left: 11, top: 8, bottom: 8, width: 2 },
  etape: { paddingBottom: 18 },
  repere: { position: 'absolute', left: -29, top: 4, width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
