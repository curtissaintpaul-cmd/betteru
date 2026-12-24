// L'équipe en pied, devant son nom en géant : le haut de l'onglet Équipe, et une ou deux personnes sur leur page ou sur
// « Écrire » (maquette validée le 23/12). Le nom se remplit de menthe avec l'objectif de la semaine. Chacun porte la tenue
// de son portrait ; les jambes se fondent dans le fond de l'app.
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { largeurMot } from '../apparence/capitales';
import { SILHOUETTES, type Portrait } from '../apparence/images';
import { styleTitre } from '../apparence/polices';
import { encre, MENTHE, THEME, useNuit } from '../apparence/themes';
import { placer } from '../regles/equipe';
import { useMouvementReduit } from './Defilement';
import { Fondu } from './Fondu';
import { arrivee } from './mouvement';
import { Touchable } from './Touchable';
import { useLargeur } from './tuto/repere';

const HAUTEUR = 442; // du haut du nom à la disparition des jambes, sur un écran de 393 de large
const SERRE = -0.05; // lettres serrées ; rendu en marge à droite, sinon l'iPhone rogne la dernière lettre
const LARGEUR = 0.64; // d'une capitale, en moyenne
const LETTRE = { haut: 0.147, bas: 0.21, corps: 0.72 }; // le vide au-dessus et au-dessous des capitales, et leur hauteur

// Selon le nombre de rangs : où tombe le haut des têtes de chaque rang (sous le haut du nom), et sa taille.
const RANGS = [
  [{ tete: 48, taille: 1 }],
  [{ tete: 172, taille: 0.744 }, { tete: 110, taille: 0.68 }],
  [{ tete: 196, taille: 0.7 }, { tete: 142, taille: 0.65 }, { tete: 92, taille: 0.61 }],
];
const A_TROIS = [{ tete: 104, taille: 0.87 }];

export type Personnage = { id: string; tenue: Portrait; libelle: string };

type Props = {
  personnes: readonly Personnage[]; // moi en premier : devant
  nom: string;
  plein?: number; // part du nom remplie de menthe, de 0 à 1
  haut: number; // le haut du nom
  bas: number; // là où les jambes ont fini de disparaître
  onPersonne?: (id: string) => void;
};

export function EquipeEnGrand({ personnes, nom, plein = 1, haut, bas, onPersonne }: Props) {
  const w = useLargeur();
  const nuit = useNuit();
  const k = Math.min(w / 393, (bas - haut) / HAUTEUR); // petit écran : tout le monde rapetisse
  const places = placer(personnes.length);
  const nombre = Math.max(0, ...places.map((p) => p.rang)) + 1;
  // La planche levée à bout de bras cacherait les visages de derrière : au fond, elle passe au-dessus des têtes.
  const leve = (p: Personnage) => Number(p.tenue === 'hyrox-femme');
  const placees = nombre > 1 ? [...personnes].sort((a, b) => leve(a) - leve(b)) : personnes;
  const rangs = personnes.length === 3 ? A_TROIS : RANGS[nombre - 1];
  const fondu = haut + (personnes.length > 3 ? 326 : 282) * k;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* La nuit, une lumière derrière eux : sans elle, les tenues sombres se perdent dans le fond */}
      {nuit && (
        <Svg pointerEvents="none" style={[styles.halo, { top: haut + 38 * k, height: 420 * k }]}>
          <Defs>
            <RadialGradient id="halo-equipe" cx="0.5" cy="0.5" rx="0.5" ry="0.5" gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor="#AAB6C8" stopOpacity={0.42} />
              <Stop offset="0.6" stopColor="#788496" stopOpacity={0.16} />
              <Stop offset="1" stopColor="#788496" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill="url(#halo-equipe)" />
        </Svg>
      )}
      <MotGeant texte={nom.toUpperCase()} plein={plein} haut={haut} />
      {/* Le rang du fond d'abord : celui de devant passe par-dessus */}
      {placees.map((p, i) => ({ p, ...places[i], i })).sort((a, b) => b.rang - a.rang).map(({ p, x, rang, i }) => {
        const s = SILHOUETTES[p.tenue];
        const { tete, taille } = rangs[rang];
        const hauteur = s.hauteur * taille * k;
        const cadre = { width: hauteur * s.ratio, height: hauteur };
        // Le rang du fond, un peu dans l'ombre : la même image en noir par-dessus (un filtre perdrait la transparence).
        const image = (
          <View style={cadre}>
            <Image source={s.source} style={cadre} />
            {rang > 0 && <Image source={s.source} style={[cadre, styles.ombre]} />}
          </View>
        );
        return (
          <Animated.View
            key={p.id}
            entering={arrivee(i)}
            pointerEvents="box-none"
            style={[styles.perso, { left: (x * w) / 393 - hauteur * s.ratio * s.axe, top: haut + (tete + (s.haut - 48) * taille) * k }]}
          >
            {onPersonne ? <Touchable libelle={p.libelle} onPress={() => onPersonne(p.id)}>{image}</Touchable> : <View accessible accessibilityRole="image" accessibilityLabel={p.libelle}>{image}</View>}
          </Animated.View>
        );
      })}
      <Fondu style={[styles.fondu, { top: fondu, height: bas - fondu }]} />
      <View pointerEvents="none" style={[styles.fondu, { top: bas - 1, bottom: 0, backgroundColor: THEME.fond }]} />
    </View>
  );
}

// Deux fois le même mot : gris, et en menthe par-dessus, découpé à la bonne hauteur.
function MotGeant({ texte, plein, haut }: { texte: string; plein: number; haut: number }) {
  const w = useLargeur();
  const reduit = useMouvementReduit();
  const taille = Math.min((172 * w) / 393, (w - 24) / largeurMot(texte, LARGEUR, SERRE));
  const boite = styleTitre(taille).lineHeight as number;
  const mot = (couleur: typeof THEME.fond) => (
    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[styleTitre(taille, true), { color: couleur, letterSpacing: SERRE * taille, paddingRight: -SERRE * taille }]}>
      {texte}
    </Text>
  );
  return (
    <View pointerEvents="none" accessible accessibilityRole="header" accessibilityLabel={texte} style={[styles.mot, { top: haut - LETTRE.haut * taille, height: boite }]}>
      <View style={styles.centre}>{mot(encre(0.1))}</View>
      <Animated.View
        style={[
          styles.menthe,
          {
            height: plein >= 1 ? boite : plein <= 0 ? 0 : (LETTRE.bas + LETTRE.corps * plein) * taille,
            transitionProperty: 'height',
            transitionDuration: reduit ? 0 : 800,
            transitionTimingFunction: cubicBezier(0.32, 0.72, 0, 1),
          },
        ]}
      >
        <View style={[styles.centre, styles.auFond, { height: boite }]}>{mot(MENTHE)}</View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  halo: { position: 'absolute', left: -40, right: -40 },
  mot: { position: 'absolute', left: 12, right: 12 },
  centre: { alignItems: 'center' },
  menthe: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  auFond: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  perso: { position: 'absolute' },
  ombre: { position: 'absolute', tintColor: '#000000', opacity: 0.14 },
  fondu: { position: 'absolute', left: 0, right: 0 },
});
