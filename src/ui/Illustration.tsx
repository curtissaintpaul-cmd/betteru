// Illustrations d'un exercice (05/12) : l'icône sur sa ligne, la grille des étapes dans sa fiche.
// Version femme ou homme selon le profil connecté, nuit ou jour selon le mode sombre de l'iPhone.
// Un exercice encore sans illustration n'affiche rien.
import { Image, StyleSheet, Text, View } from 'react-native';

import { useMoment } from '../apparence/images';
import { ILLUSTRATIONS, PROPORTION_ETAPES } from '../apparence/illustrations';
import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { Icone } from './Icone';

function useLot(numero: number | null | undefined) {
  const { moi } = useEtat();
  const moment = useMoment();
  if (numero == null) return undefined;
  return ILLUSTRATIONS[`${moi?.sexe ?? 'homme'}-${moment}`][numero];
}

// La vignette d'un exercice dans la page de la séance : toujours la version claire, comme tout cet écran (refonte du 22/12).
// Sans illustration, son nom.
export function Vignette({ numero, nom, largeur = 74, hauteur = 92, rayon = 18 }: { numero: number | null; nom: string; largeur?: number; hauteur?: number; rayon?: number }) {
  const { moi } = useEtat();
  const image = numero === null ? undefined : ILLUSTRATIONS[`${moi?.sexe ?? 'homme'}-jour`][numero]?.icone;
  const taille = { width: largeur, height: hauteur, borderRadius: rayon };
  // Dans un rond, l'image (4 sur 5) se cale en haut : on garde la tête, on coupe les pieds.
  if (image) {
    return (
      <View style={[styles.coupe, taille]}>
        <Image source={image} style={{ width: largeur, height: Math.max(hauteur, largeur * 1.25) }} accessibilityIgnoresInvertColors />
      </View>
    );
  }
  return (
    <View style={[styles.sansImage, taille]}>
      {nom ? (
        <Text numberOfLines={5} adjustsFontSizeToFit minimumFontScale={0.7} style={[styleTexte(12, true), { color: THEME.texte }]}>{nom}</Text>
      ) : (
        <Icone nom="barbell" couleur={THEME.texte} taille={24} />
      )}
    </View>
  );
}

export function IconeExercice({ numero, largeur = 44 }: { numero: number | null | undefined; largeur?: number }) {
  const lot = useLot(numero);
  if (!lot) return null;
  return <Image source={lot.icone} style={[styles.icone, { width: largeur, height: largeur * 1.25 }]} accessibilityIgnoresInvertColors />;
}

export function EtapesExercice({ numero, largeur }: { numero: number; largeur: number }) {
  const lot = useLot(numero);
  if (!lot || largeur <= 0) return null;
  return (
    <Image
      source={lot.etapes}
      style={[styles.etapes, { width: largeur, height: largeur * PROPORTION_ETAPES[numero] }]}
      accessibilityLabel="Les étapes du mouvement, en images"
      accessibilityIgnoresInvertColors
    />
  );
}

const styles = StyleSheet.create({
  coupe: { overflow: 'hidden' },
  icone: { borderRadius: 10 },
  etapes: { borderRadius: 18 },
  sansImage: { padding: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#DFE8F7' },
});
