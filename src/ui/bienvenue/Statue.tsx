// La scène du parcours d'accueil (V4) : un socle éclairé, et dessus l'avatar en statue.
// Grise au départ, la couleur monte des pieds à chaque réponse (h, de 0 à 100), les records
// allument leur muscle en menthe, et la signature du pacte l'éveille (éclat menthe, respiration).
//
// Le gris est fabriqué à l'avance (assets/images/bienvenue/*-gris.webp, 1520 px de haut pour rester net sur iPhone) : l'iPhone ne sait pas
// désaturer une image à l'affichage. La couleur et la lumière passent par des pochoirs SVG en dégradé
// (Degrade) : bord lisse, et même rendu sur iPhone et sur le web. La lumière est une silhouette menthe
// fabriquée à l'avance (*-menthe.webp).
import { useEffect, useId, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, Ellipse, Image as SvgImage, LinearGradient, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Reponses, ZoneCorps } from '../../regles/onboarding';
import { avatar } from '../../regles/onboarding';

export const MENTHE = '#7DFFB2';
// Les fichiers sont déclarés ici et pas dans l'écran : sur Snack, les écrans changent de dossier.
export const ICONE_APP = require('../../../assets/images/bienvenue/icone.webp');
// Films d'éveil, par avatar (sans film : éveil en code).
// Retiré le 11/12 à tort : Curtis tient à cet éveil et à son son. shortcut: un seul film (femme-muscu),
// les trois autres avatars s'éveillent en code ; tourner leur film quand on voudra le même effet partout.
export const FILMS: Partial<Record<string, number>> = { 'femme-muscu': require('../../../assets/images/bienvenue/eveil-femme-muscu.mp4') };

const IMAGES = {
  'homme-muscu': { vif: require('../../../assets/images/bienvenue/homme-muscu.webp'), gris: require('../../../assets/images/bienvenue/homme-muscu-gris.webp'), menthe: require('../../../assets/images/bienvenue/homme-muscu-menthe.webp'), ratio: 201 / 760 },
  'femme-muscu': { vif: require('../../../assets/images/bienvenue/femme-muscu.webp'), gris: require('../../../assets/images/bienvenue/femme-muscu-gris.webp'), menthe: require('../../../assets/images/bienvenue/femme-muscu-menthe.webp'), ratio: 189 / 760 },
  'homme-course': { vif: require('../../../assets/images/bienvenue/homme-course.webp'), gris: require('../../../assets/images/bienvenue/homme-course-gris.webp'), menthe: require('../../../assets/images/bienvenue/homme-course-menthe.webp'), ratio: 405 / 760 },
  'femme-course': { vif: require('../../../assets/images/bienvenue/femme-course.webp'), gris: require('../../../assets/images/bienvenue/femme-course-gris.webp'), menthe: require('../../../assets/images/bienvenue/femme-course-menthe.webp'), ratio: 363 / 760 },
} as const;
export type CleAvatar = keyof typeof IMAGES;
const FANTOMES = {
  homme: { src: require('../../../assets/images/bienvenue/homme-muscu-fantome.webp'), gris: IMAGES['homme-muscu'].gris, ratio: IMAGES['homme-muscu'].ratio },
  femme: { src: require('../../../assets/images/bienvenue/femme-muscu-fantome.webp'), gris: IMAGES['femme-muscu'].gris, ratio: IMAGES['femme-muscu'].ratio },
};

// Le mannequin « neutre » est encore l'homme muscu (reste connu du 09/12).
export function cleAvatar(r: Reponses): CleAvatar {
  const a = avatar(r);
  return `${a.corps === 'femme' ? 'femme' : 'homme'}-${a.tenue}`;
}

// Zones du corps en % de l'image : [x, y, rayon x, rayon y].
const ZONES_CORPS: Record<ZoneCorps, [number, number, number, number]> = { jambes: [50, 70, 34, 20], bras: [50, 38, 50, 11], epaules: [50, 19, 44, 7], coeur: [50, 28, 16, 7] };
// En part de la hauteur : le fondu gris → couleur, et la bande de lumière qui le suit.
const FONDU = 0.07;
const HALO = 0.12;
const COURBE_MONTEE = Easing.bezier(0.22, 0.8, 0.24, 1);

export function useMouvementReduit(): boolean {
  const [reduit, setReduit] = useState(false);
  useEffect(() => {
    if (typeof AccessibilityInfo.isReduceMotionEnabled !== 'function') return;
    AccessibilityInfo.isReduceMotionEnabled().then(setReduit);
    const abonnement = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduit);
    return () => abonnement.remove();
  }, []);
  return reduit;
}

// La scène : halo blanc, socle, la figure posée dessus, et la bulle de la dernière réponse.
export function Scene({ children, bulle, style }: { children: ReactNode; bulle?: ReactNode; style?: object }) {
  return (
    <View style={[styles.scene, style]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="halo" cx="0.5" cy="0.5" rx="0.75" ry="0.6" gradientUnits="objectBoundingBox">
            <Stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <Stop offset="0.45" stopColor="#fff" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#fff" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#halo)" />
      </Svg>
      <View style={styles.socle} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="socle" cx="0.5" cy="0.5" rx="0.5" ry="0.5" gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor="#141E3C" stopOpacity="0.2" />
              <Stop offset="0.6" stopColor="#141E3C" stopOpacity="0.06" />
              <Stop offset="1" stopColor="#141E3C" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill="url(#socle)" />
        </Svg>
      </View>
      <View style={[styles.perso, bulle ? { paddingTop: 50 } : null]} pointerEvents="none">
        {children}
      </View>
      {bulle}
    </View>
  );
}

// Mesure la place disponible pour poser une figure de proportion `ratio` (largeur / hauteur).
function useCadre(ratio: number) {
  const [cadre, setCadre] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    const { width, height } = e.nativeEvent.layout;
    if (!cadre || cadre.w !== width || cadre.h !== height) setCadre({ w: width, h: height });
  };
  const h = cadre ? Math.min(cadre.h, cadre.w / ratio) : 0;
  return { onLayout, h, w: h * ratio };
}

// Pas d'ombre portée sur les figures : sur iPhone, l'image coupe l'ombre à ses bords et dessine un
// rectangle autour de la statue. Le socle suffit à la poser.

// L'homme et la femme ensemble, tant qu'on ne sait pas qui on accueille (fantômes ou en pierre).
export function DuoFigures({ fantome }: { fantome: boolean }) {
  // En CSS, la femme recule de 9 % de la largeur du duo : largeur = (homme + femme) / 1,09.
  const cadre = useCadre((FANTOMES.homme.ratio + FANTOMES.femme.ratio * 0.96) / 1.09);
  const chevauche = (-0.09 * cadre.h * (FANTOMES.homme.ratio + FANTOMES.femme.ratio * 0.96)) / 1.09;
  return (
    <View style={styles.remplir} onLayout={cadre.onLayout}>
      {cadre.h > 0 && (
        <View style={[styles.duo, fantome && { opacity: 0.3 }]}>
          <Image source={fantome ? FANTOMES.homme.src : FANTOMES.homme.gris} style={[{ height: cadre.h, width: cadre.h * FANTOMES.homme.ratio }]} />
          <Image
            source={fantome ? FANTOMES.femme.src : FANTOMES.femme.gris}
            style={{ height: cadre.h * 0.96, width: cadre.h * 0.96 * FANTOMES.femme.ratio, marginLeft: chevauche }}
          />
        </View>
      )}
    </View>
  );
}

// Un seul fantôme, une fois le sexe connu et avant le choix du sport.
export function Fantome({ femme }: { femme: boolean }) {
  const f = femme ? FANTOMES.femme : FANTOMES.homme;
  const cadre = useCadre(f.ratio);
  return (
    <View style={styles.remplir} onLayout={cadre.onLayout}>
      {cadre.h > 0 && <Image source={f.src} style={{ height: cadre.h, width: cadre.w, opacity: 0.3 }} />}
    </View>
  );
}

type PropsStatue = {
  cle: CleAvatar;
  h: Animated.Value; // 0 à 100 : hauteur de la couleur
  cible?: ZoneCorps | null; // le muscle mesuré maintenant : une lueur douce qui pulse
  reveil?: boolean; // l'éveil : le gris s'efface, éclat menthe, respiration
  sansEclat?: boolean; // déjà éveillée (pas d'éclat)
  apparait?: boolean; // première apparition : sort d'un flou lumineux
};

export function Statue({ cle, h, cible = null, reveil = false, sansEclat = false, apparait = false }: PropsStatue) {
  const img = IMAGES[cle];
  const cadre = useCadre(img.ratio);
  const reduit = useMouvementReduit();
  const [gris] = useState(() => new Animated.Value(reveil ? 0 : 1));
  const [eclat] = useState(() => new Animated.Value(0));
  const [souffle] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(1));
  const [entree] = useState(() => new Animated.Value(apparait ? 0 : 1));
  // La hauteur en nombre, pour les pochoirs SVG (h est piloté en JS, voir monter()).
  const [niveau, setNiveau] = useState(() => (h as unknown as { __getValue(): number }).__getValue());
  useEffect(() => {
    const id = h.addListener(({ value }) => setNiveau(value));
    return () => h.removeListener(id);
  }, [h]);

  useEffect(() => {
    if (!apparait) return;
    Animated.timing(entree, { toValue: 1, duration: reduit ? 0 : 1600, delay: reduit ? 0 : 150, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: true }).start();
  }, [apparait, entree, reduit]);

  useEffect(() => {
    if (!reveil) return;
    Animated.timing(gris, { toValue: 0, duration: reduit ? 0 : 1000, useNativeDriver: true }).start();
    if (reduit) return;
    if (!sansEclat) {
      Animated.sequence([
        Animated.timing(eclat, { toValue: 0.35, duration: 270, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(eclat, { toValue: 0, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
    }
    const boucle = Animated.loop(Animated.sequence([
      Animated.timing(souffle, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(souffle, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const t = setTimeout(() => boucle.start(), sansEclat ? 0 : 1300);
    return () => { clearTimeout(t); boucle.stop(); };
  }, [reveil, sansEclat, gris, eclat, souffle, reduit]);

  useEffect(() => {
    pulse.setValue(1);
    if (!cible || reduit) return;
    const boucle = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.25, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    boucle.start();
    return () => boucle.stop();
  }, [cible, pulse, reduit]);

  const H = cadre.h, W = cadre.w;
  // Le bord de la couleur, en px depuis le haut : de sous les pieds (h = 0) à au-dessus de la tête (h = 100).
  const bord = H * (1 + FONDU / 2) - (niveau / 100) * H * (1 + FONDU);
  const f = (FONDU * H) / 2, l = (HALO * H) / 2;
  const zone = cible ? ZONES_CORPS[cible] : null;
  return (
    <View style={styles.remplir} onLayout={cadre.onLayout}>
      {H > 0 && (
        <Animated.View
          style={{
            width: W,
            height: H,
            transformOrigin: 'bottom',
            opacity: entree,
            transform: [
              { translateY: Animated.add(souffle.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }), entree.interpolate({ inputRange: [0, 1], outputRange: [10, 0] })) },
              { scale: Animated.multiply(souffle.interpolate({ inputRange: [0, 1], outputRange: [1, 1.012] }), entree.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] })) },
            ],
          }}
        >
          <Animated.Image source={img.gris} style={[StyleSheet.absoluteFill, { width: W, height: H, opacity: gris }]} />
          {niveau > 0 && <Degrade src={img.vif} arrets={[[bord - f, 0], [bord + f, 1]]} W={W} H={H} />}
          {/* La lumière au bord de la couleur : une bande menthe douce, seulement sur la silhouette */}
          {niveau > 0 && niveau < 100 && (
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: gris }]} pointerEvents="none">
              <Degrade src={img.menthe} arrets={[[bord - l, 0], [bord, 0.45], [bord + l, 0]]} W={W} H={H} />
            </Animated.View>
          )}
          {zone && (
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: pulse }]} pointerEvents="none">
              <Degrade src={img.menthe} arrets={[[(zone[1] - zone[3]) / 100 * H, 0], [zone[1] / 100 * H, 0.28], [(zone[1] + zone[3]) / 100 * H, 0]]} W={W} H={H} />
            </Animated.View>
          )}
          {/* L'éclat de l'éveil : un voile menthe léger sur la silhouette, un instant (à 0,9 sur iPhone, mannequin vert fluo) */}
          <Animated.Image source={img.vif} style={[StyleSheet.absoluteFill, { width: W, height: H, tintColor: MENTHE, opacity: eclat }]} />
        </Animated.View>
      )}
    </View>
  );
}

// Une image W × H vue à travers un dégradé vertical. `arrets` : [y en px depuis le haut, opacité], dans l'ordre.
function Degrade({ src, arrets, W, H }: { src: ImageSourcePropType; arrets: [number, number][]; W: number; H: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={`d${id}`} x1="0" y1="0" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          {arrets.map(([y, a], i) => <Stop key={i} offset={Math.min(1, Math.max(0, y / H))} stopColor="#fff" stopOpacity={a} />)}
        </LinearGradient>
        <Mask id={`m${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          <Rect x="0" y="0" width={W} height={H} fill={`url(#d${id})`} />
        </Mask>
      </Defs>
      <SvgImage href={src} x="0" y="0" width={W} height={H} mask={`url(#m${id})`} />
    </Svg>
  );
}

// Anime une valeur avec la courbe de montée de la statue.
export function monter(v: Animated.Value, vers: number, duree = 1300) {
  // Pilotée en JS, pas en natif : une statue qui apparaît pendant la montée lit ainsi la bonne hauteur.
  Animated.timing(v, { toValue: vers, duration: duree, easing: COURBE_MONTEE, useNativeDriver: false }).start();
}

export type SourceImage = ImageSourcePropType;

const styles = StyleSheet.create({
  scene: { flex: 1, minHeight: 150, overflow: 'hidden' },
  socle: { position: 'absolute', alignSelf: 'center', bottom: 12, width: '62%', maxWidth: 240, height: 30 },
  perso: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, paddingTop: 10, paddingBottom: 26 },
  remplir: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  duo: { flexDirection: 'row', alignItems: 'flex-end' },
});
