// Les polices libres de droits du PRD, chargées dans Expo Go.
// Aileron et Nacelle viennent de dotcolon.net (fichiers dans assets/polices, voir SOURCES.txt) ;
// les quatre autres viennent de Google Fonts.
import { useFonts } from 'expo-font';
import { Figtree_400Regular, Figtree_600SemiBold, Figtree_800ExtraBold } from '@expo-google-fonts/figtree';
import { LeagueGothic_400Regular } from '@expo-google-fonts/league-gothic';
import { Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Outfit_400Regular, Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import type { TextStyle } from 'react-native';

export type PoliceTitre = {
  id: string;
  nom: string;
  famille: string;
  majuscules: boolean; // League Gothic est étroite : elle se lit mieux en capitales
  echelle: number; // une police étroite doit être plus grande pour peser autant
};

export type PoliceTexte = { id: string; nom: string; normal: string; fort: string };

export const POLICES_TITRE: readonly PoliceTitre[] = [
  { id: 'aileron', nom: 'Aileron', famille: 'Aileron-Heavy', majuscules: false, echelle: 1 },
  { id: 'nacelle', nom: 'Nacelle', famille: 'Nacelle-Heavy', majuscules: false, echelle: 1 },
  { id: 'league', nom: 'League Gothic', famille: 'LeagueGothic_400Regular', majuscules: true, echelle: 1.3 },
  { id: 'outfit', nom: 'Outfit', famille: 'Outfit_700Bold', majuscules: false, echelle: 1 },
  { id: 'manrope', nom: 'Manrope', famille: 'Manrope_800ExtraBold', majuscules: false, echelle: 1 },
  { id: 'figtree', nom: 'Figtree', famille: 'Figtree_800ExtraBold', majuscules: false, echelle: 1 },
];

export const POLICES_TEXTE: readonly PoliceTexte[] = [
  { id: 'aileron', nom: 'Aileron', normal: 'Aileron-Regular', fort: 'Aileron-SemiBold' },
  { id: 'nacelle', nom: 'Nacelle', normal: 'Nacelle-Regular', fort: 'Nacelle-SemiBold' },
  { id: 'manrope', nom: 'Manrope', normal: 'Manrope_500Medium', fort: 'Manrope_700Bold' },
  { id: 'figtree', nom: 'Figtree', normal: 'Figtree_400Regular', fort: 'Figtree_600SemiBold' },
  { id: 'outfit', nom: 'Outfit', normal: 'Outfit_400Regular', fort: 'Outfit_600SemiBold' },
];

export function useChargerPolices(): boolean {
  const [chargees] = useFonts({
    'Aileron-Regular': require('../../assets/polices/Aileron-Regular.otf'),
    'Aileron-SemiBold': require('../../assets/polices/Aileron-SemiBold.otf'),
    'Aileron-Heavy': require('../../assets/polices/Aileron-Heavy.otf'),
    'Nacelle-Regular': require('../../assets/polices/Nacelle-Regular.otf'),
    'Nacelle-SemiBold': require('../../assets/polices/Nacelle-SemiBold.otf'),
    'Nacelle-Heavy': require('../../assets/polices/Nacelle-Heavy.otf'),
    Figtree_400Regular,
    Figtree_600SemiBold,
    Figtree_800ExtraBold,
    LeagueGothic_400Regular,
    Manrope_500Medium,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    Outfit_400Regular,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });
  return chargees;
}

// Grand texte : interlettrage resserré et interligne serré, qui grandissent avec la taille.
export function styleTitre(police: PoliceTitre, taille: number): TextStyle {
  const tailleReelle = Math.round(taille * police.echelle);
  return {
    fontFamily: police.famille,
    fontSize: tailleReelle,
    lineHeight: Math.round(tailleReelle * 1.08),
    letterSpacing: police.majuscules ? 0.4 : -0.025 * tailleReelle,
    textTransform: police.majuscules ? 'uppercase' : 'none',
  };
}

export function styleTexte(police: PoliceTexte, taille: number, fort = false): TextStyle {
  return {
    fontFamily: fort ? police.fort : police.normal,
    fontSize: taille,
    lineHeight: Math.round(taille * 1.4),
  };
}
