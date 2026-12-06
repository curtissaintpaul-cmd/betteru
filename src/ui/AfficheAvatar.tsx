// L'avatar d'Aujourd'hui (maquette « widgets » validée par Curtis le 06/12) : l'avatar détouré au centre,
// sans décor, qui s'efface vers le bas sous les widgets, avec un point sur la zone que la séance travaille
// et une étiquette « Aujourd'hui tu travailles ». Posé en position absolue derrière les widgets.
import { Image, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AFFICHES } from '../apparence/affiches';
import { useMoment, type Profil } from '../apparence/images';
import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { NOM_ZONE, type Zone } from '../regles/zones';
import { Masque } from './Masque';
import { Verre } from './Verre';

// La lueur des muscles travaillés sur les illustrations : menthe la nuit, orange le jour.
const LUEUR = { nuit: '#7DFFB2', jour: '#FF6A2B' } as const;
const ETIQUETTE = { largeur: 236, marge: 16 };

// libelle : « Aujourd’hui tu travailles », « Aujourd’hui tu cours », « Demain tu travailles »…
export function AfficheAvatar({ profil, zones, libelle, haut, hauteur }: { profil: Profil; zones: readonly Zone[]; libelle: string; haut: number; hauteur: number }) {
  const ecran = useWindowDimensions();
  const lueur = LUEUR[useMoment()];
  const affiche = AFFICHES[profil];
  const largeur = hauteur / affiche.proportion;
  const gauche = (ecran.width - largeur) / 2;

  // Le point : la zone la plus travaillée, en coordonnées de l'écran. Seulement dans le haut de l'avatar
  // (épaules, dos, bras…) : les jambes sont sous les widgets, on ne pointe pas ce qu'on ne voit pas.
  const repere = zones[0] && affiche.reperes[zones[0]];
  const point = repere && repere[1] < 0.45 ? { x: gauche + repere[0] * largeur, y: haut + repere[1] * hauteur } : null;
  // L'étiquette sous le point, décalée vers la gauche, sans jamais sortir de l'écran ; sans point (jambes),
  // seule, à hauteur de la poitrine, dans la partie toujours visible.
  const etiquette = zones.length > 0 && {
    x: point
      ? Math.min(Math.max(point.x - ETIQUETTE.largeur * 0.75, ETIQUETTE.marge), ecran.width - ETIQUETTE.largeur - ETIQUETTE.marge)
      : ETIQUETTE.marge,
    y: point ? point.y + 48 : haut + hauteur * 0.24,
  };
  // Le trait relie le point au haut de l'étiquette.
  const trait = point && etiquette && (() => {
    const ax = etiquette.x + ETIQUETTE.largeur * 0.6;
    const ay = etiquette.y;
    const dx = ax - point.x;
    const dy = ay - point.y;
    const longueur = Math.hypot(dx, dy);
    return { longueur, angle: Math.atan2(dy, dx), cx: (ax + point.x) / 2, cy: (ay + point.y) / 2 };
  })();

  const image = <Image source={affiche.source} style={{ width: largeur, height: hauteur }} />;

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessible
      accessibilityLabel={zones.length ? `Ton avatar. ${libelle} : ${zones.map((z) => NOM_ZONE[z]).join(', ')}` : 'Ton avatar'}
    >
      <View style={{ position: 'absolute', left: gauche, top: haut, width: largeur, height: hauteur }}>
        {/* Le pochoir n'existe pas sur le web (banc d'essai) : l'avatar y est montré sans fondu. */}
        {Platform.OS === 'web' ? (
          image
        ) : (
          <Masque
            style={{ width: largeur, height: hauteur }}
            maskElement={
              <Svg width={largeur} height={hauteur}>
                <Defs>
                  <LinearGradient id="fonduAvatar" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0.6" stopColor="#000" stopOpacity="1" />
                    <Stop offset="0.9" stopColor="#000" stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect width={largeur} height={hauteur} fill="url(#fonduAvatar)" />
              </Svg>
            }
          >
            {image}
          </Masque>
        )}
      </View>

      {trait && (
        <View
          style={[styles.trait, { backgroundColor: lueur, width: trait.longueur, left: trait.cx - trait.longueur / 2, top: trait.cy, transform: [{ rotate: `${trait.angle}rad` }] }]}
        />
      )}
      {point && (
        <View style={[styles.halo, { left: point.x - 13, top: point.y - 13, backgroundColor: `${lueur}59` }]}>
          <View style={[styles.point, { backgroundColor: lueur }]} />
        </View>
      )}
      {etiquette && (
        <View style={{ position: 'absolute', left: etiquette.x, top: etiquette.y, width: ETIQUETTE.largeur }}>
          <Verre theme={THEME} rayon={14} style={styles.etiquette}>
            <Text style={[styleTexte(11, true), styles.capitale, { color: THEME.texteDoux }]}>{libelle}</Text>
            <Text style={[styleTexte(15, true), { color: THEME.texte }]} numberOfLines={1}>
              {zones.map((z, i) => (i ? NOM_ZONE[z].toLowerCase() : NOM_ZONE[z])).join(' · ')}
            </Text>
          </Verre>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  trait: { position: 'absolute', height: 1.5 },
  halo: { position: 'absolute', width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  point: { width: 14, height: 14, borderRadius: 7 },
  etiquette: { paddingHorizontal: 13, paddingVertical: 9 },
  capitale: { textTransform: 'uppercase', letterSpacing: 1.4 },
});
