// Polices choisies par Curtis le 27/11 pour la V1 : Aileron pour les titres, Manrope pour le texte.
// Aileron vient de dotcolon.net (CC0, fichiers dans assets/polices, voir SOURCES.txt) ;
// Manrope vient de Google Fonts (OFL). Les autres polices comparées restent dans l'historique Git.
import { Manrope_500Medium, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';

const TITRE = 'Aileron-Heavy';
const TEXTE = { normal: 'Manrope_500Medium', fort: 'Manrope_700Bold' };

export function useChargerPolices(): boolean {
  const [chargees] = useFonts({
    'Aileron-Heavy': require('../../assets/polices/Aileron-Heavy.otf'),
    Manrope_500Medium,
    Manrope_700Bold,
  });
  return chargees;
}

// Grand texte : interlettrage resserré et interligne serré, qui grandissent avec la taille.
export function styleTitre(taille: number): TextStyle {
  return {
    fontFamily: TITRE,
    fontSize: taille,
    lineHeight: Math.round(taille * 1.08),
    letterSpacing: -0.025 * taille,
  };
}

export function styleTexte(taille: number, fort = false): TextStyle {
  return {
    fontFamily: fort ? TEXTE.fort : TEXTE.normal,
    fontSize: taille,
    lineHeight: Math.round(taille * 1.4),
  };
}
