// Polices choisies par Curtis le 27/11 pour la V1 : Aileron pour les titres, Manrope pour le texte.
// Aileron vient de dotcolon.net (CC0, fichiers dans assets/polices, voir SOURCES.txt) ;
// Manrope vient de Google Fonts (OFL). Les autres polices comparées restent dans l'historique Git.
import { Manrope_500Medium, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import type { TextStyle } from 'react-native';

import { ECHELLE } from './echelle';

const TITRE = 'Aileron-Heavy';
const TEXTE = { normal: 'Manrope_500Medium', fort: 'Manrope_700Bold' };

// L'app attend ses polices au plus DELAI_MAX ms : au-delà (police introuvable, réseau lent),
// elle s'affiche avec la police du système plutôt que de rester sur un écran vide.
const DELAI_MAX = 2500;

export function useChargerPolices(): boolean {
  const [chargees, erreur] = useFonts({
    'Aileron-Heavy': require('../../assets/polices/Aileron-Heavy.otf'),
    Manrope_500Medium,
    Manrope_700Bold,
  });
  const [delaiEcoule, setDelaiEcoule] = useState(false);

  useEffect(() => {
    const minuteur = setTimeout(() => setDelaiEcoule(true), DELAI_MAX);
    return () => clearTimeout(minuteur);
  }, []);

  useEffect(() => {
    if (erreur) console.warn(`Polices non chargées : ${erreur.message}`);
    else if (delaiEcoule && !chargees) console.warn('Polices toujours pas chargées après 2,5 s : police du système en attendant.');
  }, [erreur, delaiEcoule, chargees]);

  return chargees || erreur !== null || delaiEcoule;
}

// Grand texte : interlettrage resserré et interligne serré, qui grandissent avec la taille.
// `fixe` : ce texte ne suit pas le réglage de taille du téléphone (avec `allowFontScaling={false}` sur le <Text>).
export function styleTitre(taille: number, fixe = false): TextStyle {
  const e = fixe ? 1 : ECHELLE;
  return {
    fontFamily: TITRE,
    fontSize: taille * e,
    lineHeight: Math.round(taille * 1.08) * e,
    letterSpacing: -0.025 * taille * e,
  };
}

export function styleTexte(taille: number, fort = false): TextStyle {
  return {
    fontFamily: fort ? TEXTE.fort : TEXTE.normal,
    fontSize: taille * ECHELLE,
    lineHeight: Math.round(taille * 1.4) * ECHELLE,
  };
}

// Une taille écrite à la main, sans passer par les deux styles au-dessus.
export const aLEchelle = (taille: number): number => taille * ECHELLE;
