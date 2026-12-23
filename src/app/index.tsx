// L'entrée de l'app. Chacun a son téléphone : elle s'ouvre directement sur le profil de cet iPhone. Seul celui de
// Curtis montre le choix entre les deux profils (son côté « développeur », choix du 23/12). « J'ai déjà un compte »
// (/?connexion=1) demande ici le prénom et le code.
//
// Accueil façon Netflix (PRD, section 10) : la photo en haut, une vitre dépolie en bas. Toucher le profil connecté sur cet iPhone ouvre Aujourd'hui, en fondu ; toucher
// un autre profil transforme la vitre en demande de code (voir ui/PanneauCode.tsx).
//
// La photo est affichée sur toute la largeur de l'écran, sans être agrandie : on la voit en
// entier. Son bas se fond dans une version floutée d'elle-même, qui remplit le reste de l'écran.
import { BlurView } from 'expo-blur';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AVATARS, useFond, type Profil } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME, useNuit } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { ContourIrise } from '../ui/ContourIrise';
import { useScenesDavance } from '../ui/davance';
import { HautDePhoto } from '../ui/HautDePhoto';
import { Masque } from '../ui/Masque';
import { arrivee } from '../ui/mouvement';
import { PanneauCode } from '../ui/PanneauCode';
import { Retrouver } from '../ui/Retrouver';
import { useTeinteDuHaut } from '../ui/teinteDuHaut';
import { Touchable } from '../ui/Touchable';

const RAYON_VITRE = 36;
const FORME_VITRE = { borderTopLeftRadius: RAYON_VITRE, borderTopRightRadius: RAYON_VITRE };

export default function Accueil() {
  const marges = useSafeAreaInsets();
  const ecran = useWindowDimensions();
  const fond = useFond();
  const { pret, profil: connecte, compte, moi, deuxProfils } = useEtat();
  const { connexion } = useLocalSearchParams<{ connexion?: string }>();
  const [choisi, setChoisi] = useState<Profil | null>(null);
  const nuit = useNuit();
  const hauteurAffichee = Math.round(ecran.width * fond.proportion);
  useTeinteDuHaut(null, fond.source, 1);
  useScenesDavance(moi?.sexe, moi?.sport);

  // Personne de connecté → le parcours d'accueil ; un proche → son accueil s'il n'est pas fini, sinon Aujourd'hui.
  if (pret && !compte && connexion !== '1') return <Redirect href="/bienvenue" />;
  if (pret && connecte && deuxProfils !== true) return deuxProfils === null ? null : <Redirect href="/aujourdhui" />;
  if (pret && compte && !connecte) return moi ? <Redirect href={moi.accueilFini ? '/aujourdhui' : '/bienvenue'} /> : null;

  const entrer = () => router.replace('/aujourdhui');
  const ouvrir = (profil: Profil) => {
    if (!pret) return; // la session de l'iPhone se lit en une fraction de seconde au lancement
    if (profil === connecte) entrer();
    else setChoisi(profil);
  };

  return (
    <View style={[styles.page, { backgroundColor: fond.teinte }]}>
      {/* Fond d'ambiance : la même photo, très floutée, sur tout l'écran */}
      <Image source={fond.flou} style={{ position: 'absolute', width: ecran.width, height: ecran.height }} resizeMode="cover" fadeDuration={0} />

      {/* La photo nette, en entier, qui s'efface doucement vers le bas */}
      <Masque
        style={{ position: 'absolute', top: 0, left: 0, width: ecran.width, height: hauteurAffichee }}
        masqueWeb={{ maskImage: 'linear-gradient(to bottom, #000 72%, transparent)' }}
        maskElement={
          <Svg width={ecran.width} height={hauteurAffichee}>
            <Defs>
              <LinearGradient id="fondu" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.72" stopColor="#000" stopOpacity="1" />
                <Stop offset="1" stopColor="#000" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width={ecran.width} height={hauteurAffichee} fill="url(#fondu)" />
          </Svg>
        }
      >
        <Image source={fond.source} style={{ width: ecran.width, height: hauteurAffichee }} />
      </Masque>
      <HautDePhoto />

      {/* Le clavier du code pousse la vitre vers le haut au lieu de la cacher */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.vitre, FORME_VITRE, { paddingBottom: marges.bottom + 40 }]}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, FORME_VITRE, styles.coupe]}>
            <BlurView intensity={40} tint={nuit ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: THEME.voile, opacity: 0.8 }]} />
          </View>
          <ContourIrise forme={FORME_VITRE} bordBas={false} />

          {pret && !compte ? (
            <Retrouver onEntre={entrer} onInvitation={() => router.replace('/bienvenue')} />
          ) : choisi ? (
            <PanneauCode key={choisi} profil={choisi} onEntre={entrer} onAnnuler={() => setChoisi(null)} />
          ) : (
            <>
              <Animated.Text entering={arrivee(0)} style={[styleTitre(52), { color: THEME.texte }]}>
                BetterU
              </Animated.Text>
              <Animated.Text entering={arrivee(1)} style={[styleTexte(17), { color: THEME.texteDoux, marginTop: 6 }]}>
                Qui s’entraîne aujourd’hui ?
              </Animated.Text>

              <View style={styles.profils}>
                {(Object.keys(AVATARS) as Profil[]).map((profil, rang) => (
                  <Animated.View key={profil} entering={arrivee(2 + rang)}>
                    <Touchable libelle={`Ouvrir le profil de ${profil}`} onPress={() => ouvrir(profil)}>
                      <View style={styles.profil}>
                        <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: THEME.bordure }]} />
                        <Text style={[styleTexte(16, true), { color: THEME.texte, marginTop: 12 }]}>{profil}</Text>
                      </View>
                    </Touchable>
                  </Animated.View>
                ))}
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end' },
  vitre: { paddingHorizontal: 28, paddingTop: 36 },
  coupe: { overflow: 'hidden' },
  profils: { flexDirection: 'row', justifyContent: 'center', gap: 40, marginTop: 36 },
  profil: { alignItems: 'center' },
  avatar: { width: 104, height: 104, borderRadius: 52, borderWidth: 2 },
});
