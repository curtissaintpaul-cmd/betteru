// Note d'un exercice (PRD, section 7, « Pendant »), dans une petite feuille qui monte quand on coche
// un exercice du travail principal. Tout est facultatif : « Passer » laisse l'exercice coché sans note.
//
//   Poids (vide = poids du corps) → Toutes les reps ? → si non : à quelle série tu as baissé, à combien.
// « La dernière fois » ne montre que ce qui a vraiment été noté, jamais une charge inventée.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { cleBrouillon, useBrouillon } from '../../donnees/brouillon';
import { useEtat } from '../../donnees/etat';
import { useProgramme } from '../../donnees/programme';
import { trouverSeance } from '../../donnees/seances';
import { chargeValide, derniereCharge, lirePoids, nombreSeries, resumeCharge, type Charge } from '../../regles/charges';
import { jourLocal } from '../../regles/validation';
import { Choix, type Option } from '../../ui/Choix';
import { Icone } from '../../ui/Icone';
import { COURBE, DUREE, GLISSEMENT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';

const OUI_NON: Option<boolean>[] = [
  { valeur: true, libelle: 'Oui' },
  { valeur: false, libelle: 'Non' },
];

function enTexte(n: number | null | undefined): string {
  return n === null || n === undefined ? '' : String(n).replace('.', ',');
}

export default function NoterExercice() {
  const { id, exercice: exerciceId } = useLocalSearchParams<{ id: string; exercice: string }>();
  const marges = useSafeAreaInsets();
  const { compte, validations } = useEtat();
  const { programme } = useProgramme();
  const seance = trouverSeance(id, programme);
  const cle = compte && seance ? cleBrouillon(compte, seance.id, jourLocal(new Date())) : null;
  const [brouillon, modifier] = useBrouillon(cle);

  const bloc = seance?.blocs.find((b) => b.exercices.some((e) => e.id === exerciceId));
  const exercice = bloc?.exercices.find((e) => e.id === exerciceId);
  const existante = exerciceId ? brouillon.charges[exerciceId] : undefined;
  const derniere = exercice ? derniereCharge(validations, exercice.numero) : undefined;
  const series = exercice && bloc ? nombreSeries(exercice, bloc) : null;

  const [poids, setPoids] = useState(() => enTexte(existante ? existante.poids_kg : derniere?.poids_kg));
  const [toutFait, setToutFait] = useState<boolean | undefined>(existante?.tout_fait);
  const [baisseSerie, setBaisseSerie] = useState<number | null>(existante?.baisse_serie ?? null);
  const [baisseKg, setBaisseKg] = useState(() => enTexte(existante?.baisse_kg));

  if (!seance || !exercice) {
    return (
      <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Exercice introuvable.</Text>
      </View>
    );
  }

  const poidsLu = lirePoids(poids);
  const baisseLue = lirePoids(baisseKg);
  const charge: Charge | null =
    toutFait === undefined || poidsLu === undefined || baisseLue === undefined
      ? null
      : {
          exercice_id: exercice.id,
          numero: exercice.numero,
          nom: exercice.nom,
          poids_kg: poidsLu,
          tout_fait: toutFait,
          baisse_serie: toutFait ? null : baisseSerie,
          baisse_kg: toutFait ? null : baisseLue,
        };
  const valable = charge !== null && chargeValide(charge, series);
  const baisseTropLourde = typeof baisseLue === 'number' && typeof poidsLu === 'number' && baisseLue >= poidsLu;

  const ajuster = (pas: number) => {
    Keyboard.dismiss();
    const actuel = lirePoids(poids) ?? 0;
    const suivant = Math.max(0, Math.round((actuel + pas) * 10) / 10);
    setPoids(suivant === 0 ? '' : enTexte(suivant));
  };

  const enregistrer = () => {
    if (!charge || !valable) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    modifier((b) => ({
      ...b,
      cochees: b.cochees.includes(exercice.id) ? b.cochees : [...b.cochees, exercice.id],
      charges: { ...b.charges, [exercice.id]: charge },
    }));
    router.back();
  };

  const effacer = () => {
    modifier((b) => {
      const reste = { ...b.charges };
      delete reste[exercice.id];
      return { ...b, charges: reste };
    });
    router.back();
  };

  const decocher = () => {
    modifier((b) => {
      const reste = { ...b.charges };
      delete reste[exercice.id];
      return { ...b, cochees: b.cochees.filter((c) => c !== exercice.id), charges: reste };
    });
    router.back();
  };

  const choixSeries: Option<number>[] = Array.from({ length: series ?? 5 }, (_, i) => ({ valeur: i + 1, libelle: String(i + 1) }));

  return (
    <Pressable onPress={Keyboard.dismiss} accessible={false} style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
      <Text style={[styleTitre(26), { color: THEME.texte }]}>{exercice.nom}</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4 }]}>
        {[exercice.volume, derniere ? `la dernière fois : ${resumeCharge(derniere)}` : undefined].filter(Boolean).join(' · ') || ' '}
      </Text>

      <Text style={[styleTexte(15, true), styles.question, { color: THEME.texte }]}>Poids</Text>
      <View style={styles.poids}>
        <Touchable libelle="Un kilo de moins" onPress={() => ajuster(-1)} style={[styles.pas, { borderColor: 'rgba(12,13,16,0.14)' }]}>
          <Text style={[styleTitre(26), { color: THEME.texte }]}>−</Text>
        </Touchable>
        <View style={styles.saisie}>
          <TextInput
            value={poids}
            onChangeText={setPoids}
            keyboardType="decimal-pad"
            placeholder="Poids du corps"
            placeholderTextColor={THEME.texteDoux}
            accessibilityLabel="Poids en kilos"
            style={[poids ? styleTitre(34) : styleTexte(17, true), styles.champ, { color: THEME.texte }]}
          />
          {poids !== '' && <Text style={[styleTexte(17, true), { color: THEME.texteDoux }]}>kg</Text>}
        </View>
        <Touchable libelle="Un kilo de plus" onPress={() => ajuster(1)} style={[styles.pas, { borderColor: 'rgba(12,13,16,0.14)' }]}>
          <Text style={[styleTitre(26), { color: THEME.texte }]}>+</Text>
        </Touchable>
      </View>
      {poidsLu === undefined && (
        <Text style={[styleTexte(13, true), { color: THEME.texte, marginTop: 6 }]}>Un nombre de kilos, par exemple 12,5.</Text>
      )}

      <Text style={[styleTexte(15, true), styles.question, { color: THEME.texte }]}>Toutes les reps ?</Text>
      <View style={{ marginTop: 10 }}>
        <Choix
          options={OUI_NON}
          valeur={toutFait}
          onChoisir={(v) => {
            Keyboard.dismiss();
            setToutFait(v);
          }}
        />
      </View>

      {toutFait === false && (
        <Animated.View layout={GLISSEMENT} entering={FadeIn.duration(DUREE.normale).easing(COURBE)} exiting={FadeOut.duration(DUREE.rapide)}>
          <Text style={[styleTexte(15, true), styles.question, { color: THEME.texte }]}>
            À quelle {series === null ? 'série ou quel tour' : 'série'} as-tu baissé ?
          </Text>
          <View style={{ marginTop: 10 }}>
            <Choix options={choixSeries} valeur={baisseSerie ?? undefined} onChoisir={setBaisseSerie} />
          </View>
          <View style={[styles.ligne, { marginTop: 14 }]}>
            <Text style={[styleTexte(15), { color: THEME.texte, flex: 1 }]}>Baissé à (facultatif)</Text>
            <TextInput
              value={baisseKg}
              onChangeText={setBaisseKg}
              keyboardType="decimal-pad"
              placeholder="kg"
              placeholderTextColor={THEME.texteDoux}
              accessibilityLabel="Poids après la baisse, en kilos"
              style={[styleTexte(17, true), styles.petitChamp, { color: THEME.texte, borderColor: 'rgba(12,13,16,0.14)' }]}
            />
          </View>
          {baisseTropLourde && (
            <Text style={[styleTexte(13, true), { color: THEME.texte, marginTop: 6 }]}>Le poids après la baisse doit être plus léger.</Text>
          )}
        </Animated.View>
      )}

      <Animated.View layout={GLISSEMENT}>
        <Touchable
          libelle="Enregistrer la note"
          desactive={!valable}
          onPress={enregistrer}
          style={[styles.bouton, { backgroundColor: THEME.accent, opacity: valable ? 1 : 0.35 }]}
        >
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Enregistrer</Text>
        </Touchable>
        <View style={[styles.ligne, { justifyContent: 'space-between', marginTop: 14 }]}>
          <Touchable libelle="Passer sans noter" onPress={() => router.back()} style={styles.lien}>
            <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Passer sans noter</Text>
          </Touchable>
          {existante ? (
            <Touchable libelle="Effacer la note" onPress={effacer} style={styles.lien}>
              <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Effacer la note</Text>
            </Touchable>
          ) : brouillon.cochees.includes(exercice.id) ? (
            <Touchable libelle="Décocher l'exercice" onPress={decocher} style={[styles.lien, styles.ligne]}>
              <Icone nom="x" couleur={THEME.texteDoux} taille={16} />
              <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Décocher</Text>
            </Touchable>
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  question: { marginTop: 22 },
  poids: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  pas: { width: 56, height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  saisie: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 },
  champ: { textAlign: 'center', minWidth: 80, paddingVertical: 6, position: 'relative' },
  petitChamp: { width: 90, height: 44, borderRadius: 14, borderWidth: 1.5, textAlign: 'center', position: 'relative' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lien: { minHeight: 44, justifyContent: 'center' },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 28 },
});
