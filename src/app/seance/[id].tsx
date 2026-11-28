// La séance (PRD, section 7). Elle s'ouvre en zoom depuis sa carte, puis se transforme sur place :
// « Avant » (la liste des exercices) → « Pendant » (une case à cocher par exercice).
// On la referme en glissant vers le bas ou avec la croix : elle repart dans sa carte.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { trouverSeance, type Exercice } from '../../donnees/seances';
import { avecAvertissement } from '../../regles/bibliotheque';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { APPARITION, arrivee, COURBE, DUREE, GLISSEMENT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const FONDU_ENTREE = FadeIn.duration(DUREE.normale).easing(COURBE);
const FONDU_SORTIE = FadeOut.duration(DUREE.rapide);

export default function EcranSeance() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const seance = trouverSeance(id);
  const marges = useSafeAreaInsets();
  const [enCours, setEnCours] = useState(false);
  const [cochees, setCochees] = useState<ReadonlySet<string>>(new Set());
  const bibliotheque = useBibliotheque();

  if (!seance) {
    return (
      <View style={[styles.page, styles.centre]}>
        <FondFlou />
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Cette séance n’existe pas.</Text>
        <Touchable libelle="Revenir" onPress={() => router.back()} style={[styles.bouton, { backgroundColor: THEME.accent, alignSelf: 'stretch', margin: 20 }]}>
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Revenir</Text>
        </Touchable>
      </View>
    );
  }

  const basculer = (exercice: Exercice) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCochees((avant) => {
      const apres = new Set(avant);
      if (apres.has(exercice.id)) apres.delete(exercice.id);
      else apres.add(exercice.id);
      return apres;
    });
  };

  const ouvrirFiche = (numero: number) => router.push(`/exercice/${numero}`);

  const commencer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setEnCours(true);
  };

  const terminer = () => router.push({ pathname: '/seance/valider', params: { id: seance.id } });

  return (
    <View style={styles.page}>
      <FondFlou />

      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.barreHaut}>
          <Touchable libelle="Fermer la séance" onPress={() => router.back()}>
            <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
              <Icone nom="x" couleur={THEME.texte} taille={20} />
            </Verre>
          </Touchable>
        </View>

        {/* L'étiquette change quand la séance commence */}
        <View style={styles.etiquette}>
          {enCours ? (
            <Animated.Text key="en-cours" entering={FONDU_ENTREE} exiting={FONDU_SORTIE} style={[styleTexte(13, true), styles.capitale, { color: THEME.texte }]}>
              En cours · {cochees.size} sur {seance.exercices.length}
            </Animated.Text>
          ) : (
            <Animated.Text key="avant" entering={FONDU_ENTREE} exiting={FONDU_SORTIE} style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>
              Séance du jour{seance.exemple ? ' · exemple' : ''}
            </Animated.Text>
          )}
        </View>
        <Text style={[styleTitre(40), { color: THEME.texte, marginTop: 6 }]}>{seance.titre}</Text>
        <Text style={[styleTexte(16), { color: THEME.texteDoux, marginTop: 4 }]}>
          {seance.exercices.length} exercices{seance.exemple ? ' · séance T01 reçue, en attendant ton programme' : ''}
        </Text>

        <Animated.View entering={arrivee(1)}>
          <Verre theme={THEME} rayon={26} relief style={styles.liste}>
            {seance.exercices.map((exercice, index) => {
              const cochee = cochees.has(exercice.id);
              const fiche = exercice.numero !== undefined ? bibliotheque.trouver(exercice.numero) : undefined;
              const avertir = fiche ? avecAvertissement(fiche, bibliotheque.prudent) : false;
              return (
                <View key={exercice.id} style={[styles.exercice, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: THEME.bordure }]}>
                  {/* Avant la séance, toucher un exercice ouvre sa fiche ; pendant, il se coche */}
                  <Pressable
                    disabled={!enCours && !fiche}
                    accessibilityRole={enCours ? 'checkbox' : fiche ? 'button' : undefined}
                    accessibilityState={enCours ? { checked: cochee } : undefined}
                    accessibilityLabel={enCours ? exercice.nom : `${exercice.nom}, ouvrir la fiche`}
                    onPress={() => (enCours ? basculer(exercice) : fiche && ouvrirFiche(fiche.numero))}
                    style={styles.exerciceToucher}
                  >
                    {enCours && (
                      <Animated.View entering={APPARITION.delay(index * 40)} style={[styles.case, { borderColor: THEME.texte }, cochee && { backgroundColor: THEME.accent, borderColor: THEME.accent }]}>
                        {cochee && (
                          <Animated.View entering={APPARITION}>
                            <Icone nom="check" couleur={THEME.surAccent} taille={16} epaisseur={2.6} />
                          </Animated.View>
                        )}
                      </Animated.View>
                    )}
                    <Animated.View layout={GLISSEMENT} style={{ flex: 1, opacity: cochee ? 0.45 : 1 }}>
                      <Text style={[styleTexte(18, true), { color: THEME.texte }]}>{exercice.nom}</Text>
                      {(exercice.volume || avertir) && (
                        <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>
                          {[exercice.volume, avertir ? 'si ça tire, on arrête' : undefined].filter(Boolean).join(' · ')}
                        </Text>
                      )}
                    </Animated.View>
                  </Pressable>
                  {fiche && (
                    <Touchable libelle={`Fiche de ${exercice.nom}`} onPress={() => ouvrirFiche(fiche.numero)} style={styles.info}>
                      <Icone nom={avertir ? 'alert-triangle' : 'info-circle'} couleur={avertir ? '#E8833A' : THEME.texteDoux} taille={22} />
                    </Touchable>
                  )}
                </View>
              );
            })}
          </Verre>
        </Animated.View>
      </ScrollView>

      {/* Bouton principal, toujours au même endroit : son texte change selon le moment */}
      <View style={[styles.pied, { paddingBottom: marges.bottom + 12 }]}>
        <Touchable
          libelle={enCours ? 'Terminer la séance' : 'Ouvrir ma séance'}
          onPress={enCours ? terminer : commencer}
          style={[styles.bouton, { backgroundColor: THEME.accent }]}
        >
          {enCours ? (
            <Animated.Text key="terminer" entering={FONDU_ENTREE} exiting={FONDU_SORTIE} style={[styleTexte(17, true), { color: THEME.surAccent }]}>
              Terminer la séance
            </Animated.Text>
          ) : (
            <Animated.Text key="ouvrir" entering={FONDU_ENTREE} exiting={FONDU_SORTIE} style={[styleTexte(17, true), { color: THEME.surAccent }]}>
              Ouvrir ma séance
            </Animated.Text>
          )}
        </Touchable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  centre: { justifyContent: 'center', alignItems: 'center' },
  barreHaut: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  etiquette: { height: 20, justifyContent: 'center' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  liste: { marginTop: 24, paddingHorizontal: 20 },
  exercice: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 68 },
  exerciceToucher: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  info: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  case: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pied: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20 },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
