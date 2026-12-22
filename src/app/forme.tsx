// Forme du jour (PRD, section 4) : tout est déjà réglé sur « normal », on ne touche que ce qui change.
// La boule prend la couleur du résultat en direct, calculée par des règles fixes (src/regles/forme.ts).
// Privée : l'autre ne la voit jamais.
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { styleTexte, styleTitre } from '../apparence/polices';
import { FORME_DE_COULEUR, FORMES, THEME } from '../apparence/themes';
import { useForme } from '../donnees/forme';
import { couleurForme, ENERGIES, FATIGUES, RECUPERATIONS, TEMPS, versionDeCouleur, ZONES, type Energie, type Fatigue, type Recuperation, type Temps, type Version, type Zone } from '../regles/forme';
import { BouleForme } from '../ui/BouleForme';
import { Choix, type Option } from '../ui/Choix';
import { Icone } from '../ui/Icone';
import { dire } from '../ui/MotBref';
import { COURBE, DUREE, GLISSEMENT } from '../ui/mouvement';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';

const OUI_NON: Option<boolean>[] = [
  { valeur: false, libelle: 'Non' },
  { valeur: true, libelle: 'Oui' },
];
const BOULE_MAX = 250;

// Ce qui attend la personne, dit simplement. Le détail exact est sur l'écran de la séance.
function suiteDe(version: Version, temps: Temps): string {
  if (version === 'allegee') return 'Un peu moins que prévu aujourd’hui.';
  if (version !== 'complete') return 'Mobilité douce, ou repos.';
  return temps === 60 ? 'La séance complète t’attend.' : `La séance tient dans tes ${temps} minutes.`;
}

export default function FeuilleForme() {
  const marges = useSafeAreaInsets();
  const { forme, enregistrer } = useForme();
  const [energie, setEnergie] = useState<Energie>(forme?.energie ?? 'moyenne');
  const [fatigue, setFatigue] = useState<Fatigue>(forme?.fatigue ?? 'moyenne');
  const [recuperation, setRecuperation] = useState<Recuperation>(forme?.recuperation ?? 'moyenne');
  const [gene, setGene] = useState(forme?.gene ?? false);
  const [zone, setZone] = useState<Zone | null>(forme?.zone ?? null);
  const [temps, setTemps] = useState<Temps>(forme?.temps ?? 60);
  const [envoi, setEnvoi] = useState(false);
  const [place, setPlace] = useState(0); // hauteur libre pour la boule : elle rétrécit sur un petit iPhone

  const reponses = { energie, fatigue, recuperation, gene, zone: gene ? zone : null };
  const couleur = couleurForme(reponses);
  const apparence = FORMES[FORME_DE_COULEUR[couleur]];
  const boule = Math.min(BOULE_MAX, place);

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'));

  const valider = async () => {
    if (envoi) return;
    setEnvoi(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await enregistrer({ ...reponses, temps });
      fermer();
      dire(`${apparence.titre}, c’est noté`);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <View style={styles.page}>
      {/* La lumière de la boule sur le haut de l'écran : l'ancienne couleur s'efface sous la nouvelle */}
      <Animated.View key={couleur} entering={FadeIn.duration(500)} exiting={FadeOut.duration(500)} style={StyleSheet.absoluteFill} pointerEvents="none">
        <LinearGradient colors={[`${apparence.couleur}55`, `${apparence.couleur}00`]} style={styles.lueur} />
      </Animated.View>
      <ScrollView contentContainerStyle={[styles.contenu, { paddingTop: 18, paddingBottom: marges.bottom + 16 }]} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={styles.haut}>
          <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Gardé pour toi</Text>
          <Touchable libelle="Fermer la forme du jour" onPress={fermer}>
            <Verre theme={THEME} rayon={22} style={styles.rond}>
              <Icone nom="x" couleur={THEME.texte} taille={20} epaisseur={2.2} />
            </Verre>
          </Touchable>
        </View>

        <View style={styles.place} onLayout={(e) => setPlace(Math.floor(e.nativeEvent.layout.height - 24))}>
          {boule > 0 && (
            <>
              <BouleForme couleur={apparence.couleur} taille={boule} />
              <Svg width={boule * 0.9} height={24} style={{ marginTop: -6 }}>
                <Defs>
                  <RadialGradient id="reflet" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={apparence.couleur} stopOpacity={0.55} />
                    <Stop offset="1" stopColor={apparence.couleur} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Ellipse cx={boule * 0.45} cy={12} rx={boule * 0.45} ry={12} fill="url(#reflet)" />
              </Svg>
            </>
          )}
        </View>

        <View accessibilityLiveRegion="polite" accessible style={styles.resultat}>
          <Text style={[styleTitre(40), { color: THEME.texte }]}>{apparence.titre}</Text>
          <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4, textAlign: 'center' }]}>
            {gene && zone === null ? 'Dis où ça gêne : on retire ce qui tire dessus.' : suiteDe(versionDeCouleur(couleur), temps)}
          </Text>
        </View>

        <Reglage nom="Énergie"><Choix question="Énergie" options={ENERGIES} valeur={energie} onChoisir={setEnergie} /></Reglage>
        <Reglage nom="Fatigue"><Choix question="Fatigue" options={FATIGUES} valeur={fatigue} onChoisir={setFatigue} /></Reglage>
        <Reglage nom="Récup"><Choix question="Récupération" options={RECUPERATIONS} valeur={recuperation} onChoisir={setRecuperation} /></Reglage>
        <Reglage nom="Une gêne"><Choix question="Une douleur ou une gêne" options={OUI_NON} valeur={gene} onChoisir={setGene} /></Reglage>
        {gene && (
          <Animated.View layout={GLISSEMENT} entering={FadeIn.duration(DUREE.normale).easing(COURBE)}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.zones} contentContainerStyle={styles.zonesContenu}>
              {ZONES.map((z) => {
                const choisie = zone === z.valeur;
                return (
                  <Touchable key={z.valeur} libelle={`Gêne : ${z.libelle}`} choisi={choisie} onPress={() => setZone(choisie ? null : z.valeur)} style={[styles.zone, choisie && { backgroundColor: THEME.accent }]}>
                    <Text style={[styleTexte(15, true), { color: choisie ? THEME.surAccent : THEME.texte }]}>{z.libelle}</Text>
                  </Touchable>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}
        <Reglage nom="Temps"><Choix question="Temps disponible" options={TEMPS} valeur={temps} onChoisir={setTemps} /></Reglage>

        <Touchable libelle="C’est ça : valider ma forme du jour" desactive={envoi} onPress={valider} style={styles.bouton}>
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>C’est ça</Text>
        </Touchable>
      </ScrollView>
    </View>
  );
}

function Reglage({ nom, children }: { nom: string; children: React.ReactNode }) {
  return (
    <View style={styles.reglage}>
      <Text style={[styleTexte(15, true), { color: THEME.texte, width: 84 }]} numberOfLines={1} adjustsFontSizeToFit>{nom}</Text>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  lueur: { height: '58%' },
  contenu: { flexGrow: 1, paddingHorizontal: 16 },
  haut: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  place: { flex: 1, minHeight: 130, maxHeight: BOULE_MAX + 60, alignItems: 'center', justifyContent: 'center' },
  resultat: { alignItems: 'center', marginBottom: 22 },
  reglage: { flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  zones: { marginHorizontal: -16, marginBottom: 9, flexGrow: 0 },
  zonesContenu: { gap: 8, paddingHorizontal: 16 },
  zone: { height: 44, paddingHorizontal: 17, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  bouton: { height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginTop: 12, backgroundColor: THEME.accent },
});
