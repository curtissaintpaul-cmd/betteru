// Un jour de la semaine (refonte du 22/12). Ce qui vient et se fait seul a sa photo (en grand aujourd'hui) ; le reste
// tient en une ligne : cours coaché, repos, jour passé. Quand on déplace une séance, le jour possible s'allume en menthe
// et les autres disent pourquoi c'est non.
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { PHOTOS_SEMAINE, type DecorDeSeance } from '../apparence/affiches';
import { styleTexte, styleTitre } from '../apparence/polices';
import { JOUR, MENTHE, SUR_MENTHE, THEME, usePalette } from '../apparence/themes';
import { Icone } from './Icone';
import type { NomIcone } from './icones-tabler';
import { Touchable } from './Touchable';

export type JourVu = {
  cle: string;
  date: string; // « Aujourd’hui », « Mar. 22 », « Puis »
  titre: string;
  detail: string | null;
  decor: DecorDeSeance | null; // null : une ligne, sans photo
  grand?: boolean;
  faite?: boolean;
  icone?: NomIcone;
  bout?: string; // à droite de la ligne : « Manqué »
  efface?: boolean; // un jour passé, plus discret
  onPress?: () => void;
};

// Pendant un déplacement : ce jour peut la recevoir (et le doigt est dessus), ou non, avec la raison.
export type Accueil = { possible: boolean; vise?: boolean; raison: string | null };

type Props = { jour: JourVu; sexe: 'homme' | 'femme'; accueil?: Accueil };

const HAUT = 218; // la grande carte ; les autres montrent le haut de la même photo
const LARGE = 236;

// Le titre de la grande carte tient à côté de la photo, en 4 lignes : le mot le plus long décide de la taille (~0,57 em
// par lettre), et la longueur entière pour les titres des programmes de base (« Corps entier : soulevé de terre et tractions »).
const tailleTitre = (titre: string) => Math.min(34, Math.floor(172 / (0.57 * Math.max(...titre.split(/\s+/).map((m) => m.length)))), Math.floor(980 / titre.length));

export function CarteJour({ jour, sexe, accueil }: Props) {
  const { date, titre, detail, decor, grand = false, faite = false, icone, bout, onPress } = jour;
  const possible = accueil?.possible === true;
  const teinte = possible && { backgroundColor: MENTHE, transform: [{ scale: accueil.vise ? 1.03 : 1 }] };
  // Un jour impossible s'éteint, sauf sa raison, qui doit se lire.
  const non = accueil !== undefined && !possible;
  const eteinte = non && { backgroundColor: THEME.champ, boxShadow: 'none' };
  const encre = possible ? SUR_MENTHE : non || (jour.efface && !decor) ? THEME.texteDoux : THEME.texte;
  const encreDouce = possible ? JOUR.texteDoux : THEME.texteDoux;
  const { carte, carteNulle } = usePalette();
  const vuTitre = possible ? 'Possible ici' : titre;
  const vuDetail = possible ? accueil.raison ?? (decor ? `avec ${titre.charAt(0).toLowerCase()}${titre.slice(1)}` : null) : accueil ? accueil.raison : detail;
  const libelle = [date, vuTitre, vuDetail, faite && 'faite', bout].filter(Boolean).join(', ');

  const contenu: ReactNode = decor ? (
    <View style={[styles.carte, { height: grand ? HAUT : 104 }, teinte, eteinte]}>
      {!possible && (
        <View style={[StyleSheet.absoluteFill, non && { opacity: 0.3 }]} pointerEvents="none">
          <Image source={PHOTOS_SEMAINE[decor][sexe]} style={[styles.photo, grand ? { width: LARGE, height: HAUT } : { width: 210, height: (210 * HAUT) / LARGE }]} />
          <LinearGradient colors={[carte, carte, carteNulle]} locations={grand ? [0, 0.43, 0.63] : [0, 0.54, 0.8]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </View>
      )}
      {faite && <View style={[styles.coche, styles.cocheHaut]}><Icone nom="check" couleur={SUR_MENTHE} taille={18} epaisseur={3} /></View>}
      <View style={[styles.dit, { right: grand ? 172 : non ? 100 : 124 }]}>
        <Text style={[styleTexte(13, true), { color: encreDouce }]} numberOfLines={1}>{date}</Text>
        <Text style={[styleTitre(grand ? tailleTitre(vuTitre) : 19), { color: encre, marginTop: 3 }]} numberOfLines={grand ? 4 : accueil ? 1 : 2}>{vuTitre}</Text>
        {vuDetail && <Text style={[styleTexte(13), { color: encreDouce, marginTop: 3 }]} numberOfLines={grand || accueil ? 3 : 1}>{vuDetail}</Text>}
      </View>
    </View>
  ) : (
    <View style={[styles.carte, styles.ligne, teinte, eteinte]}>
      <Text style={[styleTexte(13, true), { color: encreDouce, minWidth: 58 }]} numberOfLines={1}>{date}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styleTexte(16, true), { color: encre }]} numberOfLines={2}>{vuTitre}</Text>
        {vuDetail && <Text style={[styleTexte(13), { color: encreDouce }]} numberOfLines={3}>{vuDetail}</Text>}
      </View>
      {bout && !accueil && <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>{bout}</Text>}
      {faite ? (
        <View style={styles.coche}><Icone nom="check" couleur={SUR_MENTHE} taille={16} epaisseur={3} /></View>
      ) : (
        icone && !possible && <Icone nom={icone} couleur={THEME.texteDoux} taille={22} />
      )}
    </View>
  );

  if (!onPress) return <View accessible accessibilityLabel={libelle}>{contenu}</View>;
  return <Touchable libelle={libelle} onPress={onPress}>{contenu}</Touchable>;
}

const styles = StyleSheet.create({
  carte: { borderRadius: 26, overflow: 'hidden', backgroundColor: THEME.carte, boxShadow: '0px 1px 2px rgba(12, 13, 16, 0.04), 0px 8px 24px rgba(12, 13, 16, 0.06)' },
  photo: { position: 'absolute', right: 0, top: 0 },
  dit: { position: 'absolute', left: 18, bottom: 14 },
  ligne: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 8 },
  coche: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: MENTHE },
  cocheHaut: { position: 'absolute', left: 18, top: 18, width: 32, height: 32, borderRadius: 16 },
});
