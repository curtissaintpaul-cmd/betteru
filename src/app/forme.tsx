// Forme du jour (PRD, section 4) : cinq réponses, vingt secondes, en feuille par-dessus Aujourd'hui.
// Le résultat s'affiche en direct en bas (couleur et version de la séance), calculé par des règles
// fixes (src/regles/forme.ts). Privée : l'autre ne la voit jamais.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { FORME_DE_COULEUR, FORMES, THEME } from '../apparence/themes';
import { useForme } from '../donnees/forme';
import {
  couleurForme,
  criteresMauvais,
  ENERGIES,
  FATIGUES,
  phraseVersion,
  RECUPERATIONS,
  TEMPS,
  versionDeCouleur,
  ZONES,
  type Energie,
  type Fatigue,
  type Recuperation,
  type Temps,
  type Zone,
} from '../regles/forme';
import { Choix, type Option } from '../ui/Choix';
import { FondFlou } from '../ui/FondFlou';
import { Icone } from '../ui/Icone';
import { COURBE, DUREE, GLISSEMENT } from '../ui/mouvement';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';

const OUI_NON: Option<boolean>[] = [
  { valeur: false, libelle: 'Non' },
  { valeur: true, libelle: 'Oui' },
];

export default function FeuilleForme() {
  const marges = useSafeAreaInsets();
  const { forme, enregistrer } = useForme();
  const [energie, setEnergie] = useState<Energie | undefined>(forme?.energie);
  const [fatigue, setFatigue] = useState<Fatigue | undefined>(forme?.fatigue);
  const [recuperation, setRecuperation] = useState<Recuperation | undefined>(forme?.recuperation);
  const [gene, setGene] = useState<boolean | undefined>(forme?.gene);
  const [zone, setZone] = useState<Zone | null>(forme?.zone ?? null);
  const [temps, setTemps] = useState<Temps | undefined>(forme?.temps);
  const [envoi, setEnvoi] = useState(false);

  const complete = energie !== undefined && fatigue !== undefined && recuperation !== undefined && gene !== undefined && temps !== undefined;
  const couleur = complete ? couleurForme({ energie, fatigue, recuperation, gene, zone: gene ? zone : null }) : null;
  const apparence = couleur ? FORMES[FORME_DE_COULEUR[couleur]] : null;

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'));

  const valider = async () => {
    if (!complete || envoi) return;
    setEnvoi(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await enregistrer({ energie, fatigue, recuperation, gene, zone: gene ? zone : null, temps });
      fermer();
    } finally {
      setEnvoi(false);
    }
  };

  const pourquoi = (() => {
    if (!complete || !couleur) return null;
    if (gene && zone === null) return 'Une gêne sans zone précisée : on part sur la récupération.';
    const n = criteresMauvais({ energie, fatigue, recuperation });
    const raisons = [n === 0 ? null : `${n} critère${n > 1 ? 's' : ''} difficile${n > 1 ? 's' : ''}`, gene ? 'une gêne' : null].filter(Boolean);
    return raisons.length > 0 ? `${raisons.join(' et ')}.`.replace(/^./, (c) => c.toUpperCase()) : 'Tout est au vert.';
  })();

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 40, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.barreHaut}>
          <Touchable libelle="Fermer la forme du jour" onPress={fermer}>
            <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
              <Icone nom="x" couleur={THEME.texte} taille={20} />
            </Verre>
          </Touchable>
        </View>

        <Text style={[styleTitre(34), { color: THEME.texte }]}>Forme du jour</Text>
        <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>
          Vingt secondes pour adapter la séance du jour. Elle reste privée : l’autre ne la voit jamais.
        </Text>

        <Question titre="Énergie">
          <Choix options={[...ENERGIES]} valeur={energie} onChoisir={setEnergie} />
        </Question>
        <Question titre="Fatigue">
          <Choix options={[...FATIGUES]} valeur={fatigue} onChoisir={setFatigue} />
        </Question>
        <Question titre="Récupération" aide="Sommeil, courbatures, comment tu te sens depuis la dernière séance.">
          <Choix options={[...RECUPERATIONS]} valeur={recuperation} onChoisir={setRecuperation} />
        </Question>
        <Question titre="Une douleur ou une gêne ?">
          <Choix options={OUI_NON} valeur={gene} onChoisir={setGene} />
        </Question>
        {gene === true && (
          <Animated.View layout={GLISSEMENT} entering={FadeIn.duration(DUREE.normale).easing(COURBE)} exiting={FadeOut.duration(DUREE.rapide)}>
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 12 }]}>
              Où ? Facultatif : les exercices qui sollicitent la zone sont retirés. Sans zone, version récupération.
            </Text>
            <View style={styles.zones}>
              {ZONES.map((z) => {
                const choisie = zone === z.valeur;
                return (
                  <Touchable
                    key={z.valeur}
                    libelle={z.libelle}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setZone(choisie ? null : z.valeur);
                    }}
                    style={[styles.zone, { borderColor: choisie ? THEME.accent : 'rgba(12,13,16,0.14)', backgroundColor: choisie ? THEME.accent : 'transparent' }]}
                  >
                    <Text style={[styleTexte(15, true), { color: choisie ? THEME.surAccent : THEME.texte }]}>{z.libelle}</Text>
                  </Touchable>
                );
              })}
            </View>
          </Animated.View>
        )}
        <Animated.View layout={GLISSEMENT}>
          <Question titre="Temps disponible">
            <Choix options={[...TEMPS]} valeur={temps} onChoisir={setTemps} />
          </Question>

          {/* Le résultat, calculé en direct */}
          <Verre theme={THEME} rayon={24} relief style={[styles.resultat, { marginTop: 24 }]}>
            <View style={styles.ligne}>
              <View style={[styles.pastille, { backgroundColor: apparence?.couleur ?? 'rgba(12,13,16,0.14)' }]} />
              <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>Résultat</Text>
            </View>
            <Text style={[styleTitre(26), { color: THEME.texte, marginTop: 8 }]}>{apparence?.titre ?? 'À compléter'}</Text>
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 2 }]}>
              {couleur ? `${phraseVersion(versionDeCouleur(couleur))}. ${pourquoi ?? ''}` : 'Réponds aux cinq questions pour voir la séance proposée.'}
            </Text>
          </Verre>

          <Touchable
            libelle="Valider ma forme du jour"
            desactive={!complete || envoi}
            onPress={valider}
            style={[styles.bouton, { backgroundColor: THEME.accent, opacity: complete ? 1 : 0.35 }]}
          >
            <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Valider</Text>
          </Touchable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

function Question({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 22 }}>
      <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{titre}</Text>
      {aide ? <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>{aide}</Text> : null}
      <View style={{ marginTop: 10 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  barreHaut: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  zones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  zone: { height: 44, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  resultat: { padding: 20 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
});
