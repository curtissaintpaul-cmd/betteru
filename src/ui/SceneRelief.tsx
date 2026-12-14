// La scène d'Aujourd'hui en relief (prototype validé par Curtis le 08/12) : une scène par entraînement (celui du
// jour, puis le suivant), qu'on fait glisser du doigt. Chaque scène a trois plans qui bougent à des vitesses
// différentes : le fond (studio en muscu, piste en course), le mot géant de la séance (« DOS », « 8 KM »), l'avatar.
// Les plans suivent aussi l'inclinaison du téléphone (DeviceMotion d'expo-sensors, inclus dans Expo Go).
// Derrière l'avatar, un halo prend la couleur de la forme du jour une fois donnée.
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { DeviceMotion } from 'expo-sensors';
import { useCallback, useId, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AVATAR, AVATAR_SCENE, AVATAR_SPORT, PHOTO_SCENE, POSE_COURSE, POSE_DE_ZONE, POSE_REPOS, type Decor } from '../apparence/affiches';
import type { Profil } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import type { Zone } from '../regles/zones';
import { useMouvementReduit } from './Defilement';
import { Touchable } from './Touchable';
import { Verre } from './Verre';

const PISTE = require('../../assets/images/scene/piste.jpg');
const HALO_NEUTRE = '#7A8CB4'; // tant que la forme n'est pas donnée

export type Scene = {
  cle: string;
  course: boolean;
  decor: Decor; // le fond et l'avatar détouré de qui n'a pas d'avatar par sport
  zones: readonly Zone[]; // allumées sur l'avatar en muscu
  mot: string; // le mot géant derrière l'avatar
  halo: string | null; // couleur de la forme du jour (entraînement d'aujourd'hui seulement)
  choix: string; // « Aujourd’hui · Muscu »
  libelle: string; // pour VoiceOver
};

// L'image de l'avatar : son avatar par sport s'il existe (la course telle quelle ; en muscu, la tenue avec la zone
// principale allumée si on l'a), sinon le mannequin des exercices.
function imageAvatar(profil: Profil | null, sexe: 'homme' | 'femme', zones: readonly Zone[], course: boolean) {
  const sport = profil ? AVATAR_SPORT[profil] : undefined;
  if (sport) {
    const lueur = zones.map((z) => sport.lueurs.find((l) => l.zones.includes(z))).find(Boolean);
    return course ? sport.course : (lueur?.image ?? sport.muscu);
  }
  // shortcut: les poses « bras en croix avec l'élastique » et « à genoux » font schéma ; on prend une autre zone
  // de la séance quand il y en a une. Inutile une fois les avatars par sport de Malaurie générés.
  const poses = zones.map((z) => POSE_DE_ZONE[z]);
  const pose = course ? POSE_COURSE : (poses.find((p) => p !== '126b' && p !== '46b') ?? poses[0] ?? POSE_REPOS);
  return AVATAR[sexe][pose];
}

const AMPLITUDE = 0.35; // rad (~20°) : au-delà, le relief ne bouge plus
const borne = (v: number) => Math.max(-1, Math.min(1, v));

// L'inclinaison du téléphone, de -1 à 1 sur chaque axe. L'angle de repos suit la main lentement : on tient son
// iPhone comme on veut, seul le mouvement compte. Rien quand « Réduire les animations » est activé, hors de l'écran,
// ni sur le web (banc d'essai : le capteur s'y dit disponible mais n'a pas d'abonnement, vu le 08/12).
function useInclinaison() {
  const reduit = useMouvementReduit();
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

type Props = {
  profil: Profil | null; // null : un proche
  sexe: 'homme' | 'femme';
  scenes: readonly Scene[];
  actif: number;
  onActif: (i: number) => void;
};

export function SceneRelief({ profil, sexe, scenes, actif, onActif }: Props) {
  const [taille, setTaille] = useState({ w: 0, h: 0 });
  const [defilX] = useState(() => new Animated.Value(0));
  const rail = useRef<ScrollViewInstance>(null);
  const inclinaison = useInclinaison();
  const { w, h } = taille;

  const aller = (i: number) => rail.current?.scrollTo({ x: i * w, animated: true });

  return (
    <View
      style={styles.zone}
      onLayout={(e) =>
        setTaille({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
    >
      {w > 0 && (
        <Animated.ScrollView
          ref={rail}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: defilX } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { x: number } } }) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / w);
              if (i !== actif && scenes[i]) {
                Haptics.selectionAsync();
                onActif(i);
              }
            },
          })}
        >
          {scenes.map((s, i) => (
            <PlanScene key={s.cle} profil={profil} sexe={sexe} scene={s} i={i} w={w} h={h} defilX={defilX} inclinaison={inclinaison} />
          ))}
        </Animated.ScrollView>
      )}
      {scenes.length > 1 && (
        <View style={styles.choix} pointerEvents="box-none">
          {scenes.map((s, i) => (
            <Touchable key={s.cle} libelle={s.choix} onPress={() => aller(i)}>
              {i === actif ? (
                <View style={[styles.puce, { backgroundColor: THEME.accent }]}>
                  <Text style={[styleTexte(13, true), { color: THEME.surAccent }]}>{s.choix}</Text>
                </View>
              ) : (
                <Verre theme={THEME} rayon={18} style={styles.puce}>
                  <Text style={[styleTexte(13, true), { color: THEME.texte }]}>{s.choix}</Text>
                </Verre>
              )}
            </Touchable>
          ))}
        </View>
      )}
    </View>
  );
}

type PropsScene = {
  profil: Profil | null;
  sexe: 'homme' | 'femme';
  scene: Scene;
  i: number;
  w: number;
  h: number;
  defilX: Animated.Value;
  inclinaison: { x: Animated.Value; y: Animated.Value };
};

function PlanScene({ profil, sexe, scene, i, w, h, defilX, inclinaison }: PropsScene) {
  const id = useId().replace(/:/g, ''); // un dégradé par dessin : deux scènes ne se volent pas leurs couleurs
  // Un plan se décale de `glisse` × largeur quand la scène quitte le centre (négatif : il traîne derrière),
  // et de `penche` points au maximum de l'inclinaison.
  const decalage = (glisse: number, penche: number) =>
    Animated.add(
      defilX.interpolate({
        inputRange: [(i - 1) * w, i * w, (i + 1) * w],
        outputRange: [glisse * w, 0, -glisse * w],
      }),
      inclinaison.x.interpolate({
        inputRange: [-1, 1],
        outputRange: [-penche, penche],
      }),
    );
  const vertical = (penche: number) =>
    inclinaison.y.interpolate({
      inputRange: [-1, 1],
      outputRange: [-penche, penche],
    });

  // Sans avatar par sport (proches, Malaurie) : la photo de la séance floutée derrière, son mannequin détouré devant.
  const photo = profil && AVATAR_SPORT[profil] ? null : PHOTO_SCENE[scene.decor][sexe];
  const { source, proportion } = photo ? AVATAR_SCENE[scene.decor][sexe] : imageAvatar(profil, sexe, scene.zones, scene.course);
  const hauteurAvatar = Math.min((h - 60) * 0.8, w * 0.92 * proportion);
  // Le mot tient toujours sur la largeur (« 8 KM » est plus long que « DOS ») : ~0,68 em par lettre en Aileron.
  const tailleMot = Math.min(210, Math.max(150, w * 0.46), (w - 24) / (0.68 * Math.max(1, scene.mot.length)));

  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }} accessible accessibilityLabel={scene.libelle}>
      {/* Le fond, plus grand que la scène : il glisse sans montrer ses bords */}
      <Animated.View
        style={[
          styles.fond,
          {
            transform: [{ translateX: decalage(-0.38, -8) }, { translateY: vertical(-6) }],
          },
        ]}
      >
        {photo || scene.course ? (
          <Image
            source={photo ?? PISTE}
            blurRadius={5}
            resizeMode="cover"
            style={{
              width: w + 80,
              height: h + 80,
              transform: [{ scale: 1.08 }],
            }}
          />
        ) : (
          <Svg width={w + 80} height={h + 80}>
            <Defs>
              <RadialGradient id={`studio${id}`} cx="50%" cy="42%" rx="120%" ry="75%" fx="50%" fy="42%">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="0.58" stopColor="#E4E9F1" />
                <Stop offset="1" stopColor="#CDD6E6" />
              </RadialGradient>
            </Defs>
            <Rect width={w + 80} height={h + 80} fill={`url(#studio${id})`} />
          </Svg>
        )}
      </Animated.View>
      {/* Le bas de la scène se fond dans la couleur de la page : aucune ligne entre la scène et la séance */}
      {/* Plein avant le bord et débordant de 2 pt : sur iPhone, le bord fractionnaire laissait voir une ligne de l'image (Curtis, 08/12) */}
      <Svg width={w} height={h + 2} style={styles.voile}>
        <Defs>
          <LinearGradient id={`voile${id}`} x1="0" y1="0" x2="0" y2="1">
            {/* En haut, la date et le bonjour restent lisibles, même sur une photo sombre */}
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={photo ? 0.6 : scene.course ? 0.35 : 0} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.5" stopColor={THEME.fond} stopOpacity={0} />
            <Stop offset="0.68" stopColor={THEME.fond} stopOpacity={0.4} />
            <Stop offset="0.8" stopColor={THEME.fond} stopOpacity={0.85} />
            <Stop offset="0.88" stopColor={THEME.fond} stopOpacity={1} />
            <Stop offset="1" stopColor={THEME.fond} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h + 2} fill={`url(#voile${id})`} />
      </Svg>

      {!scene.course && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: h * 0.08,
            bottom: h * 0.1,
            left: -w * 0.2,
            right: -w * 0.2,
            transform: [{ translateX: decalage(-0.2, -4) }],
          }}
        >
          <Svg width={w * 1.4} height={h * 0.82}>
            <Defs>
              <RadialGradient id={`halo${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={scene.halo ?? HALO_NEUTRE} stopOpacity={scene.halo ? 0.42 : 0.22} />
                <Stop offset="1" stopColor={scene.halo ?? HALO_NEUTRE} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Ellipse cx={w * 0.7} cy={h * 0.41} rx={w * 0.7} ry={h * 0.41} fill={`url(#halo${id})`} />
          </Svg>
        </Animated.View>
      )}

      <Animated.View
        pointerEvents="none"
        style={[
          styles.plein,
          {
            justifyContent: 'center',
            paddingBottom: h * 0.18,
            transform: [{ translateX: decalage(-0.14, -18) }, { translateY: vertical(-10) }],
          },
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styleTitre(tailleMot),
            {
              letterSpacing: -0.05 * tailleMot,
              textAlign: 'center',
              paddingHorizontal: 12,
            },
            photo || scene.course ? styles.motPiste : { color: THEME.texte, opacity: 0.9 },
          ]}
        >
          {scene.mot}
        </Text>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.sol,
          {
            left: w * 0.19,
            width: w * 0.62,
            transform: [{ translateX: decalage(0.22, 14) }],
          },
        ]}
      >
        <Svg width={w * 0.62} height={40}>
          <Defs>
            <RadialGradient id={`sol${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#141E3C" stopOpacity={0.28} />
              <Stop offset="1" stopColor="#141E3C" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={w * 0.31} cy={20} rx={w * 0.31} ry={20} fill={`url(#sol${id})`} />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.plein,
          {
            justifyContent: 'flex-end',
            paddingBottom: 60,
            // Pas de rotation 3D : sur iPhone, la moitié du plan passait derrière le fond (avatar coupé en deux, vu le 08/12).
            transform: [{ translateX: decalage(0.22, 14) }, { translateY: vertical(6) }],
          },
        ]}
      >
        <Image source={source} style={{ height: hauteurAvatar, width: hauteurAvatar / proportion }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { flex: 1, overflow: 'hidden' },
  plein: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  // S'arrête avant le bas, sous la partie pleine du voile : son bord, transformé, ne touche jamais celui de la scène.
  fond: { position: 'absolute', top: -40, left: -40, right: -40, bottom: '8%', overflow: 'hidden' },
  voile: { position: 'absolute', top: 0, left: 0 },
  motPiste: {
    color: '#FFFFFF',
    opacity: 0.92,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 10 },
    textShadowRadius: 40,
  },
  sol: { position: 'absolute', bottom: 44, height: 40 },
  choix: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  puce: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
