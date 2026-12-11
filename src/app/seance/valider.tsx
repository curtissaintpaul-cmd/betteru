// Fin de séance (PRD, section 7, « Après »), dans une feuille qui monte du bas.
// Faite ou non (et pourquoi, en privé), ressenti, bien passée. Les charges notées pendant la séance
// et la durée mesurée partent avec la validation (si elle est faite). « Valider » ramène à Aujourd'hui,
// où la carte de la semaine se met à jour.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { cleBrouillon, oublierBrouillon, useBrouillon } from '../../donnees/brouillon';
import { useEtat } from '../../donnees/etat';
import { useSeanceDuJour } from '../../donnees/forme';
import { pourLaVitrine } from '../../donnees/seances';
import { dureeMesuree } from '../../regles/charges';
import {
  basculerProbleme,
  jourLocal,
  reponsesCompletes,
  versValidation,
  type Probleme,
  type RaisonNonFaite,
  type Reponses,
  type Ressenti,
} from '../../regles/validation';
import { COURBE, DUREE, GLISSEMENT } from '../../ui/mouvement';
import { Choix, type Option } from '../../ui/Choix';
import { Touchable } from '../../ui/Touchable';


const OUI_NON: Option<boolean>[] = [
  { valeur: true, libelle: 'Oui' },
  { valeur: false, libelle: 'Non' },
];
const RAISONS: Option<RaisonNonFaite>[] = [
  { valeur: 'maladie', libelle: 'Malade' },
  { valeur: 'autre', libelle: 'Autre raison' },
];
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

export default function Valider() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { seance } = useSeanceDuJour(id);
  const marges = useSafeAreaInsets();
  const { ajouterValidation, compte } = useEtat();
  const cle = compte && seance ? cleBrouillon(compte, seance.id, jourLocal(new Date())) : null;
  const [brouillon] = useBrouillon(cle);
  // Seulement les notes des exercices encore cochés.
  // Tout tour noté part, même si l'exercice n'a pas été fini : c'est ce qui a vraiment été fait.
  const charges = Object.values(brouillon.charges).filter((c) => c.series.length > 0);
  const [fin] = useState(() => new Date()); // « Terminer » : la fin de la séance
  const duree = dureeMesuree(brouillon.commenceLe, fin);
  // Un exercice arrêté pour une douleur (#91) : « Douleur ou gêne » déjà coché si la séance s'est mal passée.
  const [reponses, setReponses] = useState<Reponses>(() => (brouillon.douleurs.length > 0 ? { problemes: ['gene'] } : {}));
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);
  const complet = reponsesCompletes(reponses) && !envoi;

  const repondre = (changement: Partial<Reponses>) => setReponses((avant) => ({ ...avant, ...changement }));

  // La séance est d'abord écrite sur l'iPhone (une fraction de seconde), puis envoyée au casier
  // en arrière-plan. Si l'iPhone n'arrive pas à l'écrire, on le dit au lieu de faire semblant.
  const valider = async () => {
    if (!seance || envoi) return;
    const validation = versValidation(seance.id, reponses, new Date());
    if (!validation) return;
    setEnvoi(true);
    setErreur(false);
    try {
      await ajouterValidation(validation, { ...pourLaVitrine(seance), dureeMin: duree ?? undefined, charges });
    } catch (probleme) {
      console.warn(`Séance non enregistrée sur l'iPhone : ${probleme instanceof Error ? probleme.message : String(probleme)}`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErreur(true);
      setEnvoi(false);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (cle) await oublierBrouillon(cle).catch((e: unknown) => console.warn(`Brouillon non effacé : ${String(e)}`));
    router.dismissTo('/aujourdhui');
  };

  return (
    <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
      <Text style={[styleTitre(28), { color: THEME.texte }]}>Fin de séance</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4 }]}>
        {[
          seance?.titre ?? 'Séance introuvable',
          duree ? `${duree} min` : undefined,
          charges.length > 0 ? `${charges.length} exercice${charges.length > 1 ? 's' : ''} noté${charges.length > 1 ? 's' : ''}` : undefined,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>

      <Question titre="Tu l’as faite ?">
        <Choix options={OUI_NON} valeur={reponses.faite} onChoisir={(faite) => repondre({ faite })} />
      </Question>

      {reponses.faite === false && (
        <Question titre="Pourquoi ?" note="Reste privé, même pour l’autre profil.">
          <Choix options={RAISONS} valeur={reponses.raison} onChoisir={(raison) => repondre({ raison })} />
        </Question>
      )}

      {reponses.faite === true && (
        <Question titre="Ressenti">
          <Choix options={RESSENTIS} valeur={reponses.ressenti} onChoisir={(ressenti) => repondre({ ressenti })} />
        </Question>
      )}

      {reponses.faite === true && (
        <Question titre="Bien passée ?">
          <Choix options={OUI_NON} valeur={reponses.bienPassee} onChoisir={(bienPassee) => repondre({ bienPassee })} />
        </Question>
      )}

      {reponses.faite === true && reponses.bienPassee === false && (
        <Question titre="Qu’est-ce qui n’a pas été ?" note="Plusieurs choix possibles. Reste privé.">
          <ChoixMultiple
            options={PROBLEMES}
            valeurs={reponses.problemes ?? []}
            onBasculer={(probleme) => repondre({ problemes: basculerProbleme(reponses.problemes, probleme) })}
          />
        </Question>
      )}

      <Animated.View layout={GLISSEMENT}>
        <Touchable
          libelle="Valider la séance"
          desactive={!complet}
          onPress={valider}
          style={[styles.bouton, { backgroundColor: THEME.accent, opacity: complet ? 1 : 0.35 }]}
        >
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Valider</Text>
        </Touchable>
        {erreur && (
          <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 10, textAlign: 'center' }]}>
            Pas réussi à l’enregistrer sur l’iPhone. Réessaie.
          </Text>
        )}
      </Animated.View>
    </View>
  );
}

function Question({ titre, note, children }: { titre: string; note?: string; children: ReactNode }) {
  return (
    <Animated.View
      layout={GLISSEMENT}
      entering={FadeIn.duration(DUREE.normale).easing(COURBE)}
      exiting={FadeOut.duration(DUREE.rapide)}
      style={styles.question}
    >
      <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{titre}</Text>
      {note && <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>{note}</Text>}
      <View style={{ marginTop: 10 }}>{children}</View>
    </Animated.View>
  );
}

function ChoixMultiple<T>({ options, valeurs, onBasculer }: { options: Option<T>[]; valeurs: readonly T[]; onBasculer: (valeur: T) => void }) {
  return (
    <View style={styles.choixMultiple}>
      {options.map((option) => {
        const choisi = valeurs.includes(option.valeur);
        return (
          <Touchable
            key={option.libelle}
            libelle={option.libelle}
            onPress={() => onBasculer(option.valeur)}
            style={[styles.etiquette, { borderColor: choisi ? THEME.accent : 'rgba(12,13,16,0.14)', backgroundColor: choisi ? THEME.accent : 'transparent' }]}
          >
            <Text style={[styleTexte(15, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{option.libelle}</Text>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  question: { marginTop: 22 },
  choixMultiple: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  etiquette: { height: 44, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 28 },
});
