// La fin de la séance (PRD, section 7 « Après », refonte du 22/12), plein écran : le menthe monte, « BRAVO », et une seule
// question. Un geste sur Facile, Moyen ou Dur l'enregistre ; « Quelque chose n'a pas été » ouvre le détail, privé.
// Les charges notées et la durée mesurée partent avec. Retour à Aujourd'hui, où la semaine se met à jour.
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STATUES_FIN } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { MENTHE, THEME } from '../../apparence/themes';
import { useDuo } from '../../donnees/duo';
import { useEtat } from '../../donnees/etat';
import { nombreFaits, useSeanceEnCours, useValider } from '../../donnees/seanceEnCours';
import { basculerProbleme, type Probleme, type Ressenti } from '../../regles/validation';
import type { Option } from '../../ui/Choix';
import { useMouvementReduit } from '../../ui/Defilement';
import { Icone } from '../../ui/Icone';
import { dire } from '../../ui/MotBref';
import { COURBE_RN } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';

const RESSENTIS: Option<Ressenti>[] = [
  { valeur: 'facile', libelle: 'Facile' },
  { valeur: 'moyen', libelle: 'Moyen' },
  { valeur: 'dur', libelle: 'Dur' },
];
// Réponses toutes prêtes quand la séance ne s'est pas bien passée (plusieurs choix possibles).
const PROBLEMES: Option<Probleme>[] = [
  { valeur: 'trop-dur', libelle: 'Trop dur' },
  { valeur: 'gene', libelle: 'Douleur ou gêne' },
  { valeur: 'fatigue', libelle: 'Trop fatigué' },
  { valeur: 'temps', libelle: 'Pas assez de temps' },
  { valeur: 'materiel', libelle: 'Matériel pris' },
  { valeur: 'autre', libelle: 'Autre chose' },
];

export default function FinDeSeance() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width: w, height: h } = useWindowDimensions();
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const { moi } = useEtat();
  const { autre } = useDuo();
  const { seance, cle, brouillon } = useSeanceEnCours(id);
  const { valider, envoi, erreur, dureeMin } = useValider(seance, cle, brouillon);
  // Un exercice arrêté pour une douleur (#91) : le détail est déjà ouvert, « Douleur ou gêne » déjà coché.
  const [souci, setSouci] = useState(brouillon.douleurs.length > 0);
  const [problemes, setProblemes] = useState<readonly Probleme[]>(brouillon.douleurs.length > 0 ? ['gene'] : []);
  const [bas, setBas] = useState(0); // hauteur du bloc de texte et de boutons, mesurée
  const [monte] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!bas) return;
    Animated.timing(monte, { toValue: 1, duration: reduit ? 200 : 900, delay: reduit ? 0 : 120, easing: COURBE_RN, useNativeDriver: true }).start();
  }, [monte, reduit, bas]);

  const nombre = nombreFaits(brouillon);
  // Arrêtée pour une douleur avant d'avoir rien fini : ni « BRAVO » ni « bouclée ».
  const arretee = nombre === 0 && brouillon.douleurs.length > 0;
  const statue = STATUES_FIN[moi?.sexe ?? 'homme'];
  const haut = Math.max(marges.top, 14) + 2;
  // La statue tient entre le haut de l'écran et le texte ; le mot passe derrière ses épaules.
  const hauteur = Math.max(0, h - bas - haut - 6);
  const tailleMot = Math.min(150, w * 0.29); // d'un bord à l'autre
  const complet = !envoi && (!souci || problemes.length > 0);

  const repondre = async (ressenti: Ressenti) => {
    if (await valider(souci ? { faite: true, ressenti, bienPassee: false, problemes } : { faite: true, ressenti, bienPassee: true })) dire(arretee ? 'Bien fait de t’écouter' : 'Bien joué. Repose-toi.');
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: MENTHE, opacity: reduit ? monte : 1, transform: [{ translateY: reduit ? 0 : monte.interpolate({ inputRange: [0, 1], outputRange: [h, 0] }) }] }]}
      />
      {hauteur > 160 && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: monte.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] }) }]} pointerEvents="none">
          <Text allowFontScaling={false} numberOfLines={1} ellipsizeMode="clip" style={[styleTitre(tailleMot), styles.mot, { top: haut + hauteur * 0.16, letterSpacing: -0.04 * tailleMot, paddingRight: 0.04 * tailleMot }]} accessibilityElementsHidden>{arretee ? 'REPOS' : 'BRAVO'}</Text>
          <View style={[styles.socle, { top: haut + hauteur - 6 }]} />
          <Image source={statue.source} style={{ position: 'absolute', top: haut, height: hauteur, width: hauteur * statue.ratio, left: (w - hauteur * statue.ratio) / 2 }} />
        </Animated.View>
      )}

      <View style={[styles.croix, { top: haut }]}>
        <Touchable libelle="Revenir à la séance" onPress={() => router.back()} style={styles.rond}>
          <Icone nom="x" couleur={THEME.texte} epaisseur={2.2} />
        </Touchable>
      </View>

      <View style={[styles.bas, { paddingBottom: Math.max(marges.bottom, 14) }]} onLayout={(e) => setBas(Math.round(e.nativeEvent.layout.height))}>
        <Text accessibilityRole="header" style={[styleTitre(40), styles.centre]}>{arretee ? 'On s’arrête là' : 'Séance bouclée'}</Text>
        <Text style={[styleTexte(16), styles.centre, { marginTop: 5 }]}>
          {[dureeMin && `${dureeMin} min`, nombre > 0 && `${nombre} exercice${nombre > 1 ? 's' : ''}`, autre && `${autre.prenom} le verra`].filter(Boolean).join(' · ') || seance?.titre}
        </Text>

        {souci && (
          <View style={{ marginTop: 18 }}>
            <Text style={[styleTexte(16, true), styles.centre]}>Qu’est-ce qui n’a pas été ?</Text>
            <Text style={[styleTexte(14), styles.centre]}>Plusieurs choix possibles. Ça reste privé.</Text>
            <View style={styles.problemes}>
              {PROBLEMES.map((p) => {
                const choisi = problemes.includes(p.valeur);
                return (
                  <Touchable key={p.valeur} libelle={p.libelle} choisi={choisi} onPress={() => setProblemes((avant) => basculerProbleme(avant, p.valeur))} style={[styles.probleme, choisi && { backgroundColor: THEME.accent }]}>
                    <Text style={[styleTexte(15, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{p.libelle}</Text>
                  </Touchable>
                );
              })}
            </View>
          </View>
        )}

        <Text style={[styleTexte(16, true), styles.centre, { marginTop: 18, marginBottom: 10 }]}>C’était comment ?</Text>
        <View style={styles.reponses}>
          {RESSENTIS.map((r) => (
            <Touchable key={r.valeur} libelle={`${r.libelle}, enregistrer la séance`} desactive={!complet} onPress={() => void repondre(r.valeur)} style={[styles.reponse, !complet && { opacity: 0.45 }]}>
              <Text style={[styleTexte(18, true), { color: THEME.texte }]}>{r.libelle}</Text>
            </Touchable>
          ))}
        </View>
        {erreur && <Text accessibilityLiveRegion="polite" style={[styleTexte(15, true), styles.centre, { marginTop: 10 }]}>Pas réussi à l’enregistrer sur l’iPhone. Réessaie.</Text>}
        <Touchable libelle={souci ? 'Finalement, tout allait bien' : 'Quelque chose n’a pas été'} onPress={() => setSouci(!souci)} style={styles.lien}>
          <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{souci ? 'Finalement, tout allait bien' : 'Quelque chose n’a pas été'}</Text>
        </Touchable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden', backgroundColor: THEME.fond },
  mot: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: THEME.texte },
  socle: { position: 'absolute', alignSelf: 'center', width: 120, height: 0, boxShadow: '0 0 18px 9px rgba(12,60,34,0.22)' },
  croix: { position: 'absolute', right: 16 },
  rond: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.6)' },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  centre: { textAlign: 'center', color: THEME.texte },
  problemes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12 },
  probleme: { height: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.7)' },
  reponses: { flexDirection: 'row', gap: 8 },
  reponse: { flex: 1, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  lien: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});
