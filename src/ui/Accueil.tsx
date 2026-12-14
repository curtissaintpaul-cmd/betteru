// Les morceaux d'Aujourd'hui, d'après le prototype validé par Curtis le 08/12 (betteru-maquettes/proto-accueil).
// - L'accueil tient en un écran : bonjour, scène en relief, séance du jour et barre forme · semaine · l'autre.
// - En descendant, il reste derrière, rétrécit, s'assombrit et se floute ; la suite monte par-dessus comme une
//   feuille. Défilement aimanté : l'accueil ou la suite, jamais entre les deux.
// Ils ne lisent aucune donnée : la page (app/(onglets)/aujourdhui.tsx) les remplit.
import { BlurView } from 'expo-blur';
import { createContext, useContext, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, Text, View, type ImageSourcePropType, type RefreshControlProps, type ScrollViewInstance } from 'react-native';
import ReAnimated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Profil } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { GRIS_FORME, THEME } from '../apparence/themes';
import type { JourDuo } from '../regles/duo';
import { useMouvementReduit } from './Defilement';
import { Icone } from './Icone';
import { COURBE, DUREE } from './mouvement';
import { SceneRelief, type Scene } from './SceneRelief';
import { Touchable } from './Touchable';
import { Verre } from './Verre';

const BAS = 100; // la barre d'onglets flotte en bas : rien d'important dessous (en plus de la marge de l'iPhone)
const APRES_RETOUR = 450; // ms : la séance se referme en zoom, la coche arrive juste après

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
      {hauteur > 0 && (
        <Animated.ScrollView
          ref={defile}
          snapToOffsets={[0, course]}
          snapToEnd={false}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          refreshControl={rafraichir}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: defilement } } }], { useNativeDriver: true })}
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

export type Barre = {
  forme: { couleur: string | null; titre: string };
  semaine: string;
  autre: { image: ImageSourcePropType; prenom: string; nombre: number } | null;
};
export type Action = { libelle: string; onPress: () => void; faite: boolean | null }; // faite : null = à faire
export type SeanceAffichee = { sur: string; titre: string; detail: string | null; action: Action | null };

type PropsAccueil = {
  profil: Profil | null; // null : un proche
  prenom: string;
  sexe: 'homme' | 'femme';
  date: string;
  imageProfil: ImageSourcePropType;
  onProfil: () => void;
  scenes: readonly Scene[];
  actif: number;
  onActif: (i: number) => void;
  seance: SeanceAffichee;
  barre: Barre;
};

export function PageAccueil({ profil, prenom, sexe, date, imageProfil, onProfil, scenes, actif, onActif, seance, barre }: PropsAccueil) {
  const marges = useSafeAreaInsets();
  const allerALaSuite = useContext(AllerALaSuite);
  return (
    <View style={[styles.page, { backgroundColor: THEME.fond, paddingBottom: marges.bottom + BAS }]}>
      <SceneRelief profil={profil} sexe={sexe} scenes={scenes} actif={actif} onActif={onActif} />

      {/* Posé sur la scène */}
      <View style={[styles.entete, { top: marges.top + 8 }]} pointerEvents="box-none">
        <View style={{ flex: 1 }} pointerEvents="none">
          <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>{date}</Text>
          <Text style={[styleTitre(28), { color: THEME.texte, marginTop: 2 }]}>Bonjour {prenom}</Text>
        </View>
        <Touchable libelle="Ouvrir mon profil" onPress={onProfil}>
          <Image source={imageProfil} style={[styles.profil, { borderColor: 'rgba(255,255,255,0.9)' }]} />
        </Touchable>
      </View>

      <View style={styles.seance}>
        <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]} numberOfLines={1}>{seance.sur}</Text>
        <Text style={[styleTitre(34), { color: THEME.texte, marginTop: 2 }]} numberOfLines={1} adjustsFontSizeToFit>{seance.titre}</Text>
        {seance.detail && <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]} numberOfLines={1}>{seance.detail}</Text>}
        <View style={styles.barre}>
          <Verre theme={THEME} rayon={26} relief style={styles.segments}>
            <Touchable libelle={`Ta forme : ${barre.forme.titre}`} onPress={allerALaSuite} style={styles.segment}>
              <View style={[styles.point, { backgroundColor: barre.forme.couleur ?? GRIS_FORME }]} />
              <Text style={[styleTexte(14, true), { color: THEME.texte }]} numberOfLines={1}>{barre.forme.titre}</Text>
            </Touchable>
            <View style={[styles.separation, { backgroundColor: THEME.bordure }]} />
            <Touchable libelle={barre.semaine} onPress={allerALaSuite} style={styles.segment}>
              <Text style={[styleTexte(14, true), { color: THEME.texte }]} numberOfLines={1}>{barre.semaine}</Text>
            </Touchable>
            {barre.autre && (
              <>
                <View style={[styles.separation, { backgroundColor: THEME.bordure }]} />
                <Touchable libelle={`${barre.autre.prenom} : ${barre.autre.nombre} cette semaine`} onPress={allerALaSuite} style={styles.segment}>
                  <Image source={barre.autre.image} style={styles.rond26} />
                  <Text style={[styleTexte(14, true), { color: THEME.texte }]}>{barre.autre.nombre}</Text>
                </Touchable>
              </>
            )}
          </Verre>
          {seance.action &&
            (seance.action.faite === null ? (
              <Touchable libelle={seance.action.libelle} onPress={seance.action.onPress}>
                <View style={[styles.go, { backgroundColor: THEME.accent }]}>
                  <Svg width={22} height={22} viewBox="0 0 24 24">
                    <Path d="M8 5v14l11-7z" fill={THEME.surAccent} />
                  </Svg>
                </View>
              </Touchable>
            ) : (
              <ReAnimated.View key="faite" entering={ZoomIn.delay(APRES_RETOUR).duration(DUREE.normale).easing(COURBE)} style={[styles.go, { backgroundColor: THEME.accent }]}>
                <Icone nom={seance.action.faite ? 'check' : 'x'} couleur={THEME.surAccent} taille={22} epaisseur={2.6} />
              </ReAnimated.View>
            ))}
        </View>
      </View>

      <VersLaSuite bas={marges.bottom + 72} onPress={allerALaSuite} />
    </View>
  );
}

// La petite flèche qui invite à descendre, juste au-dessus des onglets.
function VersLaSuite({ bas, onPress }: { bas: number; onPress: () => void }) {
  const reduit = useMouvementReduit();
  const [monte] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduit) return;
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(monte, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(monte, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ]),
    );
    boucle.start();
    return () => boucle.stop();
  }, [reduit, monte]);
  return (
    <View style={[styles.versSuite, { bottom: bas }]}>
      <Touchable libelle="Voir la suite" onPress={onPress}>
        <Animated.View style={[styles.versSuiteZone, { transform: [{ translateY: monte.interpolate({ inputRange: [0, 1], outputRange: [2, -3] }) }, { rotate: '-90deg' }] }]}>
          <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={22} epaisseur={2.4} />
        </Animated.View>
      </Touchable>
    </View>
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
  entete: { position: 'absolute', left: 22, right: 22, flexDirection: 'row', alignItems: 'flex-start' },
  profil: { width: 44, height: 44, borderRadius: 22, borderWidth: 2 },
  seance: { paddingHorizontal: 20, paddingTop: 16 },
  barre: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  segments: { flex: 1, height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  segment: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  separation: { width: StyleSheet.hairlineWidth, height: 22 },
  point: { width: 11, height: 11, borderRadius: 6 },
  rond26: { width: 26, height: 26, borderRadius: 13 },
  go: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  versSuite: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  versSuiteZone: { width: 44, height: 24, alignItems: 'center', justifyContent: 'center' },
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
