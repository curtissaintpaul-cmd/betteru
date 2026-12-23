// Illustrations d'un exercice (05/12) : sa vignette, et la grille de ses étapes dans sa fiche.
// Version femme ou homme selon le profil connecté, claire le jour, noire la nuit.
import { Image, StyleSheet, Text, View } from 'react-native';

import { ILLUSTRATIONS, PROPORTION_ETAPES } from '../apparence/illustrations';
import { styleTexte } from '../apparence/polices';
import { SANS_IMAGE, THEME, useNuit } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { Icone } from './Icone';

function useIllustrations() {
  const { moi } = useEtat();
  return ILLUSTRATIONS[`${moi?.sexe ?? 'homme'}-${useNuit() ? 'nuit' : 'jour'}`];
}

// La vignette d'un exercice. Sans illustration, son nom.
export function Vignette({ numero, nom, largeur = 74, hauteur = 92, rayon = 18 }: { numero: number | null; nom: string; largeur?: number; hauteur?: number; rayon?: number }) {
  const illustrations = useIllustrations();
  const image = numero === null ? undefined : illustrations[numero]?.icone;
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

export function EtapesExercice({ numero, largeur }: { numero: number; largeur: number }) {
  const lot = useIllustrations()[numero];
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
  etapes: { borderRadius: 18 },
  sansImage: { padding: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: SANS_IMAGE },
});
