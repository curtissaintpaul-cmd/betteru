// « J'ai réservé un cours » (demande de Curtis, 18/12 ; refonte du 22/12) : une phrase à compléter, un mot à la fois.
// Ouverte depuis l'onglet Semaine d'un proche. Le cours prend un de ses jours d'entraînement : le programme de base se
// refait autour (src/regles/base.ts). Le groupe le voit : rien n'est donc choisi à sa place, un mot reste vide tant
// qu'on ne l'a pas touché, et on demande à chaque fois si le cours revient toutes les semaines.
// Avec `id` : le cours déjà noté, à enlever (cette semaine seulement, ou celle-ci et les suivantes).
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeSalle } from '../apparence/affiches';
import { styleTexte, styleTitre } from '../apparence/polices';
import { MENTHE, THEME } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { useProgramme } from '../donnees/programme';
import { heureEnClair } from '../regles/base';
import { ajouterJours, jourEnClair } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { Fermer } from '../ui/Fermer';
import { Icone } from '../ui/Icone';
import { dire } from '../ui/MotBref';
import { SceneFixe } from '../ui/SceneRelief';
import { Touchable } from '../ui/Touchable';

const TYPES = ['CrossFit', 'Haltérophilie', 'Gymnastique', 'Hyrox', 'Mobilité', 'Autre'];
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
      <SceneDuCours />
      <View style={{ alignItems: 'flex-end' }}><Fermer onPress={fermer} /></View>
      <Enlever id={params.id} jour={params.jour} chaque={params.chaque === '1'} titre={params.titre ?? 'Cours'} heure={params.heure ?? ''} fermer={fermer} />
    </ScrollView>
  );
}

// Le haut de la fiche d'un cours noté : la même scène que sur Aujourd'hui, qui s'éteint dans la page.
function SceneDuCours() {
  const { width: w, height: h } = useWindowDimensions();
  const { moi } = useEtat();
  const sexe = moi?.sexe === 'femme' ? 'femme' : 'homme';
  return (
    <View pointerEvents="none" style={[styles.scene, { height: Math.min(520 * (w / 393), h - 330) }]}>
      <SceneFixe sexe={sexe} scene={{ cle: 'cours', decor: decorDeSalle(moi?.sport), miroir: true, mot: 'COURS', libelle: 'Ton avatar, en cours' }} remonte={40} />
      <LinearGradient colors={['rgba(238,240,243,0)', THEME.fond]} style={styles.fondu} />
    </View>
  );
}

// Les quatre mots de la phrase, dans l'ordre où on les choisit.
type Mot = 'type' | 'jour' | 'heure' | 'chaque';
const ORDRE: readonly Mot[] = ['type', 'jour', 'heure', 'chaque'];
const QUESTIONS: Record<Mot, string> = { type: 'Quel cours ?', jour: 'Quel jour ?', heure: 'À quelle heure ?', chaque: 'Il revient toutes les semaines ?' };

function Ajouter({ semaine, fermer }: { semaine?: string; fermer: () => void }) {
  const marges = useSafeAreaInsets();
  const { noterCours } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  // Les jours de cette semaine à partir d'aujourd'hui (un cours passé ne change plus rien).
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
      setErreur('Le cours n’est pas noté : vérifie ta connexion et réessaie.');
      setEnvoi(false);
    }
  };

  const mot = (cle: Mot, valeur: string | undefined, vide: string, apres = '', avant = '') => (
    <View style={styles.motEtPoint}>
      {avant ? <Text style={[styleTitre(36), { color: THEME.texte, marginRight: 9 }]}>{avant}</Text> : null}
      <Touchable libelle={`${QUESTIONS[cle]} ${valeur ?? 'Pas encore choisi'}`} choisi={ouvert === cle} onPress={() => setOuvert(cle)} style={[styles.mot, { backgroundColor: ouvert === cle ? THEME.accent : valeur ? MENTHE : '#FFFFFF' }]}>
        <Text style={[styleTitre(36), { color: ouvert === cle ? THEME.surAccent : valeur ? THEME.texte : THEME.texteDoux }]} numberOfLines={1} adjustsFontSizeToFit>{valeur ?? vide}</Text>
      </Touchable>
      {apres ? <Text style={[styleTitre(36), { color: THEME.texte }]}>{apres}</Text> : null}
    </View>
  );
  const dit = (texte: string) => texte.split(' ').map((m, i) => <Text key={`${m}-${i}`} style={[styleTitre(36), { color: THEME.texte }]}>{m}</Text>);
  const autre = type === 'Autre';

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
          {dit(autre ? 'J’ai réservé un' : type === 'Haltérophilie' ? 'J’ai réservé un cours d’' : 'J’ai réservé un cours de')}
          {mot('type', autre ? 'autre cours' : type === 'Haltérophilie' ? 'haltérophilie' : type, 'quoi ?')}
          {mot('jour', jour && nomJour(jour), 'quand ?')}
          {mot('heure', heure && heureEnClair(heure), 'quelle heure ?', ',', 'à')}
          {mot('chaque', chaque === undefined ? undefined : chaque ? 'chaque semaine' : 'juste cette fois', 'une fois ?', '.')}
        </View>

        <View>
          <Text style={[styleTexte(16, true), { color: THEME.texte, marginBottom: 10 }]}>{QUESTIONS[ouvert]}</Text>
          <View style={styles.options}>
            {ouvert === 'type' && TYPES.map((t) => <Pastille key={t} libelle={t} choisie={t === type} onPress={choisir(() => setType(t))} />)}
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
        <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 12 }]}>Ton programme se refait autour. Ton groupe le voit, pour venir avec toi.</Text>
        {erreur ? <Text style={[styleTexte(15, true), { color: THEME.texte, marginTop: 12 }]}>{erreur}</Text> : null}
        <Touchable libelle="Ajouter le cours" desactive={!pret} onPress={() => void ajouter()} style={[styles.principal, { opacity: pret ? 1 : 0.35 }]}>
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>{envoi ? 'Un instant…' : 'Ajouter'}</Text>
        </Touchable>
      </View>
    </View>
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
      <View style={{ marginTop: 'auto' }}>
        <Text accessibilityRole="header" style={[styleTitre(44), { color: THEME.texte }]}>{titre}</Text>
        <Text style={[styleTexte(17, true), { color: THEME.texte, marginTop: 8 }]}>
          {[jourEnClair(jour, aujourdhui).replace(/^./, (l) => l.toUpperCase()), heure && heureEnClair(heure), chaque && 'toutes les semaines'].filter(Boolean).join(' · ')}
        </Text>
        <Text style={[styleTexte(16), { color: THEME.texteDoux, marginTop: 14 }]}>Cours annulé ? Enlève-le : ton programme reprend ce jour-là.</Text>
      </View>
      {erreur ? <Text style={[styleTexte(14), { color: THEME.texte, marginTop: 14 }]}>{erreur}</Text> : null}
      <View style={{ gap: 10 }}>
        <Bouton libelle={chaque ? 'Enlever cette semaine seulement' : 'Enlever ce cours'} onPress={() => void enlever(false)} />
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
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 160, alignContent: 'flex-start' },
  pastille: { height: 48, borderRadius: 24, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  principal: { marginTop: 16, height: 58, borderRadius: 29, backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  secondaire: { flexDirection: 'row', gap: 8, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
});
