// Ajouter soi-même une séance (demandes de Curtis, 18/12 et 24/12) : une phrase à compléter, un mot à la fois. Ouverte par
// le « + » de l'onglet Semaine. Un cours réservé prend un des jours d'entraînement d'un programme de base, qui se refait
// autour, et l'équipe le voit ; une séance à soi (course, muscu…) s'ajoute sans rien bouger, et reste privée
// (src/regles/base.ts). Rien n'est choisi à la place de la personne : un mot reste vide tant qu'on ne l'a pas touché.
// Avec `id` : la séance déjà notée, à enlever (cette semaine seulement, ou celle-ci et les suivantes).
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeCourse, decorDeSalle } from '../apparence/affiches';
import { styleTexte, styleTitre } from '../apparence/polices';
import { MENTHE, SUR_MENTHE, THEME } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { useProgramme } from '../donnees/programme';
import { COURS, direLaSeance, estASoi, heureEnClair, SEANCES_A_SOI } from '../regles/base';
import { ajouterJours, estDeBase, jourEnClair } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { Fermer } from '../ui/Fermer';
import { Fondu } from '../ui/Fondu';
import { Icone } from '../ui/Icone';
import { dire } from '../ui/MotBref';
import { SceneFixe } from '../ui/SceneRelief';
import { Touchable } from '../ui/Touchable';

const TYPES = [
  { groupe: 'Une séance à toi', types: SEANCES_A_SOI },
  { groupe: 'Un cours réservé', types: COURS },
];
const nomDuType = (t: string) => ({ Séance: 'Autre séance', Autre: 'Autre cours' })[t] ?? t;
const HEURES = ['07:00', '12:00', '18:00', '19:00', '20:00'];

const decaler = (heure: string, minutes: number) => {
  const [h, m] = heure.split(':').map(Number);
  const t = Math.min(22 * 60, Math.max(5 * 60, h * 60 + m + minutes));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

export default function FeuilleCours() {
  const marges = useSafeAreaInsets();
  const params = useLocalSearchParams<{ semaine?: string; id?: string; jour?: string; chaque?: string; titre?: string; heure?: string }>();
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));
  if (!params.id || !params.jour) return <Ajouter semaine={params.semaine} fermer={fermer} />;
  return (
    <ScrollView style={{ backgroundColor: THEME.fond }} contentContainerStyle={[styles.page, { paddingBottom: marges.bottom + 20 }]} showsVerticalScrollIndicator={false}>
      <SceneDuCours titre={params.titre ?? 'Cours'} />
      <View style={{ alignItems: 'flex-end' }}><Fermer onPress={fermer} /></View>
      <Enlever id={params.id} jour={params.jour} chaque={params.chaque === '1'} titre={params.titre ?? 'Cours'} heure={params.heure ?? ''} fermer={fermer} />
    </ScrollView>
  );
}

// Le haut de la fiche d'une séance notée : la même scène que sur Aujourd'hui, qui s'éteint dans la page.
function SceneDuCours({ titre }: { titre: string }) {
  const { width: w, height: h } = useWindowDimensions();
  const { moi } = useEtat();
  const sexe = moi?.sexe === 'femme' ? 'femme' : 'homme';
  const course = titre === 'Course';
  return (
    <View pointerEvents="none" style={[styles.scene, { height: Math.min(520 * (w / 393), h - 330) }]}>
      <SceneFixe sexe={sexe} scene={{ cle: 'cours', decor: course ? decorDeCourse(moi?.sport) : decorDeSalle(moi?.sport), miroir: !course, mot: course ? 'GO' : estASoi(titre) ? titre.toUpperCase() : 'COURS', libelle: `Ton avatar : ${titre}` }} remonte={40} />
      <Fondu style={styles.fondu} />
    </View>
  );
}

// Les quatre mots de la phrase, dans l'ordre où on les choisit.
type Mot = 'type' | 'jour' | 'heure' | 'chaque';
const ORDRE: readonly Mot[] = ['type', 'jour', 'heure', 'chaque'];
const QUESTIONS: Record<Mot, string> = { type: 'Quelle séance ?', jour: 'Quel jour ?', heure: 'À quelle heure ?', chaque: 'Toutes les semaines ?' };

function Ajouter({ semaine, fermer }: { semaine?: string; fermer: () => void }) {
  const marges = useSafeAreaInsets();
  const { programme, noterCours } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  // Les jours de cette semaine à partir d'aujourd'hui (une séance passée ne change plus rien).
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(semaine ?? aujourdhui, i)).filter((j) => j >= aujourdhui);
  const [type, setType] = useState<string>();
  const [jour, setJour] = useState<string | undefined>(jours.length === 1 ? jours[0] : undefined);
  const [heure, setHeure] = useState<string>();
  const [chaque, setChaque] = useState<boolean>();
  const [ouvert, setOuvert] = useState<Mot>('type');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const pret = !!type && !!jour && !!heure && chaque !== undefined && !envoi;

  const nomJour = (j: string) => (j === aujourdhui ? 'aujourd’hui' : jourEnClair(j, null).split(' ').slice(0, 2).join(' '));
  const suivant = () => setOuvert(ORDRE[Math.min(ORDRE.length - 1, ORDRE.indexOf(ouvert) + 1)]);
  const choisir = (poser: () => void) => () => {
    poser();
    suivant();
  };

  const ajouter = async () => {
    if (!pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await noterCours({ jour, heure, type, chaque_semaine: chaque });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      fermer();
      dire(`${type === 'Autre' ? 'Cours' : type} ${nomJour(jour)}, c’est noté`);
    } catch {
      setErreur('La séance n’est pas notée : vérifie ta connexion et réessaie.');
      setEnvoi(false);
    }
  };

  const mot = (cle: Mot, valeur: string | undefined, vide: string, apres = '', avant = '') => (
    <View style={styles.motEtPoint}>
      {avant ? <Text style={[styleTitre(36), { color: THEME.texte, marginRight: 9 }]}>{avant}</Text> : null}
      <Touchable libelle={`${QUESTIONS[cle]} ${valeur ?? 'Pas encore choisi'}`} choisi={ouvert === cle} onPress={() => setOuvert(cle)} style={[styles.mot, { backgroundColor: ouvert === cle ? THEME.accent : valeur ? MENTHE : THEME.carte }]}>
        <Text style={[styleTitre(36), { color: ouvert === cle ? THEME.surAccent : valeur ? SUR_MENTHE : THEME.texteDoux }]} numberOfLines={1} adjustsFontSizeToFit>{valeur ?? vide}</Text>
      </Touchable>
      {apres ? <Text style={[styleTitre(36), { color: THEME.texte }]}>{apres}</Text> : null}
    </View>
  );
  const dit = (texte: string) => texte.split(' ').map((m, i) => <Text key={`${m}-${i}`} style={[styleTitre(36), { color: THEME.texte }]}>{m}</Text>);
  const phrase = direLaSeance(type);
  const cours = type !== undefined && !estASoi(type);

  const croix = <View style={{ alignItems: 'flex-end' }}><Fermer onPress={fermer} /></View>;

  if (jours.length === 0) {
    return (
      <View style={[styles.page, { backgroundColor: THEME.fond, justifyContent: 'flex-start' }]}>
        {croix}
        <Text style={[styleTitre(30), { color: THEME.texte }]}>Cette semaine est passée.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: THEME.fond }}>
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        {croix}
        <View style={styles.phrase}>
          {dit(phrase.debut)}
          {mot('type', phrase.mot, 'quoi ?')}
          {mot('jour', jour && nomJour(jour), 'quand ?')}
          {mot('heure', heure && heureEnClair(heure), 'quelle heure ?', ',', 'à')}
          {mot('chaque', chaque === undefined ? undefined : chaque ? 'chaque semaine' : 'juste cette fois', 'une fois ?', '.')}
        </View>

        <View>
          {ouvert === 'type' ? TYPES.map(({ groupe, types }, i) => (
            <View key={groupe} style={i > 0 && { marginTop: 18 }}>
              <Text style={[styleTexte(16, true), styles.question]}>{groupe}</Text>
              <View style={styles.rangee}>{types.map((t) => <Pastille key={t} libelle={nomDuType(t)} choisie={t === type} onPress={choisir(() => setType(t))} />)}</View>
            </View>
          )) : <Text style={[styleTexte(16, true), styles.question]}>{QUESTIONS[ouvert]}</Text>}
          <View style={[styles.rangee, ouvert !== 'type' && styles.options]}>
            {ouvert === 'jour' && jours.map((j) => <Pastille key={j} libelle={nomJour(j)} choisie={j === jour} onPress={choisir(() => setJour(j))} />)}
            {ouvert === 'heure' && (
              <>
                {HEURES.map((h) => <Pastille key={h} libelle={heureEnClair(h)} choisie={h === heure} onPress={choisir(() => setHeure(h))} />)}
                <Pastille libelle="− 15 min" choisie={false} onPress={() => setHeure((h) => decaler(h ?? '18:00', -15))} />
                <Pastille libelle="+ 15 min" choisie={false} onPress={() => setHeure((h) => decaler(h ?? '18:00', 15))} />
              </>
            )}
            {ouvert === 'chaque' && (
              <>
                <Pastille libelle="Juste cette fois" choisie={chaque === false} onPress={() => setChaque(false)} />
                <Pastille libelle="Chaque semaine" choisie={chaque === true} onPress={() => setChaque(true)} />
              </>
            )}
          </View>
        </View>
      </ScrollView>
      {/* Le bouton reste sous le pouce, même sur un petit iPhone où la phrase défile. */}
      <View style={{ paddingHorizontal: 20, paddingBottom: marges.bottom + 20 }}>
        <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 12 }]}>
          {!type
            ? 'Elle entre dans ta semaine.'
            : `${cours && estDeBase(programme?.id ?? '') ? 'Ton programme se refait autour.' : 'Le reste de ta semaine ne bouge pas.'}${cours ? ' Ton équipe le voit, pour venir avec toi.' : ''}`}
        </Text>
        {erreur ? <Text style={[styleTexte(15, true), { color: THEME.texte, marginTop: 12 }]}>{erreur}</Text> : null}
        <Touchable libelle="Ajouter la séance" desactive={!pret} onPress={() => void ajouter()} style={[styles.principal, { opacity: pret ? 1 : 0.35 }]}>
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>{envoi ? 'Un instant…' : 'Ajouter'}</Text>
        </Touchable>
      </View>
    </View>
  );
}

function Enlever({ id, jour, chaque, titre, heure, fermer }: { id: string; jour: string; chaque: boolean; titre: string; heure: string; fermer: () => void }) {
  const { programme, enleverCours } = useProgramme();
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
      <View style={{ marginTop: 'auto' }}>
        <Text accessibilityRole="header" style={[styleTitre(44), { color: THEME.texte }]}>{titre}</Text>
        <Text style={[styleTexte(17, true), { color: THEME.texte, marginTop: 8 }]}>
          {[jourEnClair(jour, aujourdhui).replace(/^./, (l) => l.toUpperCase()), heure && heureEnClair(heure), chaque && 'toutes les semaines'].filter(Boolean).join(' · ')}
        </Text>
        <Text style={[styleTexte(16), { color: THEME.texteDoux, marginTop: 14 }]}>{estASoi(titre) ? 'Plus envie, plus le temps ? Enlève-la, le reste ne bouge pas.' : `Cours annulé ? Enlève-le${estDeBase(programme?.id ?? '') ? ' : ton programme reprend ce jour-là' : ''}.`}</Text>
      </View>
      {erreur ? <Text style={[styleTexte(14), { color: THEME.texte, marginTop: 14 }]}>{erreur}</Text> : null}
      <View style={{ gap: 10 }}>
        <Bouton libelle={chaque ? 'Enlever cette semaine seulement' : estASoi(titre) ? 'Enlever cette séance' : 'Enlever ce cours'} onPress={() => void enlever(false)} />
        {chaque && <Bouton libelle="Enlever cette semaine et les suivantes" onPress={() => void enlever(true)} />}
      </View>
    </>
  );
}

function Bouton({ libelle, onPress }: { libelle: string; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress} style={styles.secondaire}>
      <Icone nom="x" couleur={THEME.texte} taille={18} />
      <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{libelle}</Text>
    </Touchable>
  );
}

function Pastille({ libelle, choisie, onPress }: { libelle: string; choisie: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} choisi={choisie} onPress={onPress} style={[styles.pastille, choisie && { backgroundColor: THEME.accent }]}>
      <Text style={[styleTexte(16, true), { color: choisie ? THEME.surAccent : THEME.texte }]}>{libelle}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingTop: 16, paddingHorizontal: 20, justifyContent: 'space-between', gap: 28 },
  scene: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  fondu: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 200 },
  phrase: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 9, rowGap: 8, marginBottom: 'auto' },
  motEtPoint: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  mot: { flexShrink: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  question: { color: THEME.texte, marginBottom: 10 },
  rangee: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignContent: 'flex-start' },
  options: { minHeight: 160 },
  pastille: { height: 48, borderRadius: 24, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
  principal: { marginTop: 16, height: 58, borderRadius: 29, backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  secondaire: { flexDirection: 'row', gap: 8, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
});
