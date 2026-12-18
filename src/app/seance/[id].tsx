// La séance (PRD, section 7). Elle s'ouvre en zoom depuis sa carte, puis se transforme sur place :
// « Avant » (expliquée : difficulté, muscles ciblés, à quoi sert chaque exercice, charge de la
// dernière fois) → « Pendant » (liste allégée, une case à cocher par exercice).
// Tant que rien n'est coché ni noté, on peut revenir à « Avant » (« Revoir les explications »), et
// refermer la séance la remet d'elle-même à « Avant » (Curtis, 28/11 : séance ouverte pour voir,
// les explications n'étaient plus accessibles).
// On la referme en glissant vers le bas ou avec la croix : elle repart dans sa carte.
//
// Pendant la séance, toucher un exercice du travail principal ouvre sa note, tour par tour (poids,
// toutes les reps ou non) : on le touche après chaque tour, il se coche tout seul au dernier. Les
// autres exercices se cochent simplement. Cases et notes sont gardées sur l'iPhone au fur et à
// mesure (brouillon) : refermer la séance ou quitter Expo Go ne perd rien, on reprend en la
// rouvrant le même jour.
//
// Seconde barrière de prudence : un exercice dont la fiche n'est pas permise au profil n'est pas
// montré (la préparation et la base l'ont déjà écarté ; ceci au cas où).
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, GRIS_FORME, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { cleBrouillon, lireBrouillonEnMemoire, useBrouillon } from '../../donnees/brouillon';
import { useEtat } from '../../donnees/etat';
import { useSeanceDuJour } from '../../donnees/forme';
import { avecAvertissement } from '../../regles/bibliotheque';
import { aNoter, derniereCharge, estBlocDeTravail, maxSeries, resumeCharge, seriesPrevues } from '../../regles/charges';
import { difficulteEnClair, musclesCibles } from '../../regles/explication';
import { phraseVersion } from '../../regles/forme';
import { avecVariante, exercicesVisibles, jourEnClair, variantePermise, type Bloc, type ExercicePrevu, type NiveauVariante } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { aUneIcone, IconeExercice } from '../../ui/Illustration';
import { APPARITION, arrivee, COURBE, DUREE, GLISSEMENT } from '../../ui/mouvement';
import { confirmer } from '../../ui/confirmer';
import { Repos } from '../../ui/Repos';
import { Touchable } from '../../ui/Touchable';
import { Variantes } from '../../ui/Variantes';
import { Verre } from '../../ui/Verre';

const FONDU_ENTREE = FadeIn.duration(DUREE.normale).easing(COURBE);
const FONDU_SORTIE = FadeOut.duration(DUREE.rapide);
const AVERTISSEMENT = '#E8833A';
const THEMES: Record<string, string> = { abdos: 'abdos', dos: 'dos', isometrie: 'isométrie', mobilite: 'mobilité' };

export default function EcranSeance() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { seance, complete, adaptation, aujourdhui: duJour } = useSeanceDuJour(id);
  const marges = useSafeAreaInsets();
  const { compte, validations } = useEtat();
  const aujourdhui = jourLocal(new Date());
  const cleSeance = compte && seance ? cleBrouillon(compte, seance.id, aujourdhui) : null;
  const [brouillon, modifier] = useBrouillon(cleSeance);
  const enCours = brouillon.commenceLe !== null;
  const cochees = new Set(brouillon.cochees);
  // Rien de fait : aucune case cochée, aucun tour noté.
  const rienFait = brouillon.cochees.length === 0 && Object.keys(brouillon.charges).length === 0;
  const pasCommencee = () => modifier((b) => ({ ...b, commenceLe: null }));

  // Refermer une séance ouverte sans rien y faire la remet à « Avant » (lu dans le brouillon au
  // moment de refermer, pas dans l'écran, qui peut avoir un temps de retard).
  useEffect(
    () => () => {
      if (!cleSeance) return;
      const b = lireBrouillonEnMemoire(cleSeance);
      if (b.commenceLe !== null && b.cochees.length === 0 && Object.keys(b.charges).length === 0) {
        modifier((avant) => ({ ...avant, commenceLe: null }));
      }
    },
    [cleSeance, modifier],
  );
  const bibliotheque = useBibliotheque();
  // Un seul repos décompté à la fois (#88), et un seul choix de variante ouvert (#91).
  const [repos, setRepos] = useState<{ cle: string; fin: number } | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(null);

  if (!seance) {
    return (
      <View style={[styles.page, styles.centre]}>
        <FondFlou />
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Cette séance n’est plus au programme.</Text>
        <Touchable libelle="Revenir" onPress={() => router.back()} style={[styles.bouton, { backgroundColor: THEME.accent, alignSelf: 'stretch', margin: 20 }]}>
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Revenir</Text>
        </Touchable>
      </View>
    );
  }

  // Un profil prudent ne voit que les exercices de SA bibliothèque. Tant qu'elle n'est pas sur
  // l'iPhone, on ne montre rien plutôt que de montrer trop.
  const prudentSansBibliotheque = bibliotheque.prudent && bibliotheque.statut !== 'prete';
  const permise = (numero: number) => !bibliotheque.prudent || bibliotheque.trouver(numero) !== undefined;
  const vigilanceDe = (numero: number) => bibliotheque.trouver(numero)?.vigilance;
  const blocs = seance.blocs.map((bloc) => ({ bloc, ...exercicesVisibles(bloc, bibliotheque.prudent, permise) }));
  const retires = blocs.reduce((n, b) => n + b.retires, 0);
  const total = blocs.reduce((n, b) => n + b.visibles.length, 0);

  const noter = (exercice: ExercicePrevu) =>
    router.push({ pathname: '/seance/noter', params: { id: seance.id, exercice: exercice.id } });

  // Exercice à noter : sa note s'ouvre sur le tour suivant (elle le coche au dernier tour, ou avec
  // « Fait, sans noter »). Les autres (échauffement, mobilité…) se cochent simplement.
  const basculer = (exercice: ExercicePrevu, avecNote: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const deja = cochees.has(exercice.id);
    if (avecNote) {
      noter(exercice);
      return;
    }
    modifier((b) => ({ ...b, cochees: deja ? b.cochees.filter((c) => c !== exercice.id) : [...b.cochees, exercice.id] }));
  };

  const ouvrirFiche = (numero: number) => router.push(`/exercice/${numero}`);

  const lancerRepos = (cle: string) => (fin: number | null) => setRepos(fin === null ? null : { cle, fin });
  const repos_ = (cle: string, texte: string, quand: string, retrait: number) => (
    <Repos texte={texte} quand={quand} actif={enCours} retrait={retrait} fin={repos?.cle === cle ? repos.fin : null} onLancer={lancerRepos(cle)} />
  );

  const choisirVariante = (exercice: ExercicePrevu, niveau: NiveauVariante | undefined) => {
    setOuverte(null);
    modifier((b) => {
      const variantes = { ...b.variantes };
      if (niveau) variantes[exercice.id] = niveau;
      else delete variantes[exercice.id];
      return { ...b, variantes };
    });
  };

  // Une vraie douleur passe avant le pacte : on arrête l'exercice, sans discuter.
  const arreterPourDouleur = async (exercice: ExercicePrevu) => {
    const oui = await confirmer(
      'Tu as mal ?',
      'Arrête cet exercice maintenant, le pacte ne compte plus. Si la douleur reste, demande un avis médical.',
      'Arrêter l’exercice',
    );
    if (!oui) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    modifier((b) => ({
      ...b,
      douleurs: [...b.douleurs, exercice.id],
      cochees: b.cochees.includes(exercice.id) ? b.cochees : [...b.cochees, exercice.id],
    }));
  };
  // La variante dure seulement sur la séance complète : pas quand la forme du jour l'a allégée.
  const dureProposee = !adaptation || adaptation.version === 'complete';

  // Bureau ou salle (Curtis, 18/12) : tous les exercices changent d'un coup, tant que rien n'est fait.
  // Les variantes choisies (repérées par exercice) ne suivent pas : on repart de la séance prévue.
  const bureau = brouillon.bureau;
  const choisirLieu = (versBureau: boolean) => {
    if (versBureau === bureau || !rienFait) return;
    Haptics.selectionAsync();
    setOuverte(null);
    setRepos(null);
    modifier((b) => ({ ...b, bureau: versBureau, variantes: {} }));
  };

  const commencer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    modifier((b) => ({ ...b, commenceLe: b.commenceLe ?? new Date().toISOString() }));
  };

  const terminer = () => router.push({ pathname: '/seance/valider', params: { id: seance.id } });

  const quand = seance.exemple ? 'Séance du jour · exemple' : jourEnClair(seance.jour, aujourdhui);
  const details = [
    seance.duree_min ? `${seance.duree_min} min` : undefined,
    difficulteEnClair(seance.difficulte),
    `${total} exercice${total > 1 ? 's' : ''}`,
    seance.exemple ? 'séance T01 reçue, en attendant ton programme' : undefined,
  ].filter(Boolean);
  // Muscles ciblés : d'après les fiches du travail principal (rien si les fiches ne disent rien).
  const muscles = prudentSansBibliotheque
    ? []
    : musclesCibles(
        blocs.map(({ bloc, visibles }) => ({ ...bloc, exercices: visibles })),
        (numero) => bibliotheque.trouver(numero)?.fiche.muscles.liste,
        estBlocDeTravail,
      );

  return (
    <View style={styles.page}>
      <FondFlou />

      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.barreHaut}>
          {complete?.bureau ? (
            <Verre theme={THEME} rayon={22} liquide style={[styles.lieux, !rienFait && { opacity: 0.6 }]}>
              {([['Salle', false], ['Bureau', true]] as const).map(([nom, versBureau]) => {
                const choisi = bureau === versBureau;
                return (
                  <Touchable
                    key={nom}
                    libelle={rienFait || choisi ? `Version ${nom.toLowerCase()}` : `Version ${nom.toLowerCase()} : plus possible, la séance a commencé`}
                    choisi={choisi}
                    desactive={!rienFait && !choisi}
                    onPress={() => choisirLieu(versBureau)}
                    style={[styles.lieu, choisi && { backgroundColor: THEME.accent }]}
                  >
                    <Text style={[styleTexte(15, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{nom}</Text>
                  </Touchable>
                );
              })}
            </Verre>
          ) : null}
          <Touchable libelle="Fermer la séance" onPress={() => router.back()}>
            <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
              <Icone nom="x" couleur={THEME.texte} taille={20} />
            </Verre>
          </Touchable>
        </View>

        {/* L'étiquette change quand la séance commence */}
        <View style={[styles.etiquette, styles.ligneEtiquette]}>
          {enCours ? (
            <Animated.Text key="en-cours" entering={FONDU_ENTREE} exiting={FONDU_SORTIE} style={[styleTexte(13, true), styles.capitale, { color: THEME.texte }]}>
              En cours · {cochees.size} sur {total}
            </Animated.Text>
          ) : (
            <Animated.Text key="avant" entering={FONDU_ENTREE} exiting={FONDU_SORTIE} style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>
              {quand}
            </Animated.Text>
          )}
          {enCours && rienFait && (
            <Animated.View entering={FONDU_ENTREE} exiting={FONDU_SORTIE}>
              <Touchable libelle="Revoir les explications de la séance" onPress={pasCommencee}>
                <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>Revoir les explications</Text>
              </Touchable>
            </Animated.View>
          )}
        </View>
        <Text style={[styleTitre(40), { color: THEME.texte, marginTop: 6 }]}>{seance.titre}</Text>
        {seance.objectif ? <Text style={[styleTexte(17), { color: THEME.texte, marginTop: 8 }]}>{seance.objectif}</Text> : null}
        <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>{details.join(' · ')}</Text>
        {/* Forme du jour : ce qui a changé dans la séance, et pourquoi (aujourd'hui seulement) */}
        {duJour && (
          adaptation?.couleur ? (
            <Verre theme={THEME} rayon={22} relief style={styles.adaptation}>
              <View style={styles.ligneAdaptation}>
                <View style={[styles.pastille, { backgroundColor: FORMES[FORME_DE_COULEUR[adaptation.couleur]].couleur }]} />
                <Text style={[styleTexte(15, true), { color: THEME.texte, flex: 1 }]}>{phraseVersion(adaptation.version)}</Text>
                {!enCours && (
                  <Touchable libelle="Modifier ma forme du jour" onPress={() => router.push('/forme')}>
                    <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>Modifier</Text>
                  </Touchable>
                )}
              </View>
              {adaptation.changements.map((c) => (
                <Text key={c} style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 4 }]}>{c}</Text>
              ))}
              {!enCours && adaptation.retires.length > 0 && (
                <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 4 }]}>
                  Retiré : {adaptation.retires.map((r) => r.nom).join(', ')}.
                </Text>
              )}
            </Verre>
          ) : (
            !enCours && (
              <Touchable libelle="Renseigner ma forme du jour" onPress={() => router.push('/forme')} style={[styles.ligneAdaptation, { marginTop: 10 }]}>
                <View style={[styles.pastille, { backgroundColor: GRIS_FORME }]} />
                <Text style={[styleTexte(14), { color: THEME.texteDoux, flex: 1 }]}>
                  Forme non renseignée : séance complète. <Text style={styleTexte(14, true)}>Renseigner</Text>
                </Text>
              </Touchable>
            )
          )
        )}
        {/* Sans animation de sortie : sur le web, elle laissait les blocs figés plus bas (banc, 28/11) */}
        {!enCours && muscles.length > 0 && (
          <Text style={[styleTexte(15), { color: THEME.texte, marginTop: 6 }]}>
            <Text style={styleTexte(15, true)}>Muscles : </Text>
            {muscles.join(', ')}
          </Text>
        )}

        {prudentSansBibliotheque ? (
          <Verre theme={THEME} rayon={24} relief style={[styles.bloc, { padding: 20 }]}>
            <Text style={[styleTexte(16), { color: THEME.texte }]}>
              Les exercices s’affichent quand la bibliothèque est sur cet iPhone. Elle arrive à la première ouverture avec du réseau.
            </Text>
          </Verre>
        ) : (
          // Une seule arrivée pour tous les blocs : sur le web, une animation d'entrée par bloc
          // sort chaque bloc du flux et ils se chevauchent quand les cases apparaissent (banc, 28/11).
          // Sur le web, même une seule laisse les blocs figés (position absolue) : quand la ligne
          // « Muscles » disparaît à l'ouverture, un trou restait au-dessus. Arrivée sur iPhone seulement.
          <Animated.View entering={Platform.OS === 'web' ? undefined : arrivee(1)}>
          {blocs.map(({ bloc, visibles }, numeroBloc) =>
            visibles.length === 0 ? null : (
              <View key={numeroBloc}>
                <Verre theme={THEME} rayon={26} relief style={styles.bloc}>
                  <TitreBloc bloc={bloc} />
                  {visibles.map((prevuTel, index) => {
                    // La variante choisie prend la place de l'exercice prévu (même identifiant), si elle
                    // est toujours permise au profil.
                    const choix = brouillon.variantes[prevuTel.id];
                    const niveau = choix && variantePermise(prevuTel, choix, bibliotheque.prudent, vigilanceDe) ? choix : undefined;
                    const facile = variantePermise(prevuTel, 'facile', bibliotheque.prudent, vigilanceDe);
                    const dure = dureProposee ? variantePermise(prevuTel, 'dure', bibliotheque.prudent, vigilanceDe) : undefined;
                    const exercice = avecVariante(prevuTel, niveau);
                    const cochee = cochees.has(exercice.id);
                    const douleur = brouillon.douleurs.includes(exercice.id);
                    const fiche = exercice.numero !== null ? bibliotheque.trouver(exercice.numero) : undefined;
                    const avertir = fiche ? avecAvertissement(fiche, bibliotheque.prudent) : false;
                    const avecNote = aNoter(exercice, bloc, fiche?.famille);
                    const note = brouillon.charges[exercice.id];
                    const prevu = seriesPrevues(exercice, bloc);
                    const enPartie = !cochee && note !== undefined; // des tours notés, pas encore tous
                    const derniere = avecNote ? derniereCharge(validations, exercice.numero) : undefined;
                    const sert = !enCours ? fiche?.fiche.objectif.texte : undefined; // à quoi il sert, avant seulement
                    const sous = [exercice.volume, avertir ? 'si ça tire, on arrête' : undefined].filter(Boolean);
                    // On choisit sa variante tant que l'exercice n'est ni commencé ni coché ; la dure, signée, reste.
                    const changeable = niveau !== 'dure' && !cochee && note === undefined && (facile !== undefined || dure !== undefined);
                    const suivant = index < visibles.length - 1;
                    // Ce qui va sous l'exercice s'aligne sur son nom : après la case (pendant) et l'icône.
                    const retrait = (enCours ? 42 : 0) + (aUneIcone(fiche?.numero) ? 58 : 0);
                    const sousLigne = [styles.sousLigne, { paddingLeft: retrait }];
                    return (
                      <View key={exercice.id} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: THEME.bordure }}>
                      <View style={styles.exercice}>
                        {/* Avant la séance, toucher un exercice ouvre sa fiche ; pendant, il se coche */}
                        <Pressable
                          disabled={!enCours && !fiche}
                          accessibilityRole={enCours ? 'checkbox' : fiche ? 'button' : undefined}
                          accessibilityState={enCours ? { checked: cochee } : undefined}
                          accessibilityLabel={enCours ? exercice.nom : `${exercice.nom}, ouvrir la fiche`}
                          onPress={() => (enCours ? basculer(exercice, avecNote) : fiche && ouvrirFiche(fiche.numero))}
                          style={styles.exerciceToucher}
                        >
                          {enCours && (
                            <Animated.View entering={APPARITION.delay(index * 40)} style={[styles.case, { borderColor: THEME.texte }, cochee && { backgroundColor: THEME.accent, borderColor: THEME.accent }]}>
                              {cochee ? (
                                <Animated.View entering={APPARITION}>
                                  <Icone nom="check" couleur={THEME.surAccent} taille={16} epaisseur={2.6} />
                                </Animated.View>
                              ) : enPartie ? (
                                <Text style={[styleTexte(12, true), { color: THEME.texte }]}>{note.series.length}</Text>
                              ) : null}
                            </Animated.View>
                          )}
                          <IconeExercice numero={fiche?.numero} />
                          <Animated.View layout={GLISSEMENT} style={{ flex: 1, opacity: cochee && !note ? 0.45 : 1 }}>
                            <Text style={[styleTexte(18, true), { color: THEME.texte }]}>{exercice.nom}</Text>
                            {sous.length > 0 && <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{sous.join(' · ')}</Text>}
                            {sert ? <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 4 }]}>{sert}</Text> : null}
                            {exercice.note ? <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>{exercice.note}</Text> : null}
                            {derniere && !note ? (
                              <Text style={[styleTexte(14, !enCours), { color: enCours ? THEME.texteDoux : THEME.texte, marginTop: 4 }]}>
                                Dernière fois : {resumeCharge(derniere, prevu)}
                              </Text>
                            ) : null}
                            {note ? (
                              <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 4 }]}>
                                {enPartie && prevu ? `${note.series.length} sur ${maxSeries(prevu)} · ${resumeCharge(note, prevu, false)}` : resumeCharge(note, prevu)}
                              </Text>
                            ) : enCours && avecNote && !cochee ? (
                              <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 4 }]}>
                                À noter après chaque {prevu?.unite === 'série' ? 'série' : 'tour'}
                              </Text>
                            ) : null}
                          </Animated.View>
                        </Pressable>
                        {fiche && (
                          <Touchable libelle={`Fiche de ${exercice.nom}`} onPress={() => ouvrirFiche(fiche.numero)} style={styles.info}>
                            <Icone nom={avertir ? 'alert-triangle' : 'info-circle'} couleur={avertir ? AVERTISSEMENT : THEME.texteDoux} taille={22} />
                          </Touchable>
                        )}
                      </View>
                      {douleur ? (
                        <Text style={[styleTexte(13, true), ...sousLigne, { color: AVERTISSEMENT }]}>
                          Arrêté : douleur. Si elle reste, demande un avis médical.
                        </Text>
                      ) : niveau === 'dure' ? (
                        <View style={[...sousLigne, styles.ligneAdaptation]}>
                          <Icone nom="flame" couleur={THEME.texte} taille={16} />
                          <Text style={[styleTexte(13, true), { color: THEME.texte, flex: 1 }]}>Variante dure · pacte signé</Text>
                          {enCours && !cochee && (
                            <Touchable libelle={`J'ai mal : arrêter ${exercice.nom}`} onPress={() => void arreterPourDouleur(exercice)} style={styles.lienCourt}>
                              <Text style={[styleTexte(13, true), { color: AVERTISSEMENT }]}>J’ai mal</Text>
                            </Touchable>
                          )}
                        </View>
                      ) : changeable ? (
                        <Touchable
                          libelle={ouverte === exercice.id ? 'Fermer les variantes' : `Variantes de ${prevuTel.nom}`}
                          onPress={() => setOuverte(ouverte === exercice.id ? null : exercice.id)}
                          style={[...sousLigne, styles.ligneAdaptation, styles.lienCourt]}
                        >
                          <Icone nom="arrows-exchange" couleur={THEME.texteDoux} taille={16} />
                          <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>
                            {niveau === 'facile' ? 'Variante plus facile · changer' : ouverte === exercice.id ? 'Garder la prévue' : `Variante ${[facile && 'plus facile', dure && 'plus dure'].filter(Boolean).join(' ou ')}`}
                          </Text>
                        </Touchable>
                      ) : null}
                      {ouverte === exercice.id && changeable && (
                        <Variantes retrait={retrait} exercice={prevuTel} facile={facile} dure={dure} choix={niveau} onChoisir={(n) => choisirVariante(prevuTel, n)} />
                      )}
                      {exercice.repos && !cochee ? repos_(`${exercice.id}|series`, exercice.repos, 'entre les séries', retrait) : null}
                      {suivant && bloc.repos_entre ? repos_(`${exercice.id}|apres`, bloc.repos_entre, 'avant l’exercice suivant', retrait) : null}
                      </View>
                    );
                  })}
                </Verre>
              </View>
            ),
          )}
          </Animated.View>
        )}

        {retires > 0 && !prudentSansBibliotheque && (
          <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 14 }]}>
            {retires} exercice{retires > 1 ? 's' : ''} retiré{retires > 1 ? 's' : ''} par prudence.
          </Text>
        )}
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

function TitreBloc({ bloc }: { bloc: Bloc }) {
  const titre = bloc.finisher ? `Finisher${bloc.theme ? ` · ${THEMES[bloc.theme] ?? bloc.theme}` : ''}` : bloc.titre;
  return (
    <View style={styles.titreBloc}>
      <Text style={[styleTexte(13, true), styles.capitale, { color: bloc.finisher ? THEME.texte : THEME.texteDoux, flex: 1 }]}>{titre}</Text>
      {bloc.format ? <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>{bloc.format}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  centre: { justifyContent: 'center', alignItems: 'center' },
  barreHaut: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginBottom: 12 },
  lieux: { flexDirection: 'row', height: 44, padding: 4, marginRight: 'auto' },
  lieu: { minWidth: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  etiquette: { height: 20, justifyContent: 'center' },
  adaptation: { marginTop: 14, paddingHorizontal: 16, paddingVertical: 14 },
  ligneAdaptation: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  ligneEtiquette: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  bloc: { marginTop: 18, paddingHorizontal: 20, paddingTop: 16 },
  titreBloc: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10 },
  exercice: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 68 },
  exerciceToucher: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  info: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sousLigne: { paddingBottom: 8 },
  lienCourt: { minHeight: 36 },
  case: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pied: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20 },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
