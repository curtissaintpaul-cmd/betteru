// La page d'une séance (PRD, section 7 « Avant », refonte du 22/12) : l'affiche, le temps, et un bloc par carte avec ses
// exercices en vignettes. Toucher une vignette ouvre la fiche ; pendant la séance, elle ramène à cet exercice. Toucher le
// titre d'un bloc déplie le détail (quantités, à quoi ça sert, dernière fois). « Commencer » ouvre « pendant l'effort ».
//
// Refermer la séance sans rien y avoir fait la remet à « Commencer » (Curtis, 28/11 : séance ouverte pour voir).
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeSalle } from '../../apparence/affiches';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, MENTHE, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { lireBrouillonEnMemoire, rienFait } from '../../donnees/brouillon';
import { useEtat } from '../../donnees/etat';
import { nombreFaits, useSeanceEnCours, useValider, type BlocVu, type ExerciceVu } from '../../donnees/seanceEnCours';
import { estBlocDeTravail, resumeCharge } from '../../regles/charges';
import { cleEtape, depart, formatEnClair, repriseDe, titreDuBloc } from '../../regles/deroule';
import { difficulteEnClair, musclesCibles } from '../../regles/explication';
import { phraseVersion } from '../../regles/forme';
import { deplacable, jourEnClair } from '../../regles/programme';
import type { RaisonNonFaite } from '../../regles/validation';
import { afficheDeSeance } from '../../regles/zones';
import { Carte } from '../../ui/Carte';
import { Icone } from '../../ui/Icone';
import { Vignette } from '../../ui/Illustration';
import { dire } from '../../ui/MotBref';
import { Repos } from '../../ui/Repos';
import { SceneFixe } from '../../ui/SceneRelief';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const ALERTE = '#A8480C';
const HAUT = 330; // la scène, pour un écran de 393 de large
// De combien la scène remonte pour que le visage reste au-dessus du titre (mêmes unités).
const REMONTE = { salle: { homme: 78, femme: 78 }, hyrox: { homme: 60, femme: 130 } };
const RAISONS: { valeur: RaisonNonFaite; libelle: string }[] = [
  { valeur: 'maladie', libelle: 'Malade' },
  { valeur: 'autre', libelle: 'Autre raison' },
];

export default function EcranSeance() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width: w } = useWindowDimensions();
  const marges = useSafeAreaInsets();
  const devant = useIsFocused();
  const { moi, validations } = useEtat();
  const bibliotheque = useBibliotheque();
  const { seance, complete, adaptation, duJour, aujourdhui, cle, brouillon, modifier, blocs, total, retires, deroule, prudentSansBibliotheque, notee } = useSeanceEnCours(id);
  const { valider, envoi, erreur } = useValider(seance, cle, brouillon);
  const [heureSombre, setHeureSombre] = useState(false); // la page claire est arrivée sous l'heure et la batterie
  const [pasFaite, setPasFaite] = useState(false);
  const page = useRef<ScrollViewInstance>(null);

  useEffect(
    () => () => {
      if (!cle) return;
      const b = lireBrouillonEnMemoire(cle);
      if (b.commenceLe !== null && rienFait(b)) modifier((avant) => ({ ...avant, commenceLe: null, position: null }));
    },
    [cle, modifier],
  );

  if (!seance) {
    return (
      <View style={[styles.page, styles.introuvable]}>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Cette séance n’est plus au programme.</Text>
        <Touchable libelle="Revenir" onPress={() => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'))} style={[styles.principal, { flexGrow: 0, flexShrink: 0, flexBasis: 60, alignSelf: 'stretch' }]}>
          <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>Revenir</Text>
        </Touchable>
      </View>
    );
  }

  const rien = rienFait(brouillon);
  const enCours = brouillon.commenceLe !== null && !rien;
  const faite = notee?.faite === true;
  const reste = depart(deroule, brouillon.cochees, brouillon.faites) !== null;
  const sexe = moi?.sexe ?? 'homme';
  const decor = decorDeSalle(moi?.sport);
  const { mot } = afficheDeSeance(seance.blocs, MUSCLES_EXERCICE);
  const visible = !prudentSansBibliotheque;

  // Bureau ou salle (Curtis, 18/12) : tous les exercices changent d'un coup, tant que rien n'est fait. Les variantes
  // choisies (repérées par exercice) ne suivent pas : on repart de la séance prévue.
  const choisirLieu = (bureau: boolean) => {
    if (bureau === brouillon.bureau || !rien) return;
    Haptics.selectionAsync();
    modifier((b) => ({ ...b, bureau, variantes: {}, position: null }));
  };
  const ouvrir = (position?: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    modifier((b) => ({ ...b, commenceLe: b.commenceLe ?? new Date().toISOString(), position: position ?? b.position }));
    router.push({ pathname: '/seance/encours', params: { id: seance.id } });
  };
  const terminer = () => router.push({ pathname: '/seance/valider', params: { id: seance.id } });
  const toucher = (vu: ExerciceVu) => {
    const reprise = brouillon.commenceLe !== null && !faite ? repriseDe(deroule, vu.exercice.id, brouillon.faites) : null;
    if (reprise) ouvrir(cleEtape(reprise));
    else if (vu.fiche) router.push(`/exercice/${vu.fiche.numero}`);
  };

  const quand = seance.exemple ? 'Séance d’exemple' : duJour ? null : jourEnClair(seance.jour, aujourdhui);
  const difficulte = difficulteEnClair(seance.difficulte);
  const minutes = blocs.map(({ bloc }) => bloc.duree_min ?? 0);
  // Muscles ciblés : d'après les fiches du travail principal (rien si les fiches ne disent rien).
  const muscles = visible
    ? musclesCibles(
        blocs.map(({ bloc, exercices }) => ({ ...bloc, exercices: exercices.map((e) => e.exercice) })),
        (numero) => bibliotheque.trouver(numero)?.fiche.muscles.liste,
        estBlocDeTravail,
      )
    : [];

  return (
    <View style={styles.page}>
      {devant && <StatusBar style={heureSombre ? 'dark' : 'light'} animated />}
      <ScrollView
        ref={page}
        onContentSizeChange={() => pasFaite && page.current?.scrollToEnd()} // les raisons s'ouvrent en bas : on y descend
        contentContainerStyle={{ paddingBottom: marges.bottom + 110 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => setHeureSombre(e.nativeEvent.contentOffset.y > 120)}
      >
        <View style={{ minHeight: HAUT * (w / 393), justifyContent: 'flex-end' }}>
          <View style={[styles.scene, { height: HAUT * (w / 393) }]}>
            <SceneFixe sexe={sexe} scene={{ cle: seance.id, decor, mot, libelle: `Ton avatar. ${seance.titre}` }} remonte={REMONTE[decor as 'salle' | 'hyrox'][sexe]} />
            <LinearGradient colors={['rgba(238,240,243,0)', THEME.fond]} style={styles.fondu} />
          </View>
          <View style={styles.titre}>
            <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte }]}>{seance.titre}</Text>
            {seance.objectif ? <Text style={[styleTexte(16), { color: THEME.texte, marginTop: 6 }]}>{seance.objectif}</Text> : null}
          </View>
        </View>

        <View style={styles.contenu}>
          {duJour && !faite && <FormeDuJour adaptation={adaptation} modifiable={!enCours} />}

          <Text style={[styleTexte(16), { color: THEME.texteDoux }]}>
            {seance.duree_min ? <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{seance.duree_min} min{'   '}</Text> : null}
            {[quand, `${total} exercice${total > 1 ? 's' : ''}${blocs.length > 1 ? `, en ${blocs.length} blocs` : ''}`].filter(Boolean).join(' · ')}
          </Text>
          {/* La part de chaque bloc dans la séance, seulement si toutes les durées sont connues */}
          {minutes.length > 1 && minutes.every((m) => m > 0) && (
            <View style={styles.temps} accessible accessibilityLabel={blocs.map(({ bloc }, i) => `${titreDuBloc(bloc)} ${minutes[i]} minutes`).join(', ')}>
              {blocs.map(({ bloc }, i) => <View key={i} style={{ flex: minutes[i], height: 6, borderRadius: 3, backgroundColor: estBlocDeTravail(bloc) ? THEME.texte : 'rgba(12,13,16,0.28)' }} />)}
            </View>
          )}
          {(muscles.length > 0 || difficulte) && !enCours && (
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginBottom: 14 }]}>
              {[difficulte && `${difficulte.charAt(0).toUpperCase()}${difficulte.slice(1)}`, muscles.length > 0 && `Muscles : ${muscles.join(', ')}`].filter(Boolean).join('. ')}
            </Text>
          )}

          {visible ? (
            blocs.map((b, i) => <CarteBloc key={i} vu={b} cochees={brouillon.cochees} douleurs={brouillon.douleurs} charges={brouillon.charges} enCours={enCours} onExercice={toucher} />)
          ) : (
            <Carte style={{ padding: 20 }}>
              <Text style={[styleTexte(16), { color: THEME.texte }]}>
                Les exercices s’affichent quand la bibliothèque est sur cet iPhone. Elle arrive à la première ouverture avec du réseau.
              </Text>
            </Carte>
          )}
          {retires > 0 && visible && (
            <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 4 }]}>
              {retires} exercice{retires > 1 ? 's' : ''} retiré{retires > 1 ? 's' : ''} par prudence.
            </Text>
          )}

          {/* Noter la séance sans la dérouler */}
          {!faite && !enCours && (
            <View style={styles.apres}>
              {pasFaite ? (
                <>
                  <Text style={[styleTexte(16, true), { color: THEME.texte }]}>Pourquoi ?</Text>
                  <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>Ça reste privé.</Text>
                  <View style={[styles.ligne, { gap: 8, marginTop: 12 }]}>
                    {RAISONS.map((r) => (
                      <Touchable key={r.valeur} libelle={`Pas faite : ${r.libelle}`} desactive={envoi} onPress={() => void valider({ faite: false, raison: r.valeur }).then((ok) => ok && dire('C’est noté'))} style={styles.discret}>
                        <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{r.libelle}</Text>
                      </Touchable>
                    ))}
                  </View>
                  <Touchable libelle="Annuler" onPress={() => setPasFaite(false)} style={styles.lien}>
                    <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Annuler</Text>
                  </Touchable>
                </>
              ) : (
                <View style={[styles.ligne, { gap: 8, flexWrap: 'wrap' }]}>
                  <Touchable libelle="Déjà faite" onPress={terminer} style={styles.discret}>
                    <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Déjà faite</Text>
                  </Touchable>
                  {notee === undefined && (
                    <Touchable libelle="Je ne la fais pas" onPress={() => setPasFaite(true)} style={styles.discret}>
                      <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Je ne la fais pas</Text>
                    </Touchable>
                  )}
                  {!seance.exemple && deplacable(seance, validations, aujourdhui) && (
                    <Touchable libelle="Changer cette séance de jour" onPress={() => router.push({ pathname: '/deplacer', params: { id: seance.id } })} style={styles.discret}>
                      <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Déplacer</Text>
                    </Touchable>
                  )}
                </View>
              )}
              {erreur && <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 8 }]}>Pas réussi à l’enregistrer sur l’iPhone. Réessaie.</Text>}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.haut, { top: Math.max(marges.top, 14) + 2 }]} pointerEvents="box-none">
        {complete?.bureau && !faite ? (
          <Verre theme={THEME} rayon={22} style={[styles.lieux, !rien && { opacity: 0.6 }]}>
            {([['Salle', false], ['Bureau', true]] as const).map(([nom, bureau]) => {
              const choisi = brouillon.bureau === bureau;
              return (
                <Touchable
                  key={nom}
                  libelle={rien || choisi ? `Version ${nom.toLowerCase()}` : `Version ${nom.toLowerCase()} : plus possible, la séance a commencé`}
                  choisi={choisi}
                  desactive={!rien && !choisi}
                  onPress={() => choisirLieu(bureau)}
                  style={[styles.lieu, choisi && { backgroundColor: THEME.accent }]}
                >
                  <Text style={[styleTexte(15, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{nom}</Text>
                </Touchable>
              );
            })}
          </Verre>
        ) : <View />}
        <Touchable libelle="Fermer la séance" onPress={() => router.back()}>
          <Verre theme={THEME} rayon={22} style={styles.rond}>
            <Icone nom="x" couleur={THEME.texte} epaisseur={2.2} />
          </Verre>
        </Touchable>
      </View>

      {/* Le bouton principal, toujours au même endroit ; le contenu s'efface dessous */}
      <View style={[styles.voile, { height: marges.bottom + 104 }]} pointerEvents="none">
        <LinearGradient colors={['rgba(238,240,243,0)', THEME.fond]} locations={[0, 0.72]} style={StyleSheet.absoluteFill} />
      </View>
      <View style={[styles.pied, { bottom: Math.max(marges.bottom, 16) }]} pointerEvents="box-none">
        {faite ? (
          <View style={[styles.principal, { backgroundColor: MENTHE }]}>
            <Icone nom="check" couleur={THEME.texte} taille={22} epaisseur={2.4} />
            <Text style={[styleTexte(18, true), { color: THEME.texte }]}>Faite aujourd’hui</Text>
          </View>
        ) : !visible || total === 0 ? null : (
          <>
            {(reste || !enCours) && (
              <Touchable libelle={enCours ? 'Reprendre la séance' : 'Commencer la séance'} onPress={() => ouvrir()} style={styles.principal}>
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path d="M7 4.5v15a1 1 0 0 0 1.5 .86l12 -7.5a1 1 0 0 0 0 -1.72l-12 -7.5a1 1 0 0 0 -1.5 .86z" fill={THEME.surAccent} />
                </Svg>
                <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>{enCours ? 'Reprendre' : 'Commencer'}</Text>
              </Touchable>
            )}
            {enCours && (
              <Touchable libelle={`Terminer la séance, exercices faits : ${nombreFaits(brouillon)} sur ${total}`} onPress={terminer} style={!reste && { flex: 1 }}>
                <Verre theme={THEME} rayon={30} style={styles.second}>
                  <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Terminer</Text>
                </Verre>
              </Touchable>
            )}
          </>
        )}
      </View>
    </View>
  );
}

// Forme du jour : ce qui a changé dans la séance, et pourquoi (aujourd'hui seulement).
function FormeDuJour({ adaptation, modifiable }: { adaptation: ReturnType<typeof useSeanceEnCours>['adaptation']; modifiable: boolean }) {
  if (!adaptation?.couleur) {
    return modifiable ? (
      <Touchable libelle="Donner ma forme du jour" onPress={() => router.push('/forme')} style={[styles.ligne, { minHeight: 44, marginBottom: 8 }]}>
        <Text style={[styleTexte(15), { color: THEME.texteDoux, flex: 1 }]}>Séance complète, forme non donnée</Text>
        <Text style={[styleTexte(15, true), { color: THEME.texte }]}>La donner</Text>
      </Touchable>
    ) : null;
  }
  const lignes = [...adaptation.changements, adaptation.retires.length > 0 && `Retiré : ${adaptation.retires.map((r) => r.nom).join(', ')}.`].filter(Boolean);
  return (
    <Carte style={styles.forme}>
      <View style={styles.ligne}>
        <View style={[styles.pastille, { backgroundColor: FORMES[FORME_DE_COULEUR[adaptation.couleur]].couleur }]} />
        <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{phraseVersion(adaptation.version)}</Text>
        {modifiable && (
          <Touchable libelle="Modifier ma forme du jour" onPress={() => router.push('/forme')}>
            <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Modifier</Text>
          </Touchable>
        )}
      </View>
      {lignes.map((l, i) => <Text key={i} style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4 }]}>{l}</Text>)}
    </Carte>
  );
}

type PropsBloc = {
  vu: BlocVu;
  cochees: readonly string[];
  douleurs: readonly string[];
  charges: ReturnType<typeof useSeanceEnCours>['brouillon']['charges'];
  enCours: boolean;
  onExercice: (vu: ExerciceVu) => void;
};

function CarteBloc({ vu: { bloc, exercices }, cochees, douleurs, charges, enCours, onExercice }: PropsBloc) {
  const [deplie, setDeplie] = useState(false);
  const format = formatEnClair(bloc.format);
  return (
    <Carte style={styles.bloc}>
      <Touchable libelle={`${titreDuBloc(bloc)}${bloc.duree_min ? `, ${bloc.duree_min} minutes` : ''}. ${deplie ? 'Replier' : 'Voir'} le détail`} onPress={() => setDeplie(!deplie)} style={styles.teteBloc}>
        <View style={styles.ligne}>
          <Text style={[styleTitre(21), { color: THEME.texte, flex: 1 }]}>{titreDuBloc(bloc)}</Text>
          {bloc.duree_min ? <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{bloc.duree_min} min</Text> : null}
          <View style={{ transform: [{ rotate: deplie ? '180deg' : '0deg' }] }}><Icone nom="chevron-down" couleur={THEME.texteDoux} taille={20} epaisseur={2.2} /></View>
        </View>
        {format ? <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>{format}</Text> : null}
      </Touchable>

      {deplie ? (
        <View style={styles.lignes}>
          {exercices.map((e, i) => (
            <View key={e.exercice.id} style={i > 0 && styles.trait}>
              <Touchable libelle={`${e.exercice.nom}. ${enCours ? 'Aller à cet exercice' : 'Ouvrir la fiche'}`} desactive={!enCours && !e.fiche} onPress={() => onExercice(e)} style={styles.exercice}>
                <Vignette numero={e.exercice.numero} nom="" largeur={56} hauteur={70} rayon={14} />
                <Detail vu={e} note={charges[e.exercice.id]} faite={cochees.includes(e.exercice.id)} douleur={douleurs.includes(e.exercice.id)} />
              </Touchable>
            </View>
          ))}
          {bloc.repos_entre ? <Repos texte={bloc.repos_entre} quand="entre les exercices" /> : null}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.vignettes}>
          {exercices.map((e) => {
            const faite = cochees.includes(e.exercice.id);
            const douleur = douleurs.includes(e.exercice.id);
            return (
              <Touchable
                key={e.exercice.id}
                libelle={`${e.exercice.nom}${e.exercice.volume ? `, ${e.exercice.volume}` : ''}${douleur ? ', arrêté : douleur' : faite ? ', fait' : ''}`}
                desactive={!enCours && !e.fiche}
                onPress={() => onExercice(e)}
              >
                <View style={faite && { opacity: 0.45 }}><Vignette numero={e.exercice.numero} nom={e.exercice.nom} /></View>
                {faite && (
                  <View style={[styles.coche, douleur && { backgroundColor: '#FFFFFF' }]}>
                    <Icone nom={douleur ? 'alert-triangle' : 'check'} couleur={douleur ? ALERTE : THEME.texte} taille={14} epaisseur={2.8} />
                  </View>
                )}
              </Touchable>
            );
          })}
        </ScrollView>
      )}
    </Carte>
  );
}

function Detail({ vu, note, faite, douleur }: { vu: ExerciceVu; note: Parameters<typeof resumeCharge>[0] | undefined; faite: boolean; douleur: boolean }) {
  const { exercice, fiche, avertir, prevu, derniere, niveau } = vu;
  const doux = [styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }];
  const fort = [styleTexte(14, true), { color: THEME.texte, marginTop: 3 }];
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{exercice.nom}</Text>
      {exercice.volume || faite ? <Text style={fort}>{[faite && !douleur && 'Fait', exercice.volume].filter(Boolean).join(' · ')}</Text> : null}
      {douleur && <Text style={[...fort, { color: ALERTE }]}>Arrêté : douleur. Si elle reste, demande un avis médical.</Text>}
      {niveau ? <Text style={doux}>{niveau === 'dure' ? 'Variante dure, pacte signé' : 'Variante plus facile'}</Text> : null}
      {avertir && !douleur ? <Text style={[...fort, { color: ALERTE }]}>Si ça tire, on arrête.</Text> : null}
      {fiche?.fiche.objectif.texte ? <Text style={doux}>{fiche.fiche.objectif.texte}</Text> : null}
      {exercice.note ? <Text style={doux}>{exercice.note}</Text> : null}
      {note ? <Text style={fort}>{resumeCharge(note, prevu)}</Text> : derniere ? <Text style={fort}>Dernière fois : {resumeCharge(derniere, prevu)}</Text> : null}
      {exercice.repos ? <Repos texte={exercice.repos} quand="entre les séries" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  introuvable: { justifyContent: 'center', alignItems: 'center', gap: 20, paddingHorizontal: 16 },
  scene: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  fondu: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 170 },
  titre: { paddingHorizontal: 20, paddingTop: 270, paddingBottom: 16 },
  contenu: { paddingHorizontal: 16 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  forme: { padding: 16, marginBottom: 16, borderRadius: 24 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  temps: { flexDirection: 'row', gap: 4, marginTop: 12, marginBottom: 14 },
  bloc: { marginBottom: 12, paddingVertical: 18 },
  teteBloc: { paddingHorizontal: 18 },
  vignettes: { gap: 8, paddingHorizontal: 18, paddingTop: 14 },
  coche: { position: 'absolute', right: 6, bottom: 6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: MENTHE },
  lignes: { paddingHorizontal: 18, paddingTop: 8 },
  trait: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(12,13,16,0.14)' },
  exercice: { flexDirection: 'row', gap: 14, paddingVertical: 12 },
  apres: { marginTop: 14 },
  discret: { flexGrow: 1, height: 50, paddingHorizontal: 16, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(12,13,16,0.065)' },
  lien: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  haut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  lieux: { flexDirection: 'row', height: 44, padding: 4 },
  lieu: { minWidth: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  voile: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  pied: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 10 },
  principal: { flex: 1, height: 60, borderRadius: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: THEME.accent },
  second: { height: 60, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
});
