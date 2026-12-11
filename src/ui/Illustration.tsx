// Illustrations d'un exercice (05/12) : l'icône sur sa ligne, la grille des étapes dans sa fiche.
// Version femme ou homme selon le profil connecté, nuit ou jour selon le mode sombre de l'iPhone.
// Un exercice encore sans illustration n'affiche rien.
import { Image, StyleSheet } from 'react-native';

import { SEXE, useMoment } from '../apparence/images';
import { ILLUSTRATIONS, PROPORTION_ETAPES } from '../apparence/illustrations';
import { useEtat } from '../donnees/etat';

function useLot(numero: number | null | undefined) {
  const { profil } = useEtat();
  const moment = useMoment();
  if (numero == null) return undefined;
  return ILLUSTRATIONS[`${SEXE[profil ?? 'Curtis']}-${moment}`][numero];
}

// Pour aligner ce qui va sous la ligne d'un exercice (repos, variantes) sur son nom.
export function aUneIcone(numero: number | null | undefined): boolean {
  return numero != null && Object.values(ILLUSTRATIONS).some((lot) => lot[numero] !== undefined);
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
  icone: { borderRadius: 10 },
  etapes: { borderRadius: 18 },
});
