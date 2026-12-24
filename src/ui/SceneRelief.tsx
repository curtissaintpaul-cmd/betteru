// Les scènes d'Aujourd'hui : un jour par écran, qu'on fait glisser du doigt (refonte du 22/12). Chaque scène a trois plans :
// le décor, le mot géant de la séance (« DOS », « 8 KM »), le mannequin devant. Le mannequin suit le doigt ; le mot et
// le décor traînent derrière lui, et bougent un peu quand on penche le téléphone (DeviceMotion d'expo-sensors).
// Rien ne bouge en plus si « Réduire les animations » est activé.
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { DeviceMotion } from 'expo-sensors';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, Text, View, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FORMAT_SCENE, SCENES, type Decor } from '../apparence/affiches';
import { largeurMot } from '../apparence/capitales';
import { styleTitre } from '../apparence/polices';
import { THEME, usePalette } from '../apparence/themes';
import { useMouvementReduit } from './Defilement';
import { HautDePhoto } from './HautDePhoto';
import { useLargeur, useLibre } from './tuto/repere';

export type Scene = {
  cle: string;
  decor: Decor;
  miroir?: boolean; // la même photo retournée : un cours ne se confond pas avec une séance à la salle
  sexe?: 'homme' | 'femme'; // si ce n'est pas celui de la page
  mot: string; // le mot géant derrière l'avatar
  libelle: string; // pour VoiceOver
};

export const photoDe = (scene: Scene, sexe: 'homme' | 'femme') => SCENES[scene.decor][scene.sexe ?? sexe].decor;

const SERRE = -0.045; // lettres serrées ; rendu en marge à droite, sinon l'iPhone rogne la dernière lettre
const TRAINE = { mot: 0.38, decor: 0.23 }; // part de la largeur dont un plan reste en arrière quand on change de jour

const AMPLITUDE = 0.35; // rad (~20°) : au-delà, le relief ne bouge plus
const borne = (v: number) => Math.max(-1, Math.min(1, v));

// L'inclinaison du téléphone, de -1 à 1 sur chaque axe. L'angle de repos suit la main lentement : on tient son
// iPhone comme on veut, seul le mouvement compte. Rien quand « Réduire les animations » est activé, hors de l'écran,
// ni sur le web (banc d'essai : le capteur s'y dit disponible mais n'a pas d'abonnement, vu le 08/12).
function useInclinaison(reduit: boolean) {
  const [valeurs] = useState(() => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
  }));
  useFocusEffect(
    useCallback(() => {
      if (reduit || Platform.OS === 'web') return;
      let abonnement: { remove: () => void } | undefined;
      let fini = false;
      let repos: number | null = null;
      let x = 0;
      let y = 0;
      void DeviceMotion.isAvailableAsync().then(
        (dispo) => {
          if (!dispo || fini) return;
          DeviceMotion.setUpdateInterval(33);
          try {
            abonnement = DeviceMotion.addListener(({ rotation }) => {
              if (!rotation) return;
              repos = repos === null ? rotation.beta : repos + (rotation.beta - repos) * 0.02;
              x += (borne(rotation.gamma / AMPLITUDE) - x) * 0.3; // lissé : pas de tremblement
              y += (borne((rotation.beta - repos) / AMPLITUDE) - y) * 0.3;
              valeurs.x.setValue(x);
              valeurs.y.setValue(y);
            });
          } catch (erreur) {
            console.warn(`Inclinaison indisponible : ${String(erreur)}`); // la scène reste, sans relief au mouvement
          }
        },
        () => {},
      );
      return () => {
        fini = true;
        abonnement?.remove();
        valeurs.x.setValue(0);
        valeurs.y.setValue(0);
      };
    }, [reduit, valeurs]),
  );
  return valeurs;
}

// Dans un navigateur, `scrollEnabled` à faux arrêterait aussi le doigt qui monte (tuto).
const FIXE_WEB = { overflowX: 'hidden', touchAction: 'pan-y' } as ViewStyle;

type Props = {
  sexe: 'homme' | 'femme';
  scenes: readonly Scene[];
  actif: number;
  onActif: (i: number) => void;
  panneau: (i: number) => ReactNode; // ce qui flotte en bas de chaque scène
};

export function SceneRelief({ sexe, scenes, actif, onActif, panneau }: Props) {
  const w = useLargeur();
  const libre = useLibre('cote');
  const [h, setH] = useState(0);
  const [depart] = useState(actif * w);
  const [defilX] = useState(() => new Animated.Value(depart));
  const reduit = useMouvementReduit();
  const inclinaison = useInclinaison(reduit);
  // Une autre scène choisie ailleurs que du doigt (une vignette) : on y glisse, sans annoncer celles qu'on traverse.
  const rail = useRef<ScrollViewInstance>(null);
  const affiche = useRef(actif);
  const vise = useRef<number | null>(null);
  useEffect(() => {
    const ecart = Math.abs(affiche.current - actif);
    if (ecart === 0) return;
    affiche.current = actif;
    vise.current = actif;
    rail.current?.scrollTo({ x: actif * w, animated: !reduit && ecart === 1 }); // plus loin, les pages traversées sont vides
  }, [actif, w, reduit]);
  // Safari peut oublier où en était une page cachée : on la remet sur le bon jour, sinon l'écran reste blanc (vu le 23/12).
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      const replacer = () => rail.current?.scrollTo({ x: affiche.current * w, animated: false });
      replacer();
      const encore = setTimeout(replacer, 120);
      return () => clearTimeout(encore);
    }, [w]),
  );

  return (
    <View style={styles.zone} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 && (
        <Animated.ScrollView
          ref={rail}
          horizontal
          pagingEnabled
          scrollEnabled={libre || Platform.OS === 'web'}
          style={!libre && Platform.OS === 'web' && FIXE_WEB}
          contentOffset={{ x: depart, y: 0 }}
          bounces={scenes.length > 1}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => {
            vise.current = null; // le doigt reprend la main
          }}
          // eslint-disable-next-line react-hooks/refs -- le « listener » ne tourne qu'au défilement, jamais pendant le rendu
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: defilX } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { x: number } } }) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / w);
              if (vise.current !== null) {
                if (i === vise.current) vise.current = null;
              } else if (i !== actif && scenes[i]) {
                affiche.current = i;
                Haptics.selectionAsync();
                onActif(i);
              }
            },
          })}
        >
          {scenes.map((s, i) => (
            <View key={s.cle} style={[styles.page, { width: w, height: h }]}>
              {/* Seulement le jour affiché et ses voisins : sept jours d'images pèseraient trop dans la mémoire de l'iPhone */}
              {Math.abs(i - actif) <= 1 && (
                <>
                  <Plans sexe={s.sexe ?? sexe} scene={s} i={i} w={w} defilX={defilX} inclinaison={inclinaison} reduit={reduit} />
                  {panneau(i)}
                </>
              )}
            </View>
          ))}
        </Animated.ScrollView>
      )}
    </View>
  );
}

// La même scène, immobile : le haut de la page d'une séance. Le haut de l'image est coupé de `remonte` points (écran de 393).
export function SceneFixe({ sexe, scene, remonte }: { sexe: 'homme' | 'femme'; scene: Scene; remonte: number }) {
  const w = useLargeur();
  const [zero] = useState(() => ({ defilX: new Animated.Value(0), inclinaison: { x: new Animated.Value(0), y: new Animated.Value(0) } }));
  const top = -remonte * (w / FORMAT_SCENE.largeur) + (Platform.OS === 'web' ? 26 : 0);
  return (
    <View style={[styles.fixe, { top }]}>
      <Plans sexe={sexe} scene={scene} i={0} w={w} {...zero} reduit sorti={-top} />
    </View>
  );
}

type PropsPlans = {
  sexe: 'homme' | 'femme';
  scene: Scene;
  i: number;
  w: number;
  defilX: Animated.Value;
  inclinaison: { x: Animated.Value; y: Animated.Value };
  reduit: boolean;
  sorti?: number; // de combien la scène dépasse déjà en haut de l'écran
};

function Plans({ sexe, scene, i, w, defilX, inclinaison, reduit, sorti = 0 }: PropsPlans) {
  const marges = useSafeAreaInsets();
  const { decor, devant, mot, motLong = mot } = SCENES[scene.decor][sexe];
  const echelle = w / FORMAT_SCENE.largeur;
  const taille = { width: w, height: FORMAT_SCENE.hauteur * echelle };
  const haut = Math.min(0, marges.top - 62) * echelle; // iPhone sans îlot : moins de place en haut, la scène remonte
  const miroir = scene.miroir ? [{ scaleX: -1 }] : [];

  // Un plan reste en arrière de `traine` × largeur quand la scène quitte le centre, et de `penche` points au plus
  // quand on incline le téléphone.
  const bouge = (traine: number, penche: number) => [
    {
      translateX: Animated.add(
        defilX.interpolate({ inputRange: [(i - 1) * w, i * w, (i + 1) * w], outputRange: reduit ? [0, 0, 0] : [-traine * w, 0, traine * w], extrapolate: 'clamp' }),
        inclinaison.x.interpolate({ inputRange: [-1, 1], outputRange: [-penche, penche] }),
      ),
    },
    { translateY: inclinaison.y.interpolate({ inputRange: [-1, 1], outputRange: [-penche * 0.6, penche * 0.6] }) },
  ];

  // Le mot tient toujours sur la largeur (« 12 KM » est plus long que « DOS ») : ~0,66 em par lettre en Aileron.
  const { fond, fondNul } = usePalette();
  const tailleMot = Math.min(200 * echelle, (w - 28) / largeurMot(scene.mot, 0.66, SERRE));

  return (
    <View style={[styles.plans, { top: haut }]} accessible accessibilityRole="image" accessibilityLabel={scene.libelle}>
      {/* Un peu plus grand que l'écran : il bouge sans montrer ses bords */}
      <Animated.Image source={decor} style={[taille, { transform: [...bouge(TRAINE.decor, -8), { scale: 1.05 }, ...miroir] }]} />
      <LinearGradient colors={['rgba(12,13,16,0.42)', 'rgba(12,13,16,0)']} style={[styles.ombreHaut, { height: 150 * echelle }]} />
      <HautDePhoto top={sorti - haut} />
      {/* Le bas du décor se fond dans la couleur de l'app */}
      <LinearGradient
        colors={[fondNul, fond, fond]}
        locations={[0, 0.9, 1]}
        style={[styles.fondu, { top: taille.height * 0.5, height: taille.height * 0.56 }]}
      />
      <Animated.View style={[styles.mot, { top: (scene.mot.length > 3 ? motLong : mot) * echelle - tailleMot * 0.14, transform: bouge(TRAINE.mot, -14) }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={[styleTitre(tailleMot, true), { letterSpacing: SERRE * tailleMot, paddingRight: -SERRE * tailleMot, color: '#FFFFFF' }]}>
          {scene.mot}
        </Text>
      </Animated.View>
      <Animated.Image source={devant} style={[taille, styles.devant, { transform: miroir }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { flex: 1 },
  page: { overflow: 'hidden', backgroundColor: THEME.fond },
  fixe: { position: 'absolute', left: 0, right: 0 },
  plans: { position: 'absolute', left: 0, right: 0 },
  ombreHaut: { position: 'absolute', top: 0, left: 0, right: 0 },
  fondu: { position: 'absolute', left: 0, right: 0 },
  mot: { position: 'absolute', left: 8, right: 8, alignItems: 'center' },
  devant: { position: 'absolute', top: 0, left: 0 },
});
