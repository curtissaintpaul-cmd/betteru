// Pendant l'effort (PRD, section 7, refonte du 22/12) : un exercice à la fois, en grand. « Fait » passe au suivant, ou à la
// série d'après ; « Passer » saute l'exercice ; glisser à droite revient au précédent. Rien n'est minuté.
//
// « Fait » enregistre le poids affiché à côté (celui du tour d'avant, ou de la dernière fois) : on ne le touche que s'il
// change. Sans poids connu, rien n'est inventé, seul le tour est compté. Tout est gardé sur l'iPhone au fur et à mesure.
import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useMemo, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, THEME } from '../../apparence/themes';
import type { Brouillon } from '../../donnees/brouillon';
import { useEtat } from '../../donnees/etat';
import { useSeanceEnCours } from '../../donnees/seanceEnCours';
import { poidsEnClair, poidsPropose, SERIES_MAX } from '../../regles/charges';
import {
  autreExercice,
  blocSuivant,
  cleEtape,
  depart,
  dose,
  enTours,
  lireEtape,
  marquerTour,
  noteDe,
  noterTour,
  oublierNote,
  ouEstOn,
  peutFinir,
  precedente,
  rangEnClair,
  reposApres,
  suivante,
  titreDuBloc,
  toursPrevus,
  type Etape,
} from '../../regles/deroule';
import { confirmer } from '../../ui/confirmer';
import { useMouvementReduit } from '../../ui/Defilement';
import { Icone } from '../../ui/Icone';
import { Vignette } from '../../ui/Illustration';
import { dire } from '../../ui/MotBref';
import { COURBE_RN } from '../../ui/mouvement';
import { FondPose, hautDuFond, PoseGrande, posesDe, PosesDAvance, useBoucle, useLot } from '../../ui/PoseGrande';
import { useTeinteDuHaut } from '../../ui/teinteDuHaut';
import { Touchable } from '../../ui/Touchable';
import { Variantes } from '../../ui/Variantes';
import { Verre } from '../../ui/Verre';
import { revenir as revenirEcran } from '../../ui/revenir';

const ORANGE = '#FF6A2B';
// Le nom tient sur deux lignes ; les plus longs en prennent trois, toujours lisibles à bout de bras.
const tailleNom = (nom: string) => Math.max(19, Math.min(28, Math.floor(1150 / nom.length)));
const ALERTE = THEME.alerte; // l'orange de vigilance, assez foncé pour se lire sur le bleu clair

// Deux appuis trop proches ne comptent qu'une fois : sinon un double appui sur « Fait » validerait aussi l'exercice suivant.
function creerAppui() {
  let dernier = 0;
  return { marquer: () => { dernier = Date.now(); }, tropProche: () => Date.now() - dernier < 350 };
}
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function EnCours() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { width: w, height: h } = useWindowDimensions();
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const { moi } = useEtat();
  const { seance, blocs, deroule, brouillon, modifier } = useSeanceEnCours(id);
  const { cochees, faites, position } = brouillon;
  const [bas, setBas] = useState(300); // hauteur du texte et des boutons, mesurée
  const [choixOuvert, setChoixOuvert] = useState(false);
  const [x] = useState(() => new Animated.Value(0)); // le contenu suit le doigt
  const [visible] = useState(() => new Animated.Value(1));
  const [appui] = useState(creerAppui);

  const gardee = lireEtape(position);
  const etape = gardee && ouEstOn(deroule, gardee) ? gardee : depart(deroule, cochees, faites);
  const ou = etape && ouEstOn(deroule, etape);
  const vu = etape && blocs.flatMap((b) => b.exercices).find((e) => e.exercice.id === etape.exercice);
  const lot = useLot(moi?.sexe ?? 'homme');
  const poses = useMemo(() => posesDe(lot, vu?.exercice.numero ?? null), [lot, vu?.exercice.numero]);
  const opacites = useBoucle(poses.length, reduit);
  useTeinteDuHaut(hautDuFond(poses));

  const suite = etape && suivante(deroule, etape, faites);
  const autre = etape && autreExercice(deroule, etape, faites);
  const vuDe = (e: Etape | null | undefined) => (e ? blocs.flatMap((b) => b.exercices).find((v) => v.exercice.id === e.exercice) : undefined);
  const avant = etape && precedente(deroule, etape, faites);

  // Aller à une étape : le nouvel exercice arrive du côté où on va. Même exercice, série suivante : rien ne bouge.
  const aller = (cible: Etape | null, sens: 1 | -1, maj: (b: Brouillon) => Brouillon = (b) => b) => {
    appui.marquer();
    modifier((b) => ({ ...maj(b), position: cible ? cleEtape(cible) : b.position }));
    x.setValue(0);
    if (!cible) {
      router.push({ pathname: '/seance/valider', params: { id } });
      return;
    }
    if (cible.exercice === etape?.exercice) return;
    visible.setValue(0);
    if (!reduit) {
      x.setValue(sens * 56);
      Animated.timing(x, { toValue: 0, duration: 340, easing: COURBE_RN, useNativeDriver: true }).start();
    }
    Animated.timing(visible, { toValue: 1, duration: 240, easing: COURBE_RN, useNativeDriver: true }).start();
  };

  // Un poids réglé pour un tour qu'on ne fait pas ne reste pas dans l'historique.
  const passer = () => etape && aller(autre, 1, (b) => (b.faites.includes(cleEtape(etape)) ? b : oublierNote(b, etape)));
  const revenir = () => avant && aller(avant, -1);

  // Glisser : à gauche on passe, à droite on revient. Au bout, le contenu résiste au lieu de partir.
  const geste = useMemo(
    () => {
      const retour = () => Animated.spring(x, { toValue: 0, bounciness: 0, speed: 16, useNativeDriver: true }).start();
      return PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => navigation.isFocused() && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: (_, g) => x.setValue(g.dx > 0 && !avant ? g.dx * 0.25 : g.dx),
        onPanResponderRelease: (_, g) => {
          const vise = g.dx + g.vx * 180; // là où le geste allait, pas seulement là où le doigt s'est levé
          const sens = vise < -w * 0.32 ? 1 : vise > w * 0.32 && avant ? -1 : 0;
          if (!sens) return retour();
          Haptics.selectionAsync();
          Animated.timing(x, { toValue: -sens * w, duration: 140, easing: COURBE_RN, useNativeDriver: true }).start(() => (sens === 1 ? passer() : revenir()));
        },
        onPanResponderTerminate: retour,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- passer et revenir ne changent qu'avec l'étape et ce qui est fait
    [x, w, position, faites, deroule, navigation],
  );

  // Une séance disparue, ou vidée par la forme du jour : on revient à sa page, qui l'explique.
  if (!seance || !blocs.length) return <Redirect href={`/seance/${id}`} />;
  if (!etape || !ou || !vu) return <Redirect href={{ pathname: '/seance/valider', params: { id } }} />;

  const { exercice, fiche } = vu;
  const bloc = blocs[ou.bloc].bloc;
  const enBloc = deroule[ou.bloc];
  const cle = cleEtape(etape);
  const fait = faites.includes(cle);
  const note = noteDe(brouillon, etape);
  const poids = note ? note.poids_kg : vu.avecNote ? poidsPropose(brouillon.charges[exercice.id]?.series ?? [], vu.derniere) : undefined;
  const rang = rangEnClair(enBloc, etape);
  const grand = dose(exercice.volume);
  const repos = reposApres(etape, suite, exercice.repos, bloc.repos_entre);
  const entame = faites.some((f) => lireEtape(f)?.exercice === exercice.id) || note !== undefined;
  const changeable = vu.niveau !== 'dure' && !entame && (vu.facile !== undefined || vu.dure !== undefined);

  const haut = Math.max(marges.top, 14) + 2;
  const hautSegments = haut + 58;
  const cadre = { haut: hautSegments + 8, hauteur: Math.max(120, h - bas - hautSegments + 14), largeur: w, ecran: h };

  const valider = () => {
    if (appui.tropProche()) return;
    const { min } = toursPrevus(enBloc, exercice.id);
    const nouveauTour = suite && ouEstOn(deroule, suite)?.bloc === ou.bloc && suite.tour > etape.tour;
    if (nouveauTour) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    aller(suite, 1, (b) => {
      const s = marquerTour(b, etape, true, min);
      const dejaNotes = b.charges[exercice.id]?.series.length ?? 0;
      if (!vu.avecNote || note || poids === undefined || dejaNotes >= SERIES_MAX) return s;
      return noterTour(s, etape, { poids_kg: poids, tout_fait: true }, { numero: exercice.numero, nom: exercice.nom, ...(vu.niveau && { variante: vu.niveau }) });
    });
    if (nouveauTour) dire(majuscule(rangEnClair(enBloc, suite)));
  };
  const annuler = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    modifier((b) => marquerTour(oublierNote(b, etape), etape, false, toursPrevus(enBloc, exercice.id).min));
  };
  const finirBloc = () => {
    if (!appui.tropProche()) aller(blocSuivant(deroule, etape, faites), 1);
  };

  // Une vraie douleur passe avant le pacte : on arrête l'exercice, sans discuter.
  const arreterPourDouleur = async () => {
    const oui = await confirmer(
      'Tu as mal ?',
      'Arrête cet exercice maintenant, le pacte ne compte plus. Si la douleur reste, demande un avis médical.',
      'Arrêter l’exercice',
    );
    if (!oui) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    aller(autre, 1, (b) => ({ ...b, douleurs: [...b.douleurs, exercice.id], cochees: [...new Set([...b.cochees, exercice.id])] }));
  };
  const choisirVariante = (niveau: 'facile' | 'dure' | undefined) => {
    setChoixOuvert(false);
    modifier((b) => {
      const { [exercice.id]: _avant, ...variantes } = b.variantes;
      return { ...b, variantes: niveau ? { ...variantes, [exercice.id]: niveau } : variantes };
    });
  };

  const mouvement = { opacity: visible, transform: [{ translateX: x }] };

  return (
    <View style={styles.page} {...geste.panHandlers}>
      <FondPose poses={poses} opacites={opacites} cadre={cadre} />
      <Animated.View style={[StyleSheet.absoluteFill, mouvement]} accessible accessibilityRole="image" accessibilityLabel={`${exercice.nom}, en images`}>
        <PoseGrande poses={poses} opacites={opacites} cadre={cadre} />
        {/* Sans illustration : les étapes, écrites */}
        {poses.length === 0 && (
          <View style={[styles.etapes, { top: cadre.haut + 74, height: cadre.hauteur - 94 }]}>
            {(fiche?.fiche.etapes ?? []).slice(0, 5).map((e, i) => (
              <View key={i} style={styles.ligne}>
                <Text style={[styleTitre(20), { color: THEME.texteDoux, width: 22 }]}>{i + 1}</Text>
                <Text style={[styleTexte(17), { color: THEME.texte, flex: 1 }]}>{e.texte}</Text>
              </View>
            ))}
          </View>
        )}
      </Animated.View>
      {suite && suite.exercice !== exercice.id && <PosesDAvance poses={posesDe(lot, vuDe(suite)?.exercice.numero ?? null)} />}

      <View style={[styles.haut, { top: haut }]}>
        <Touchable libelle={`${titreDuBloc(bloc)}${rang ? `, ${rang}` : ''}. Voir toute la séance`} onPress={() => router.dismissTo(`/seance/${id}`)} style={{ flexShrink: 1 }}>
          <Verre rayon={22} style={styles.puce}>
            <Text numberOfLines={1} style={[styleTexte(16, true), { color: THEME.texte, flexShrink: 1 }]}>{titreDuBloc(bloc)}</Text>
            {rang ? <Text style={[styleTexte(16, true), { color: THEME.texte }]}>· {rang}</Text> : null}
          </Verre>
        </Touchable>
        <Touchable libelle="Mettre en pause et sortir" onPress={() => revenirEcran(`/seance/${id}`)}>
          <Verre rayon={22} style={styles.rond}>
            <Icone nom="chevron-down" couleur={THEME.texte} epaisseur={2.2} />
          </Verre>
        </Touchable>
      </View>

      <Segments top={hautSegments} blocs={deroule} ici={etape} cochees={cochees} faites={faites} />

      <View style={[styles.haut, { top: hautSegments + 20, alignItems: 'flex-start' }]} pointerEvents="box-none">
        {peutFinir(enBloc, etape.tour) ? (
          <Touchable libelle="J’ai fini ce bloc" onPress={finirBloc}>
            <Verre rayon={22} style={styles.puce}>
              <Icone nom="check" couleur={THEME.texte} taille={18} epaisseur={2.4} />
              <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Bloc fini</Text>
            </Verre>
          </Touchable>
        ) : <View />}
        <View style={{ gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {vu.niveau === 'dure' && !fait && (
              <Touchable libelle={`J’ai mal : arrêter ${exercice.nom}`} onPress={() => void arreterPourDouleur()}>
                <Verre rayon={22} style={styles.puce}>
                  <Text style={[styleTexte(15, true), { color: ALERTE }]}>J’ai mal</Text>
                </Verre>
              </Touchable>
            )}
            {fiche && (
              <Touchable libelle={`Comment faire : ${exercice.nom}`} onPress={() => router.push(`/exercice/${fiche.numero}`)}>
                <Verre rayon={22} style={styles.rond}>
                  <Icone nom="info-circle" couleur={THEME.texte} />
                </Verre>
              </Touchable>
            )}
          </View>
          {changeable && (
            <Touchable libelle={`Choisir une variante de ${vu.prevuTel.nom}`} onPress={() => setChoixOuvert(true)}>
              <Verre rayon={22} style={styles.rond}>
                <Icone nom="arrows-exchange" couleur={THEME.texte} />
              </Verre>
            </Touchable>
          )}
        </View>
      </View>

      <View style={[styles.bas, { paddingBottom: Math.max(marges.bottom, 16) }]} onLayout={(e) => setBas(Math.round(e.nativeEvent.layout.height))}>
        <Animated.View style={mouvement}>
          {vu.niveau && <Text style={[styleTexte(14, true), { color: THEME.texteDoux }]}>{vu.niveau === 'dure' ? 'Variante dure, pacte signé' : 'Variante plus facile'}</Text>}
          <Text numberOfLines={3} style={[styleTitre(tailleNom(exercice.nom)), { color: THEME.texte }]}>{exercice.nom}</Text>
          {vu.avertir && <Text style={[styleTexte(15, true), { color: ALERTE, marginTop: 4 }]}>Si ça tire, on arrête.</Text>}
          {exercice.note ? <Text numberOfLines={3} style={[styleTexte(15), { color: THEME.texte, marginTop: 4 }]}>{exercice.note}</Text> : null}
          <View style={styles.mesure}>
            <View style={styles.dose} accessible accessibilityLabel={exercice.volume ?? undefined}>
              {grand ? (
                <>
                  <Text allowFontScaling={false} style={[styleTitre(tailleDose(grand.chiffre), true), { color: THEME.texte, lineHeight: undefined, marginBottom: -tailleDose(grand.chiffre) * 0.16 }]}>{grand.chiffre}</Text>
                  <Text style={[styleTexte(15, true), { color: THEME.texte, flex: 1 }]}>{grand.unite}</Text>
                </>
              ) : exercice.volume ? (
                <Text style={[styleTitre(24), { color: THEME.texte }]}>{majuscule(exercice.volume)}</Text>
              ) : null}
            </View>
            {vu.avecNote && (
              <Touchable
                libelle={`Poids : ${poids === undefined ? 'à noter' : poidsEnClair(poids)}. Changer`}
                onPress={() => router.push({ pathname: '/seance/noter', params: { id, etape: cle } })}
              >
                <Verre rayon={25} style={styles.poids}>
                  <Text style={[styleTexte(poids === null ? 15 : 18, true), { color: THEME.texte }]}>{poids === undefined ? 'Poids' : poidsEnClair(poids)}</Text>
                  <Icone nom="chevron-right" couleur={THEME.texte} taille={18} epaisseur={2.4} />
                </Verre>
              </Touchable>
            )}
          </View>
          {repos && <Text style={[styleTexte(14), { color: THEME.texte, marginTop: 8 }]}>{repos}</Text>}
        </Animated.View>

        <View style={styles.boutons}>
          <Touchable libelle={fait ? 'Suivant' : `Fait : ${exercice.nom}${rang ? `, ${rang}` : ''}`} onPress={fait ? () => aller(suite, 1) : valider} style={styles.fait}>
            {!fait && <Icone nom="check" couleur={THEME.surAccent} taille={24} epaisseur={2.4} />}
            <Text style={[styleTexte(19, true), { color: THEME.surAccent }]}>{fait ? 'Suivant' : 'Fait'}</Text>
          </Touchable>
          {fait ? (
            <Touchable libelle="Pas fait : annuler ce tour" onPress={annuler}>
              <Verre rayon={32} style={[styles.passer, { justifyContent: 'center' }]}>
                <Text style={[styleTexte(14, true), { color: THEME.texte }]}>Pas fait</Text>
              </Verre>
            </Touchable>
          ) : (
            <Touchable libelle={autre ? `Passer à : ${vuDe(autre)?.exercice.nom}` : 'Passer et finir la séance'} onPress={() => !appui.tropProche() && passer()}>
              <Verre rayon={32} style={styles.passer}>
                {autre && <Vignette numero={vuDe(autre)?.exercice.numero ?? null} nom="" largeur={52} hauteur={52} rayon={26} />}
                <Text style={[styleTexte(14, true), { color: THEME.texte, flex: 1, textAlign: 'center' }]}>Passer</Text>
              </Verre>
            </Touchable>
          )}
        </View>
      </View>

      {choixOuvert && (
        <View style={[StyleSheet.absoluteFill, styles.voile]} accessibilityViewIsModal>
          <Touchable libelle="Fermer les variantes" onPress={() => setChoixOuvert(false)} style={{ flex: 1 }}>{null}</Touchable>
          <View style={[styles.choix, { paddingBottom: Math.max(marges.bottom, 16) + 8 }]}>
            <Text style={[styleTitre(26), { color: THEME.texte }]}>Une autre version ?</Text>
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4, marginBottom: 16 }]}>Pour le même temps.</Text>
            <Variantes exercice={vu.prevuTel} facile={vu.facile} dure={vu.dure} choix={vu.niveau} onChoisir={choisirVariante} />
          </View>
        </View>
      )}
    </View>
  );
}

// « 12 » en très grand, « 20 à 30 » un peu moins : la dose tient toujours à côté du poids.
function tailleDose(chiffre: string): number {
  return chiffre.length <= 2 ? 92 : chiffre.length <= 4 ? 68 : 44;
}

// Un trait par exercice, un espace entre les blocs : fait en noir, l'actuel en orange. Dans un circuit, les traits du bloc
// repartent à zéro à chaque tour.
type PropsSegments = { top: number; blocs: Parameters<typeof depart>[0]; ici: Etape; cochees: readonly string[]; faites: readonly string[] };

function Segments({ top, blocs, ici, cochees, faites }: PropsSegments) {
  const total = blocs.reduce((n, b) => n + b.exercices.length, 0);
  const passes = blocs.flatMap((b) => b.exercices).filter((e) => cochees.includes(e.id)).length;
  return (
    <View style={[styles.segments, { top }]} accessible accessibilityLabel={`Exercices faits : ${passes} sur ${total}`}>
      {blocs.map((b, i) => {
        const duTour = enTours(b) && b.exercices.some((e) => e.id === ici.exercice);
        return (
          <View key={i} style={[styles.groupe, { flex: b.exercices.length }]}>
            {b.exercices.map((e) => {
              const passe = duTour ? faites.includes(cleEtape({ exercice: e.id, tour: ici.tour })) : cochees.includes(e.id);
              return <View key={e.id} style={[styles.segment, { backgroundColor: e.id === ici.exercice ? ORANGE : passe ? THEME.texte : encre(0.16) }]} />;
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  haut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  puce: { height: 44, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', gap: 5 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segments: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', gap: 9 },
  groupe: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  etapes: { position: 'absolute', left: 24, right: 24, justifyContent: 'center', gap: 12 },
  ligne: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20 },
  mesure: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 10 },
  dose: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  poids: { height: 50, paddingLeft: 18, paddingRight: 13, flexDirection: 'row', alignItems: 'center', gap: 6 },
  boutons: { flexDirection: 'row', gap: 10, marginTop: 16, marginHorizontal: -4 },
  fait: { flex: 1, height: 64, borderRadius: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: THEME.accent },
  passer: { width: 122, height: 64, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center' },
  voile: { backgroundColor: 'rgba(12,13,16,0.28)' },
  choix: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 24, backgroundColor: THEME.fond },
});
