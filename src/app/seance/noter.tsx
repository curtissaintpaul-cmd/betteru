// Note d'un exercice, tour par tour (PRD, section 7, « Pendant »), dans une petite feuille qui monte
// quand on touche un exercice du travail principal pendant la séance.
//
// Après chaque tour, on touche l'exercice : la feuille s'ouvre sur le tour suivant, avec le poids
// du tour d'avant déjà rempli. « Pareil, comme prévu » le note en un geste ; sinon « moins » ou « plus », avec les reps ou les secondes si l'on veut (#89, #90). L'exercice se coche tout
// seul au dernier tour prévu. Un tour déjà noté se corrige en le touchant.
// Tout est facultatif : « Fait, sans noter » coche l'exercice sans rien noter.
// « La dernière fois » ne montre que ce qui a vraiment été noté, jamais une charge inventée.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { cleBrouillon, useBrouillon } from '../../donnees/brouillon';
import { useEtat } from '../../donnees/etat';
import { useSeanceDuJour } from '../../donnees/forme';
import {
  derniereCharge,
  ecartEnClair,
  enTemps,
  lirePoids,
  lireReel,
  maxSeries,
  nomSerie,
  poidsPropose,
  resumeCharge,
  seriesCompletes,
  seriesPrevues,
  type Ecart,
  type Serie,
} from '../../regles/charges';
import { avecVariante } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { Choix, type Option } from '../../ui/Choix';
import { GLISSEMENT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';

// « J'en ai fait plus / moins » (#90), « secondes tenues ? » (#89) : comme prévu, moins ou plus.
type Fait = 'comme' | Ecart;
const FAITS: Option<Fait>[] = [
  { valeur: 'comme', libelle: 'Oui' },
  { valeur: 'moins', libelle: 'Moins' },
  { valeur: 'plus', libelle: 'Plus' },
];
const faitDe = (s: Serie | undefined): Fait | undefined => (s ? (s.ecart ?? (s.tout_fait ? 'comme' : 'moins')) : undefined);
const BORDURE = 'rgba(12,13,16,0.14)';

function enTexte(n: number | null | undefined): string {
  return n === null || n === undefined ? '' : String(n).replace('.', ',');
}

function enClair(s: Serie): string {
  const poids = s.poids_kg === null ? 'Poids du corps' : `${enTexte(s.poids_kg)} kg`;
  return `${poids} · ${ecartEnClair(s) || 'tout fait'}`;
}

export default function NoterExercice() {
  const { id, exercice: exerciceId } = useLocalSearchParams<{ id: string; exercice: string }>();
  const marges = useSafeAreaInsets();
  const { compte, validations } = useEtat();
  const { seance } = useSeanceDuJour(id);
  const cle = compte && seance ? cleBrouillon(compte, seance.id, jourLocal(new Date())) : null;
  const [brouillon, modifier] = useBrouillon(cle);

  const bloc = seance?.blocs.find((b) => b.exercices.some((e) => e.id === exerciceId));
  // La variante choisie dans la séance (#91) : c'est elle qu'on note, sous son propre numéro.
  const prevuTel = bloc?.exercices.find((e) => e.id === exerciceId);
  const niveau = exerciceId ? brouillon.variantes[exerciceId] : undefined;
  const exercice = prevuTel ? avecVariante(prevuTel, niveau) : undefined;
  const temps = enTemps(exercice?.volume ?? null);
  const series: readonly Serie[] = (exerciceId ? brouillon.charges[exerciceId]?.series : undefined) ?? [];
  const derniere = exercice ? derniereCharge(validations, exercice.numero) : undefined;
  const prevu = exercice && bloc ? seriesPrevues(exercice, bloc) : null;
  const plafond = maxSeries(prevu);

  // Le tour en cours d'écriture : le suivant à noter, ou un tour déjà noté qu'on corrige.
  // null : tous les tours prévus sont notés.
  const [rang, setRang] = useState<number | null>(() => (series.length < plafond ? series.length : null));
  const existant = rang !== null ? series[rang] : undefined;
  const [poids, setPoids] = useState(() => enTexte(existant ? existant.poids_kg : poidsPropose(series, derniere)));
  const [fait, setFait] = useState<Fait | undefined>(faitDe(existant));
  const [reel, setReel] = useState(() => enTexte(existant?.reps ?? existant?.secondes));

  if (!seance || !exercice) {
    return (
      <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Exercice introuvable.</Text>
      </View>
    );
  }

  const cochee = brouillon.cochees.includes(exercice.id);
  const poidsLu = lirePoids(poids);
  const reelLu = fait === 'comme' ? undefined : lireReel(reel);
  const valable = rang !== null && poidsLu !== undefined && fait !== undefined && reelLu !== null;
  const nouveau = rang !== null && rang === series.length;
  const precedent = rang !== null && rang > 0 ? series[rang - 1] : undefined;

  const choisirTour = (r: number) => {
    Keyboard.dismiss();
    Haptics.selectionAsync();
    const s = series[r];
    setRang(r);
    setPoids(enTexte(s ? s.poids_kg : poidsPropose(series, derniere)));
    setFait(faitDe(s));
    setReel(enTexte(s?.reps ?? s?.secondes));
  };

  const ajuster = (pas: number) => {
    Keyboard.dismiss();
    const actuel = lirePoids(poids) ?? 0;
    const suivant = Math.max(0, Math.round((actuel + pas) * 10) / 10);
    setPoids(suivant === 0 ? '' : enTexte(suivant));
  };

  // Range les tours de l'exercice et coche (ou décoche) selon le nombre de tours prévus.
  const ranger = (nouvelles: readonly Serie[]) => {
    modifier((b) => {
      const charges = { ...b.charges };
      if (nouvelles.length > 0) {
        charges[exercice.id] = { exercice_id: exercice.id, numero: exercice.numero, nom: exercice.nom, series: nouvelles, ...(niveau && { variante: niveau }) };
      }
      else delete charges[exercice.id];
      // Coché si tous les tours prévus sont notés. Reste coché s'il l'était déjà avec des tours notés
      // (« Fini, sans noter la suite ») et qu'on ne retire rien.
      const fini = nouvelles.length > 0 && seriesCompletes(nouvelles.length, prevu);
      const deja = b.cochees.includes(exercice.id);
      const garder = deja && series.length > 0 && nouvelles.length >= series.length;
      const sans = b.cochees.filter((c) => c !== exercice.id);
      return { ...b, charges, cochees: fini || garder ? [...sans, exercice.id] : sans };
    });
  };

  const noter = (serie: Serie) => {
    if (rang === null) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const nouvelles = [...series];
    nouvelles[rang] = serie;
    ranger(nouvelles);
    router.back();
  };

  const enregistrer = () => {
    if (!valable || poidsLu === undefined || fait === undefined || reelLu === null) return;
    noter({
      poids_kg: poidsLu,
      tout_fait: fait !== 'moins',
      ...(fait !== 'comme' && { ecart: fait }),
      ...(reelLu !== undefined && (temps ? { secondes: reelLu } : { reps: reelLu })),
    });
  };

  const pareil = () => precedent && noter({ poids_kg: precedent.poids_kg, tout_fait: true });

  const retirerDernier = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    ranger(series.slice(0, -1));
    router.back();
  };

  const cocherSansNoter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    modifier((b) => ({ ...b, cochees: b.cochees.includes(exercice.id) ? b.cochees : [...b.cochees, exercice.id] }));
    router.back();
  };

  const decocher = () => {
    modifier((b) => ({ ...b, cochees: b.cochees.filter((c) => c !== exercice.id) }));
    router.back();
  };

  const prevuEnClair = prevu
    ? `${prevu.min === prevu.max ? prevu.min : `${prevu.min} à ${prevu.max}`} ${prevu.unite}s`
    : undefined;

  return (
    <Pressable onPress={Keyboard.dismiss} accessible={false} style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
      <Text style={[styleTitre(26), { color: THEME.texte }]}>{exercice.nom}</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4 }]}>
        {[...(prevu?.unite === 'tour' ? [prevuEnClair, exercice.volume] : [exercice.volume ?? prevuEnClair]), derniere ? `la dernière fois : ${resumeCharge(derniere, prevu)}` : undefined]
          .filter(Boolean)
          .join(' · ') || ' '}
      </Text>

      {/* Les tours déjà notés : on touche un tour pour le corriger */}
      {series.length > 0 && (
        <View style={[styles.liste, { borderColor: BORDURE }]}>
          {series.map((s, i) => {
            const actif = rang === i;
            return (
              <Touchable
                key={i}
                libelle={`Corriger ${nomSerie(prevu, i + 1)}`}
                onPress={() => choisirTour(i)}
                style={[styles.ligneTour, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }, actif && { backgroundColor: 'rgba(12,13,16,0.05)' }]}
              >
                <Text style={[styleTexte(15, true), { color: THEME.texte, width: 72 }]}>{nomSerie(prevu, i + 1)}</Text>
                <Text style={[styleTexte(15, !s.tout_fait), { color: THEME.texte, flex: 1 }]}>{enClair(s)}</Text>
                {actif && <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>à corriger</Text>}
              </Touchable>
            );
          })}
          {rang !== null && !nouveau && series.length < plafond && (
            <Touchable libelle={`Noter ${nomSerie(prevu, series.length + 1)}`} onPress={() => choisirTour(series.length)} style={[styles.ligneTour, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }]}>
              <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>+ {nomSerie(prevu, series.length + 1)}</Text>
            </Touchable>
          )}
        </View>
      )}

      {rang === null ? (
        <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 18 }]}>
          {prevu?.unite === 'série'
            ? 'Toutes les séries sont notées. Touche une série pour la corriger.'
            : 'Tous les tours sont notés. Touche un tour pour le corriger.'}
        </Text>
      ) : (
        <Animated.View layout={GLISSEMENT}>
          <Text style={[styleTexte(15, true), styles.question, { color: THEME.texte }]}>
            {nomSerie(prevu, rang + 1)}
            {prevu ? <Text style={{ color: THEME.texteDoux }}> sur {prevu.min === prevu.max ? prevu.max : `${prevu.min} à ${prevu.max}`}</Text> : null} · poids
          </Text>
          <View style={styles.poids}>
            <Touchable libelle="Un kilo de moins" onPress={() => ajuster(-1)} style={[styles.pas, { borderColor: BORDURE }]}>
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
            <Touchable libelle="Un kilo de plus" onPress={() => ajuster(1)} style={[styles.pas, { borderColor: BORDURE }]}>
              <Text style={[styleTitre(26), { color: THEME.texte }]}>+</Text>
            </Touchable>
          </View>
          {poidsLu === undefined && (
            <Text style={[styleTexte(13, true), { color: THEME.texte, marginTop: 6 }]}>Un nombre de kilos, par exemple 12,5.</Text>
          )}

          <Text style={[styleTexte(15, true), styles.question, { color: THEME.texte }]}>{temps ? 'Secondes tenues ?' : 'Fait comme prévu ?'}</Text>
          <View style={{ marginTop: 10 }}>
            <Choix
              options={FAITS}
              valeur={fait}
              onChoisir={(v) => {
                Keyboard.dismiss();
                setFait(v);
              }}
            />
          </View>
          {fait !== undefined && fait !== 'comme' && (
            <Animated.View layout={GLISSEMENT} style={[styles.ligne, { marginTop: 12, gap: 12 }]}>
              <Text style={[styleTexte(15), { color: THEME.texte, flex: 1 }]}>
                {temps ? 'Combien de secondes ?' : 'Combien de reps ?'} <Text style={{ color: THEME.texteDoux }}>facultatif</Text>
              </Text>
              <TextInput
                value={reel}
                onChangeText={setReel}
                keyboardType="number-pad"
                placeholder="—"
                placeholderTextColor={THEME.texteDoux}
                accessibilityLabel={temps ? 'Secondes tenues' : 'Reps faites'}
                style={[styleTitre(26), styles.champReel, { color: THEME.texte, borderColor: BORDURE }]}
              />
            </Animated.View>
          )}
          {reelLu === null && <Text style={[styleTexte(13, true), { color: THEME.texte, marginTop: 6 }]}>Un nombre entier, par exemple 12.</Text>}

          <View style={[styles.ligne, { marginTop: 24, gap: 10 }]}>
            {nouveau && precedent && (
              <Touchable libelle={`Pareil que ${nomSerie(prevu, rang)}, ${temps ? 'tenu' : 'comme prévu'}`} onPress={pareil} style={[styles.bouton, styles.boutonClair, { borderColor: THEME.accent }]}>
                <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{temps ? 'Pareil, tenu' : 'Pareil, comme prévu'}</Text>
              </Touchable>
            )}
            <Touchable
              libelle={`Enregistrer ${nomSerie(prevu, rang + 1)}`}
              desactive={!valable}
              onPress={enregistrer}
              style={[styles.bouton, { backgroundColor: THEME.accent, opacity: valable ? 1 : 0.35 }]}
            >
              <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Enregistrer</Text>
            </Touchable>
          </View>
        </Animated.View>
      )}

      <Animated.View layout={GLISSEMENT} style={[styles.ligne, { justifyContent: 'space-between', marginTop: 10 }]}>
        {series.length === 0 ? (
          cochee ? (
            <Touchable libelle="Décocher l'exercice" onPress={decocher} style={styles.lien}>
              <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Décocher</Text>
            </Touchable>
          ) : (
            <Touchable libelle="Fait, sans noter" onPress={cocherSansNoter} style={styles.lien}>
              <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Fait, sans noter</Text>
            </Touchable>
          )
        ) : (
          <Touchable libelle={`Retirer ${nomSerie(prevu, series.length)}`} onPress={retirerDernier} style={styles.lien}>
            <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Retirer {nomSerie(prevu, series.length).toLowerCase()}</Text>
          </Touchable>
        )}
        {series.length > 0 && !cochee && (
          <Touchable libelle="Fait, sans noter la suite" onPress={cocherSansNoter} style={styles.lien}>
            <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Fini, sans noter la suite</Text>
          </Touchable>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  question: { marginTop: 20 },
  liste: { marginTop: 16, borderRadius: 16, borderWidth: 1.5, overflow: 'hidden' },
  ligneTour: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 14 },
  poids: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  pas: { width: 56, height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  saisie: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 },
  champReel: { width: 84, height: 52, borderWidth: 1.5, borderRadius: 16, textAlign: 'center' },
  champ: { textAlign: 'center', minWidth: 80, paddingVertical: 6, position: 'relative' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lien: { minHeight: 44, justifyContent: 'center' },
  bouton: { flex: 1, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  boutonClair: { borderWidth: 1.5, backgroundColor: 'transparent' },
});
