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
import { Animated, Image, Platform, ScrollView, StyleSheet, Text, View, type ImageSourcePropType, type RefreshControlProps, type ScrollViewInstance, type ViewStyle } from 'react-native';
import ReAnimated, { cubicBezier } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { encre, MENTHE, SUR_MENTHE, THEME } from '../apparence/themes';
import { hautDeLaBarre, useRemontee } from './BarreOnglets';
import { Bille } from './Bille';
import { Carte } from './Carte';
import { useMouvementReduit } from './Defilement';
import { Icone } from './Icone';
import { Vignette } from './Illustration';
import { SceneRelief, type Scene } from './SceneRelief';
import { useTeinteDuHaut } from './teinteDuHaut';
import { Touchable } from './Touchable';
import { Cible, useDansLeTuto, useLibre } from './tuto/repere';
import { Verre } from './Verre';

const WEB = Platform.OS === 'web';
const RETENU = { position: 'sticky', top: 0 } as unknown as ViewStyle;
const FlouAnime = Animated.createAnimatedComponent(BlurView);
const RECUL = 24; // l'accueil remonte un peu pendant que « Ta journée » le recouvre
const BAS = 100; // la barre d'onglets flotte en bas : rien d'important dessous (en plus de la marge de l'iPhone)

// ───────────── L'écran : accueil derrière, suite par-dessus ─────────────

type PropsFeuille = {
  defilement: Animated.Value;
  rafraichir?: ReactElement<RefreshControlProps>;
  accueil: ReactNode;
  photo?: ImageSourcePropType; // ce qui passe sous l'heure (web : voir teinteDuHaut)
  onSuite?: () => void; // « Ta journée » vient de s'ouvrir
  children: ReactNode;
};

// Pour descendre à la suite depuis l'accueil (la flèche, la barre).
const AllerALaSuite = createContext<() => void>(() => {});

export function EcranFeuille({ defilement, rafraichir, accueil, photo, onSuite, children }: PropsFeuille) {
  const marges = useSafeAreaInsets();
  const [hauteur, setHauteur] = useState(0);
  const [hauteurFeuille, setHauteurFeuille] = useState(0);
  const defile = useRef<ScrollViewInstance>(null);
  const reduit = useMouvementReduit();
  const tuto = useDansLeTuto();
  const devant = useIsFocused() && !tuto; // dans le petit téléphone du tuto, l'heure n'est pas la vraie
  const libre = useLibre('haut');
  const [suite, setSuite] = useState(false); // « Ta journée » est ouverte
  const remonter = () => defile.current?.scrollTo({ y: 0, animated: !reduit });
  useRemontee('aujourdhui', remonter);
  const [heureSombre, setHeureSombre] = useState(false); // la feuille claire est arrivée sous l'heure et la batterie
  useTeinteDuHaut(null, heureSombre || tuto ? undefined : photo);
  // La feuille garde la hauteur de son contenu, comme une feuille iOS : courte, elle s'arrête plus bas et laisse voir le
  // haut de l'accueil (reculé, flouté) plutôt qu'un grand vide sous « Ta journée » (retour de Curtis, 08/12).
  const course = Math.min(hauteur, hauteurFeuille || hauteur);
  const h = Math.max(1, course);
  const recul = (sortie: number[]) => defilement.interpolate({ inputRange: [0, h], outputRange: sortie, extrapolate: 'clamp' });
  // L'accueil suit le défilement à l'envers : il reste en place (en remontant de RECUL) pendant que la suite le recouvre.
  // Tiré vers le bas (actualiser), il descend normalement. Dans un navigateur, ce calcul arrive une image trop tard et
  // l'accueil tremble : c'est le navigateur qui le retient (`sticky`), le calcul ne fait plus que le remonter de RECUL.
  const fige = WEB ? recul([0, -RECUL]) : defilement.interpolate({ inputRange: [0, h, h + 1], outputRange: [0, h - RECUL, h - RECUL + 1], extrapolateLeft: 'clamp' });

  return (
    <View style={[styles.page, { backgroundColor: THEME.fond }]} onLayout={(e) => setHauteur(Math.round(e.nativeEvent.layout.height))}>
      {devant && <StatusBar style={heureSombre ? 'dark' : 'light'} animated />}
      {hauteur > 0 && (
        <Animated.ScrollView
          ref={defile}
          snapToOffsets={[0, course]}
          snapToEnd={false}
          decelerationRate="fast"
          scrollEnabled={libre}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          refreshControl={rafraichir}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: defilement } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
              const { y } = e.nativeEvent.contentOffset;
              setHeureSombre(hauteur - y < marges.top);
              setSuite(y > h / 2);
              if (y > h / 2 && !suite) onSuite?.();
            },
          })}
        >
          <Animated.View style={[styles.accueil, WEB && RETENU, { height: hauteur, transform: [{ translateY: fige }] }]}>
            <AllerALaSuite.Provider value={() => libre && defile.current?.scrollTo({ y: course, animated: !reduit })}>
              {/* Recouvert, l'accueil n'est plus lu par VoiceOver */}
              <View style={styles.page} accessibilityElementsHidden={suite} importantForAccessibility={suite ? 'no-hide-descendants' : 'auto'}>{accueil}</View>
            </AllerALaSuite.Provider>
            {/* L'opacité est sur le flou lui-même : sur son parent, Safari ne floute qu'à la fin, d'un coup */}
            <FlouAnime intensity={18} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: recul([0, 1]) }]} />
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,16,26,0.3)', opacity: recul([0, 1]) }]} />
            <Animated.View style={[styles.croix, { top: marges.top + 4 + RECUL, opacity: recul([0, 1]) }]} pointerEvents={suite ? 'auto' : 'none'} accessibilityElementsHidden={!suite} importantForAccessibility={suite ? 'auto' : 'no-hide-descendants'}>
              {/* Jamais `desactive` : dans un navigateur, un bouton désactivé laisse ses enfants prendre le doigt, et celui-ci recouvre la photo du profil */}
              <Touchable libelle="Refermer ta journée" onPress={remonter}>
                <Verre rayon={22} style={styles.rond44Verre}>
                  <Icone nom="x" couleur={THEME.texte} taille={20} epaisseur={2.2} />
                </Verre>
              </Touchable>
            </Animated.View>
          </Animated.View>
          <View
            style={[styles.feuille, { paddingBottom: marges.bottom + BAS, backgroundColor: THEME.fond }]}
            onLayout={(e) => setHauteurFeuille(Math.round(e.nativeEvent.layout.height))}
          >
            <View style={styles.poignee} />
            <Text style={[styleTitre(26), { color: THEME.texte, marginBottom: 16 }]}>Ta journée</Text>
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
        <Cible geste="profil" rayon={23}>
          <Touchable libelle="Ouvrir mon profil" onPress={onProfil}>
            <Image source={imageProfil} style={styles.profil} />
          </Touchable>
        </Cible>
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
    <Verre rayon={36} panneau style={[styles.panneau, { bottom: hautDeLaBarre(marges) + 10 }]}>
      {/* Un navigateur ne réduit pas un titre trop long, il le coupe : la taille suit donc sa longueur */}
      <Text style={[styleTitre(Math.max(22, Math.min(37, Math.floor(620 / jour.titre.length)))), styles.titreSeance]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{jour.titre}</Text>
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
                        <Icone nom="check" couleur={SUR_MENTHE} taille={14} epaisseur={3.2} />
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

// ───────────── La suite : « Ta journée », chaque chose une seule fois ─────────────

function LigneCarte({ image, titre, detail, bout }: { image?: ReactNode; titre: string; detail: string | null; bout?: ReactNode }) {
  return (
    <View style={styles.ligne}>
      {image}
      <View style={{ flex: 1 }}>
        <Text style={[styleTitre(19), { color: THEME.texte }]}>{titre}</Text>
        {detail && <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 3 }]}>{detail}</Text>}
      </View>
      {bout}
    </View>
  );
}

const Suite = () => <Icone nom="chevron-right" couleur={THEME.texte} epaisseur={2.2} />;

// L'autre : ce qui est fait, à encourager en un geste. Un appui sur la ligne ouvre l'Équipe.
export function CarteAutre({ prenom, image, titre, detail, phrases, onPhrase, onPress }: { prenom: string; image: ImageSourcePropType; titre: string; detail: string; phrases: readonly string[]; onPhrase: (p: string) => void; onPress: () => void }) {
  return (
    <Carte style={styles.carte}>
      <Touchable libelle={`${titre}. ${detail}. Ouvrir l’Équipe`} onPress={onPress}>
        <LigneCarte image={<Image source={image} style={styles.rond52} />} titre={titre} detail={detail} bout={phrases.length ? undefined : <Suite />} />
      </Touchable>
      {phrases.length > 0 && (
        <View style={styles.puces}>
          {phrases.map((p, i) => (
            <Touchable key={p} libelle={`Envoyer « ${p} » à ${prenom}`} onPress={() => onPhrase(p)} style={[styles.puce, i === 0 && { backgroundColor: MENTHE }]}>
              <Text style={[styleTexte(15, true), { color: i === 0 ? SUR_MENTHE : THEME.texte }]} numberOfLines={1}>{p}</Text>
            </Touchable>
          ))}
        </View>
      )}
    </Carte>
  );
}

// La forme du jour : les vraies questions sont dans l'écran /forme (règles de regles/forme.ts).
export function CarteForme({ forme, onPress }: { forme: { couleur: string; titre: string; phrase: string } | null; onPress: () => void }) {
  return (
    <Touchable libelle={forme ? `Ta forme : ${forme.titre}. Modifier` : 'Donner ta forme du jour'} onPress={onPress}>
      <Carte style={styles.carte}>
        <LigneCarte image={<Bille couleur={forme?.couleur ?? null} taille={52} />} titre={forme?.titre ?? 'Comment ça va ?'} detail={forme?.phrase ?? 'Ta séance s’adapte à ta réponse'} bout={<Suite />} />
      </Carte>
    </Touchable>
  );
}

export type ExerciceVu = { cle: string; numero: number | null; nom: string };

// Un entraînement du jour, avec ses exercices en images. Toute la carte ouvre la séance, sauf la rangée, qui glisse.
export function CarteSeance({ titre, detail, faite, exercices, onPress }: { titre: string; detail: string | null; faite: boolean; exercices: readonly ExerciceVu[]; onPress?: () => void }) {
  const coche = <View style={styles.faite}><Icone nom="check" couleur={SUR_MENTHE} taille={18} epaisseur={3} /></View>;
  const ligne = <LigneCarte titre={titre} detail={detail} bout={faite ? coche : onPress && <Suite />} />;
  return (
    <Carte style={[styles.carte, { paddingHorizontal: 0 }]}>
      <View style={{ paddingHorizontal: 16 }}>
        {onPress ? <Touchable libelle={`${titre}${faite ? ', faite' : ''}. Ouvrir`} onPress={onPress}>{ligne}</Touchable> : ligne}
      </View>
      {exercices.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }} contentContainerStyle={styles.vignettes}>
          {exercices.map((e) => (
            <Touchable key={e.cle} libelle={e.nom} onPress={() => onPress?.()}>
              <Vignette numero={e.numero} nom={e.nom} />
            </Touchable>
          ))}
        </ScrollView>
      )}
    </Carte>
  );
}

// Tout en bas de « Ta journée » : signaler un bug sans passer par le profil.
export function LigneSouci({ onPress }: { onPress: () => void }) {
  return (
    <Touchable libelle="Un souci ? Dis-le-nous" onPress={onPress} style={styles.souci}>
      <Icone nom="message-circle" couleur={THEME.texteDoux} taille={19} />
      <Text style={[styleTexte(15), { color: THEME.texteDoux }]}>
        Un souci{'\u00a0'}? <Text style={[styleTexte(15, true), { color: THEME.texte, textDecorationLine: 'underline' }]}>Dis-le-nous</Text>
      </Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  // Ni réduit ni arrondi : ses bords ne se voient pas quand la feuille monte (Curtis, 08/12).
  accueil: { overflow: 'hidden' },
  feuille: {
    borderTopLeftRadius: 38,
    borderTopRightRadius: 38,
    paddingTop: 9,
    paddingHorizontal: 16,
    shadowColor: '#141E3C',
    shadowOpacity: 0.16,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: -18 },
    elevation: 12,
  },
  poignee: { width: 38, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 14, backgroundColor: encre(0.18) },
  entete: { position: 'absolute', left: 20, right: 18, flexDirection: 'row', alignItems: 'flex-start' },
  profil: { width: 46, height: 46, borderRadius: 23 },
  points: { flexDirection: 'row', gap: 5, marginTop: 7 },
  pointJour: { height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  panneau: { position: 'absolute', left: 10, right: 10, paddingTop: 18, paddingHorizontal: 14, paddingBottom: 14 },
  titreSeance: { color: THEME.texte, paddingHorizontal: 8 },
  detailSeance: { color: THEME.texte, opacity: 0.72, paddingHorizontal: 8, marginTop: 4 },
  boutons: { flexDirection: 'row', gap: 8, marginTop: 14 },
  grand: { flex: 1, height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: THEME.accent },
  rond: { width: 58, height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: THEME.surVerre },
  rondLarge: { flex: 1, width: undefined },
  rond44: { width: 44, height: 44, borderRadius: 22 },
  coche: { position: 'absolute', right: -3, bottom: -3, width: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: MENTHE },
  carte: { padding: 16, marginBottom: 10 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  souci: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  rond52: { width: 52, height: 52, borderRadius: 26 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  puce: { height: 44, paddingHorizontal: 17, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.fond },
  faite: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: MENTHE },
  vignettes: { gap: 8, paddingHorizontal: 16 },
  croix: { position: 'absolute', right: 16 },
  rond44Verre: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
