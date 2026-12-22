// Liseré sur le bord d'une surface en verre, comme la lumière qui accroche la tranche
// d'une vitre. Trois variantes à comparer dans les maquettes :
// - « normal » : un filet blanc fin et fixe (géré directement par Verre) ;
// - « reflet » : la lumière blanche glisse le long du bord quand on fait défiler ;
// - « irise » : pareil, avec un seul éclat de couleur pastel, peu visible.
//
// Principe : un grand dégradé, découpé par un « pochoir » qui ne laisse voir que le bord
// de la carte (MaskedView). Le dégradé bouge moins vite que la page : les reflets glissent.
import { memo } from 'react';
import { Animated, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useDefilement, useMouvementReduit } from './Defilement';
import { Masque } from './Masque';

export type StyleBord = 'normal' | 'reflet' | 'irise';
type Variante = Exclude<StyleBord, 'normal'>;

type Teinte = readonly [couleur: string, opacite: number];

const BLANC_FORT: Teinte = ['#FFFFFF', 1];
const BLANC_LEGER: Teinte = ['#FFFFFF', 0.25];
const BLANC_DISCRET: Teinte = ['#FFFFFF', 0.12];

// Chaque motif se répète sur toute la hauteur du dégradé.
const MOTIFS: Record<Variante, { teintes: readonly Teinte[]; repetitions: number }> = {
  reflet: { teintes: [BLANC_FORT, BLANC_LEGER, BLANC_DISCRET, BLANC_DISCRET, BLANC_LEGER], repetitions: 3 },
  irise: {
    teintes: [
      BLANC_FORT,
      BLANC_LEGER,
      ['#FFC4A3', 0.6],
      ['#D7C2FF', 0.6],
      ['#B5DBFF', 0.6],
      BLANC_LEGER,
      BLANC_DISCRET,
      BLANC_DISCRET,
    ],
    repetitions: 2,
  },
};

const LARGEUR = 700;
const HAUTEUR = 2600;
const DEPART = -900; // le dégradé commence au-dessus de la carte pour la couvrir pendant tout le défilement

// Le dégradé est dessiné 10 fois plus petit, puis agrandi (22/12). En taille réelle, l'iPhone gardait une
// image de 2100 × 7800 pixels par carte, jusqu'à 65 Mo chacune, presque toute cachée par le pochoir ;
// agrandi, 0,7 Mo. Un dégradé n'a pas de détail à perdre : à l'œil, c'est le même.
const REDUCTION = 10;

const Degrade = memo(function Degrade({ variante }: { variante: Variante }) {
  const { teintes, repetitions } = MOTIFS[variante];
  const total = teintes.length * repetitions;
  return (
    // L'agrandissement est posé sur une vue autour, pas sur le dessin : Svg applique « transform » à sa façon.
    <View style={styles.agrandi}>
      <Svg width={LARGEUR / REDUCTION} height={HAUTEUR / REDUCTION} viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}>
        <Defs>
          <LinearGradient id={`bord-${variante}`} x1="0" y1="0" x2="0.45" y2="1">
            {Array.from({ length: total + 1 }, (_, index) => {
              const [couleur, opacite] = teintes[index % teintes.length];
              return <Stop key={index} offset={index / total} stopColor={couleur} stopOpacity={opacite} />;
            })}
          </LinearGradient>
        </Defs>
        <Rect width={LARGEUR} height={HAUTEUR} fill={`url(#bord-${variante})`} />
      </Svg>
    </View>
  );
});

type Props = {
  variante: Variante;
  forme: ViewStyle; // les arrondis de la surface
  epaisseur?: number;
  bordBas?: boolean; // faux pour un panneau collé au bas de l'écran
  suitLeDefilement?: boolean;
};

export function ContourIrise({ variante, forme, epaisseur = 1.5, bordBas = true, suitLeDefilement = true }: Props) {
  const defilement = useDefilement();
  const mouvementReduit = useMouvementReduit();

  // Pour 100 points de défilement, les reflets glissent de 60 points le long du bord.
  // Sur le web, ils restent fixes : redécouper chaque carte à chaque image ferait saccader le défilement.
  const translateY =
    suitLeDefilement && !mouvementReduit && Platform.OS !== 'web'
      ? defilement.interpolate({ inputRange: [-300, 1500], outputRange: [180, -900], extrapolate: 'clamp' })
      : 0;

  return (
    <Masque
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      // En CSS : toute la carte, moins son intérieur = il ne reste que le bord.
      masqueWeb={{
        ...(forme as Record<string, number>),
        overflow: 'hidden',
        padding: epaisseur,
        paddingBottom: bordBas ? epaisseur : 0,
        maskImage: 'linear-gradient(#000 0 0), linear-gradient(#000 0 0)',
        maskClip: 'content-box, border-box',
        maskComposite: 'exclude',
      }}
      maskElement={
        <View
          style={[
            StyleSheet.absoluteFill,
            forme,
            { borderWidth: epaisseur, borderBottomWidth: bordBas ? epaisseur : 0, borderColor: '#000' },
          ]}
        />
      }
    >
      <Animated.View style={{ position: 'absolute', top: DEPART, left: -120, transform: [{ translateY }] }}>
        <Degrade variante={variante} />
      </Animated.View>
    </Masque>
  );
}

const styles = StyleSheet.create({
  agrandi: {
    width: LARGEUR / REDUCTION,
    height: HAUTEUR / REDUCTION,
    transform: [{ scale: REDUCTION }],
    transformOrigin: 'top left',
  },
});
