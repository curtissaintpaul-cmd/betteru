// Liseré sur le bord d'une vitre : la lumière blanche qui en accroche la tranche (écran d'accueil).
//
// Principe : un grand dégradé, découpé par un « pochoir » qui ne laisse voir que le bord (MaskedView).
import { memo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Masque } from './Masque';

type Teinte = readonly [couleur: string, opacite: number];

const BLANC_FORT: Teinte = ['#FFFFFF', 1];
const BLANC_LEGER: Teinte = ['#FFFFFF', 0.25];
const BLANC_DISCRET: Teinte = ['#FFFFFF', 0.12];

// Le motif se répète sur toute la hauteur du dégradé.
const TEINTES = [BLANC_FORT, BLANC_LEGER, BLANC_DISCRET, BLANC_DISCRET, BLANC_LEGER];
const TOTAL = TEINTES.length * 3;

const LARGEUR = 700;
const HAUTEUR = 2600;
const DEPART = -900; // la partie du dégradé qu'on voit au bord

// Le dégradé est dessiné 10 fois plus petit, puis agrandi (22/12). En taille réelle, l'iPhone gardait une
// image de 2100 × 7800 pixels par carte, jusqu'à 65 Mo chacune, presque toute cachée par le pochoir ;
// agrandi, 0,7 Mo. Un dégradé n'a pas de détail à perdre : à l'œil, c'est le même.
const REDUCTION = 10;

const Degrade = memo(function Degrade() {
  return (
    // L'agrandissement est posé sur une vue autour, pas sur le dessin : Svg applique « transform » à sa façon.
    <View style={styles.agrandi}>
      <Svg width={LARGEUR / REDUCTION} height={HAUTEUR / REDUCTION} viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}>
        <Defs>
          <LinearGradient id="bord-reflet" x1="0" y1="0" x2="0.45" y2="1">
            {Array.from({ length: TOTAL + 1 }, (_, index) => {
              const [couleur, opacite] = TEINTES[index % TEINTES.length];
              return <Stop key={index} offset={index / TOTAL} stopColor={couleur} stopOpacity={opacite} />;
            })}
          </LinearGradient>
        </Defs>
        <Rect width={LARGEUR} height={HAUTEUR} fill="url(#bord-reflet)" />
      </Svg>
    </View>
  );
});

type Props = {
  forme: ViewStyle; // les arrondis de la surface
  epaisseur?: number;
  bordBas?: boolean; // faux pour un panneau collé au bas de l'écran
};

export function ContourIrise({ forme, epaisseur = 1.5, bordBas = true }: Props) {
  return (
    <Masque
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      // En CSS : toute la vitre, moins son intérieur = il ne reste que le bord.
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
      <View style={{ position: 'absolute', top: DEPART, left: -120 }}>
        <Degrade />
      </View>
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
