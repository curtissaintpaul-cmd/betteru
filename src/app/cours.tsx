// Feuille « J'ai réservé un cours » (demande de Curtis, 18/12), ouverte depuis l'onglet Semaine d'un
// proche. Le cours prend un de ses jours d'entraînement : le programme de base se refait autour
// (src/regles/base.ts). Le groupe le voit (choix de Curtis, 18/12). On demande à chaque fois s'il
// revient toutes les semaines.
// Avec `id` : le cours déjà noté, à enlever (cette semaine seulement, ou celle-ci et les suivantes).
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useProgramme } from '../donnees/programme';
import { heureEnClair } from '../regles/base';
import { ajouterJours, jourEnClair } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { Choix } from '../ui/Choix';
import { Icone } from '../ui/Icone';
import { Touchable } from '../ui/Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';
const TYPES = ['CrossFit', 'Haltérophilie', 'Gymnastique', 'Hyrox', 'Mobilité', 'Autre'];
const JOURS_COURTS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

const decaler = (heure: string, minutes: number) => {
  const [h, m] = heure.split(':').map(Number);
  const t = Math.min(22 * 60, Math.max(5 * 60, h * 60 + m + minutes));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

export default function FeuilleCours() {
  const marges = useSafeAreaInsets();
  const params = useLocalSearchParams<{ semaine?: string; id?: string; jour?: string; chaque?: string; titre?: string; heure?: string }>();
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));
  return (
    <ScrollView contentContainerStyle={[styles.feuille, { paddingBottom: marges.bottom + 16 }]} keyboardShouldPersistTaps="handled">
      {params.id && params.jour ? (
        <Enlever id={params.id} jour={params.jour} chaque={params.chaque === '1'} titre={params.titre ?? 'Cours'} heure={params.heure ?? ''} fermer={fermer} />
      ) : (
        <Ajouter semaine={params.semaine} fermer={fermer} />
      )}
    </ScrollView>
  );
}

function Ajouter({ semaine, fermer }: { semaine?: string; fermer: () => void }) {
  const { noterCours } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  // Les jours de cette semaine à partir d'aujourd'hui (un cours passé ne change plus rien).
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(semaine ?? aujourdhui, i)).filter((j) => j >= aujourdhui);
  const [type, setType] = useState<string>();
  const [jour, setJour] = useState<string | undefined>(jours.length === 1 ? jours[0] : undefined);
  const [heure, setHeure] = useState('19:00');
  const [chaque, setChaque] = useState<boolean>();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const pret = !!type && !!jour && chaque !== undefined && !envoi;

  const ajouter = async () => {
    if (!pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await noterCours({ jour, heure, type, chaque_semaine: chaque });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      fermer();
    } catch {
      setErreur('Le cours n’est pas noté : vérifie ta connexion et réessaie.');
      setEnvoi(false);
    }
  };

  return (
    <>
      <Text style={[styleTitre(28), { color: THEME.texte }]}>J’ai réservé un cours</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>
        Il compte comme un de tes jours d’entraînement : ton programme se refait autour. Ton groupe le voit, pour venir avec toi.
      </Text>

      <Text style={[styleTexte(13, true), styles.capitale, styles.rubrique]}>Quel cours</Text>
      <View style={styles.pastilles}>
        {TYPES.map((t) => (
          <Pastille key={t} libelle={t} choisie={t === type} onPress={() => setType(t)} />
        ))}
      </View>

      <Text style={[styleTexte(13, true), styles.capitale, styles.rubrique]}>Quel jour</Text>
      {jours.length === 0 ? (
        <Text style={[styleTexte(15), { color: THEME.texteDoux }]}>Cette semaine est passée.</Text>
      ) : (
        <View style={styles.pastilles}>
          {jours.map((j) => {
            const [a, m, d] = j.split('-').map(Number);
            const nom = j === aujourdhui ? 'Aujourd’hui' : `${JOURS_COURTS[new Date(a, m - 1, d).getDay()]} ${d}`;
            return <Pastille key={j} libelle={nom} choisie={j === jour} onPress={() => setJour(j)} />;
          })}
        </View>
      )}

      <Text style={[styleTexte(13, true), styles.capitale, styles.rubrique]}>À quelle heure</Text>
      <View style={styles.heure}>
        <Touchable libelle="Un quart d’heure plus tôt" onPress={() => setHeure((h) => decaler(h, -15))} style={[styles.rond, { borderColor: BORDURE }]}>
          <Text style={[styleTitre(24), { color: THEME.texte }]}>−</Text>
        </Touchable>
        <Text style={[styleTitre(34), { color: THEME.texte, minWidth: 130, textAlign: 'center' }]} accessibilityLiveRegion="polite">
          {heureEnClair(heure)}
        </Text>
        <Touchable libelle="Un quart d’heure plus tard" onPress={() => setHeure((h) => decaler(h, 15))} style={[styles.rond, { borderColor: BORDURE }]}>
          <Text style={[styleTitre(24), { color: THEME.texte }]}>+</Text>
        </Touchable>
      </View>

      <Text style={[styleTexte(13, true), styles.capitale, styles.rubrique]}>Toutes les semaines ?</Text>
      <Choix options={[{ valeur: true, libelle: 'Oui' }, { valeur: false, libelle: 'Non, juste celui-ci' }]} valeur={chaque} onChoisir={setChaque} />

      {erreur ? <Text style={[styleTexte(14), { color: THEME.texte, marginTop: 14 }]}>{erreur}</Text> : null}
      <Touchable libelle="Ajouter le cours" onPress={() => void ajouter()} style={[styles.principal, { opacity: pret ? 1 : 0.35 }]}>
        <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>{envoi ? 'Un instant…' : 'Ajouter'}</Text>
      </Touchable>
    </>
  );
}

function Enlever({ id, jour, chaque, titre, heure, fermer }: { id: string; jour: string; chaque: boolean; titre: string; heure: string; fermer: () => void }) {
  const { enleverCours } = useProgramme();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const aujourdhui = jourLocal(new Date());

  const enlever = async (toutes: boolean) => {
    if (envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await enleverCours({ id, chaque_semaine: chaque }, jour, toutes);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      fermer();
    } catch {
      setErreur('Rien n’a changé : vérifie ta connexion et réessaie.');
      setEnvoi(false);
    }
  };

  return (
    <>
      <Text style={[styleTitre(28), { color: THEME.texte }]}>{titre}</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>
        {jourEnClair(jour, aujourdhui)}
        {heure ? ` · ${heureEnClair(heure)}` : ''}
        {chaque ? ' · toutes les semaines' : ''}
      </Text>
      <Text style={[styleTexte(15), { color: THEME.texte, marginTop: 14 }]}>
        Cours annulé ? Enlève-le : ton programme reprend ce jour-là.
      </Text>
      {erreur ? <Text style={[styleTexte(14), { color: THEME.texte, marginTop: 14 }]}>{erreur}</Text> : null}
      <View style={{ marginTop: 18, gap: 10 }}>
        <Bouton libelle={chaque ? 'Enlever cette semaine seulement' : 'Enlever ce cours'} onPress={() => void enlever(false)} />
        {chaque && <Bouton libelle="Enlever cette semaine et les suivantes" onPress={() => void enlever(true)} />}
      </View>
    </>
  );
}

function Bouton({ libelle, onPress }: { libelle: string; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress} style={[styles.secondaire, { borderColor: BORDURE }]}>
      <Icone nom="x" couleur={THEME.texte} taille={18} />
      <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{libelle}</Text>
    </Touchable>
  );
}

function Pastille({ libelle, choisie, onPress }: { libelle: string; choisie: boolean; onPress: () => void }) {
  return (
    <Touchable
      libelle={libelle}
      onPress={onPress}
      style={[styles.pastille, choisie ? { backgroundColor: THEME.accent, borderColor: THEME.accent } : { borderColor: BORDURE }]}
    >
      <Text style={[styleTexte(15, choisie), { color: choisie ? THEME.surAccent : THEME.texte }]}>{libelle}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  rubrique: { color: THEME.texteDoux, marginTop: 22, marginBottom: 10 },
  pastilles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pastille: { height: 40, borderRadius: 20, borderWidth: 1.5, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  heure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  rond: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  principal: { marginTop: 24, height: 54, borderRadius: 27, backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  secondaire: { flexDirection: 'row', gap: 8, height: 50, borderRadius: 25, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
