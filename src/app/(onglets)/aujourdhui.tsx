// Onglet Aujourd'hui (PRD, section 10), d'après la maquette validée par Curtis le 22/12
// (betteru-maquettes/refonte-22-12) :
// - l'accueil tient en un écran : la scène du jour, qu'on glisse vers les six jours suivants, et un panneau de verre
//   avec la séance, un seul grand bouton, la bille de la forme et l'autre ;
// - en descendant (ou en touchant le portrait de l'autre), « Ta journée » monte par-dessus comme une feuille : open gym
//   ensemble, l'autre à encourager, la forme, les entraînements du jour. Chaque chose une seule fois.
// Un encouragement reçu s'ouvre en haut, comme l'île dynamique. Les morceaux visuels sont dans ui/Accueil.tsx.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Animated as AnimatedRN, Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeCourse, decorDeSalle } from '../../apparence/affiches';
import { visageDe } from '../../apparence/images';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { cleBrouillon, lireBrouillonEnMemoire, useBrouillon } from '../../donnees/brouillon';
import { useEnsemble } from '../../donnees/ensemble';
import { useEquipe } from '../../donnees/equipe';
import { useEtat } from '../../donnees/etat';
import { useForme, useSeanceDuJour } from '../../donnees/forme';
import { useProgramme } from '../../donnees/programme';
import { SEANCE_EXEMPLE, type Seance } from '../../donnees/seances';
import { direLaSeance, estASoi, heureEnClair } from '../../regles/base';
import { motDeSortie, resumeSortie } from '../../regles/course';
import { carteEnsemble, listeDePrenoms } from '../../regles/ensemble';
import { aLaUne, aSaluer, PHRASES_APRES_SEANCE, quandEnClair } from '../../regles/equipe';
import { couleurForme, phraseVersion } from '../../regles/forme';
import {
  exercicesVisibles,
  ajouterJours,
  jourEnClair,
  joursAVenir,
  raisonCommuneImpossible,
  seancesDuJour,
  type SeancePrevue,
} from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { afficheDeSeance } from '../../regles/zones';
import { Carte } from '../../ui/Carte';
import { CarteAutre, CarteForme, CarteSeance, EcranFeuille, LigneSouci, PageAccueil, type ExerciceVu, type JourScene } from '../../ui/Accueil';
import { confirmer } from '../../ui/confirmer';
import { Icone } from '../../ui/Icone';
import { dire } from '../../ui/MotBref';
import { ARRIVEE_TARDIVE, DUREE } from '../../ui/mouvement';
import { photoDe } from '../../ui/SceneRelief';
import { Touchable } from '../../ui/Touchable';
import { surAppareil } from '../../ui/appareil';

const ORANGE_MERCI = '#FF6A2B'; // l'orange des muscles allumés, le jour

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const heure = (iso: string) => {
  const d = new Date(iso);
  return heureEnClair(`${d.getHours()}:${d.getMinutes()}`);
};

// Un écran de la scène, et la séance notée aujourd'hui (faite, pas faite, ou pas encore).
type Fiche = JourScene & { faite: boolean | null; exercices?: ExerciceVu[] };

export default function Aujourdhui() {
  const { pret, moi, compte, validations } = useEtat();
  const [defilement] = useState(() => new AnimatedRN.Value(0));
  const { forme } = useForme();
  const bibliotheque = useBibliotheque();
  const programme = useProgramme();
  const equipe = useEquipe();
  const ensemble = useEnsemble();
  const [actualisation, setActualisation] = useState(false);
  const [actif, setActif] = useState(0);
  const maintenant = new Date();
  const aujourdhui = jourLocal(maintenant);
  // La séance du jour, dans la version qui tient compte de la forme (allégée, récupération…). Sans programme reçu,
  // la séance d'exemple T01 ; programme terminé, rien d'inventé.
  const gymDuJour = seancesDuJour(programme.programme, aujourdhui).find((s) => s.nature === 'open-gym');
  const { seance: adaptee, adaptation } = useSeanceDuJour(gymDuJour?.id);
  const [brouillon] = useBrouillon(compte && gymDuJour ? cleBrouillon(compte, gymDuJour.id, aujourdhui) : null);
  const formeVue = forme ? FORMES[FORME_DE_COULEUR[adaptation?.couleur ?? couleurForme(forme)]] : null;

  const decorSalle = decorDeSalle(moi?.sport);
  const dateDe = (jour: string) => {
    if (jour === aujourdhui) return 'Aujourd’hui';
    return jour === ajouterJours(aujourdhui, 1) ? 'Demain' : majuscule(jourEnClair(jour, null).split(' ').slice(0, 2).join(' '));
  };

  const ficheSeance = (prevue: SeancePrevue | Seance, suivante?: SeancePrevue): Fiche => {
    const exemple = 'exemple' in prevue && prevue.exemple;
    const duJour = exemple || prevue.jour === aujourdhui;
    const s = duJour && prevue.id === adaptee?.id ? adaptee : prevue;
    // Une course peut avoir été courue en avance : elle compte quel que soit le jour noté.
    const faite = validations.findLast((v) => v.seanceId === s.id && (v.date === aujourdhui || s.nature === 'course'))?.faite ?? null;
    const base = { aujourdhui: duJour, date: exemple ? 'Exemple' : dateDe(s.jour), titre: s.titre, faite };
    // Deux entraînements le même jour : le premier annonce le second.
    const puis = suivante && `puis ${suivante.reserve ? direLaSeance(suivante.titre).mot : `${suivante.titre.charAt(0).toLowerCase()}${suivante.titre.slice(1)}`}`;
    const detail = (...morceaux: (string | number | false | null | undefined)[]) => [faite === false && 'Pas faite', ...morceaux, puis].filter(Boolean).join(' · ') || null;

    const aQuelleHeure = s.reserve && `À ${heureEnClair(s.reserve.heure)}`;
    if (s.nature === 'cours') {
      const aSoi = estASoi(s.titre);
      return {
        ...base,
        titre: s.reserve ? s.titre : 'Cours coaché',
        detail: detail(aQuelleHeure ? `${aQuelleHeure}${aSoi ? '' : ', à la box'}` : 'Le coach s’occupe de tout'),
        action: null,
        scene: { cle: s.id, decor: decorSalle, miroir: true, mot: aSoi ? s.titre.toUpperCase() : 'COURS', libelle: `Ton avatar : ${s.titre}` },
      };
    }
    if (s.nature === 'course') {
      return {
        ...base,
        detail: detail(s.sortie ? resumeSortie(s) : (aQuelleHeure ?? 'Course'), s.duree_min && `${s.duree_min} min`),
        action: { libelle: faite === null ? 'Voir la course' : 'Revoir', onPress: () => router.push(`/course/${s.id}`) },
        scene: { cle: s.id, decor: decorDeCourse(moi?.sport), mot: faite ? 'FAIT' : motDeSortie(s), libelle: `Ton avatar, en course : ${s.titre}` },
      };
    }
    const { mot, zones } = afficheDeSeance(s.blocs, MUSCLES_EXERCICE, s.titre);
    // Le même compte que la page de la séance : sans les exercices retirés par prudence.
    const connu = (numero: number) => !bibliotheque.prudent || bibliotheque.trouver(numero) !== undefined;
    const exercices = s.blocs.flatMap((b) => exercicesVisibles(b, bibliotheque.prudent, connu).visibles.map((e) => ({ cle: e.id, numero: e.numero, nom: e.nom })));
    // Une fois la forme donnée, on dit la version retenue si ce n'est pas la complète.
    const version = duJour && faite === null && adaptation?.version && adaptation.version !== 'complete' && phraseVersion(adaptation.version);
    const commencer = duJour && faite === null;
    return {
      ...base,
      exercices,
      detail: detail(version, s.duree_min && `${s.duree_min} min`, !version && exercices.length > 0 && `${exercices.length} exercices`),
      action: {
        libelle: faite !== null ? 'Revoir' : !duJour ? 'Voir la séance' : brouillon.commenceLe ? 'Reprendre' : 'Commencer',
        commencer,
        // « Reprendre » ramène droit à l'exercice où on en était
        onPress: () => router.push(commencer && brouillon.commenceLe ? { pathname: '/seance/encours', params: { id: s.id } } : `/seance/${s.id}`),
      },
      scene: { cle: s.id, decor: decorSalle, mot: faite ? 'FAIT' : mot, libelle: `Ton avatar. Travaillé : ${zones.join(', ') || 'tout le corps'}` },
    };
  };

  const ficheRepos = (jour: string, titre: string, detail: string | null): Fiche => ({
    aujourdhui: jour === aujourdhui,
    date: dateDe(jour),
    titre,
    detail,
    action: null,
    faite: null,
    scene: { cle: `repos-${jour}`, decor: 'repos', mot: 'REPOS', libelle: 'Ton avatar, au repos' },
  });

  // Aujourd'hui et les six jours suivants, un écran par entraînement ; un jour sans rien a son écran de repos.
  const aVenir = programme.programme ? joursAVenir(programme.programme, aujourdhui) : [];
  const fiches: Fiche[] = aVenir.flatMap(({ jour, seances }) =>
    seances.length ? seances.map((s, i) => ficheSeance(s, seances[i + 1])) : [ficheRepos(jour, 'Repos', 'Rien à faire, c’est prévu')],
  );
  if (!fiches.length) {
    if (programme.programme) fiches.push(ficheRepos(aujourdhui, 'Programme terminé', 'La suite arrive avec la prochaine préparation'));
    else if (programme.statut === 'chargement') fiches.push(ficheRepos(aujourdhui, 'Ouverture…', null));
    else fiches.push(ficheSeance(SEANCE_EXEMPLE));
  }

  const une = compte ? aLaUne(equipe.autres, equipe.messages, compte, aujourdhui) : null;

  const actualiser = async () => {
    setActualisation(true);
    await Promise.all([programme.actualiser(), bibliotheque.actualiser(), equipe.actualiser(), ensemble.actualiser()]);
    setActualisation(false);
  };
  const ouvrirForme = () => router.push('/forme');

  // Personne n'est connecté sur cet iPhone : retour à l'accueil pour choisir son profil.
  if (!moi) return pret ? <Redirect href="/" /> : null;

  return (
    <>
      <EcranFeuille
        defilement={defilement}
        photo={photoDe(fiches[Math.min(actif, fiches.length - 1)].scene, moi.sexe)}
        rafraichir={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor={THEME.texteDoux} />}
        accueil={
          <PageAccueil
            sexe={moi.sexe}
            jours={fiches}
            actif={Math.min(actif, fiches.length - 1)}
            onActif={setActif}
            imageProfil={visageDe(moi)}
            onProfil={() => router.push('/profil')}
            forme={{ couleur: formeVue?.couleur ?? null, titre: formeVue?.titre ?? 'Ta forme', onPress: ouvrirForme }}
            autre={une && { image: visageDe(une), prenom: une.prenom, faite: une.seances[0]?.jour === aujourdhui }}
          />
        }
      >
        {/* « On y va ensemble » : proposer, répondre, ou qui vient (choix de Curtis, 01/12) */}
        <CarteEnsemble />
        <DeLEquipe />
        <CarteForme forme={formeVue && { couleur: formeVue.couleur, titre: formeVue.titre, phrase: formeVue.seance }} onPress={ouvrirForme} />
        {fiches.filter((f) => f.aujourdhui).map((f) => (
          <CarteSeance key={f.scene.cle} titre={f.titre} detail={f.detail} faite={f.faite === true} exercices={f.exercices ?? []} onPress={f.action?.onPress} />
        ))}
        {/* Un proche sans code perso perdrait tout avec son téléphone */}
        {moi.proche && !moi.code && (
          <Touchable libelle="Choisir mon code perso" onPress={() => router.push('/code')}>
            <Carte style={styles.code}>
              <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Choisis ton code</Text>
              <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 2 }]}>{surAppareil('Il te rend ton compte si tu changes d’iPhone.')}</Text>
            </Carte>
          </Touchable>
        )}
        <LigneSouci onPress={() => router.push('/signaler')} />
      </EcranFeuille>

      {/* Un encouragement reçu s'ouvre en haut, comme l'île dynamique */}
      <BulleMot />
    </>
  );
}

// L'équipe : qui vient de finir, à saluer d'un geste ; une fois tout le monde salué, la dernière personne à avoir bougé.
// Jamais « pas faite » (PRD).
function DeLEquipe() {
  const { compte } = useEtat();
  const { autres, messages, encourager } = useEquipe();
  const [envoi, setEnvoi] = useState(false);
  const jour = jourLocal(new Date());
  const lui = compte ? aLaUne(autres, messages, compte, jour) : null;
  if (!compte || !lui) return null;

  const derniere = lui.seances[0];
  const duJour = derniere?.jour === jour;
  const aFaire = aSaluer(lui, messages, compte, jour) === 'oui';
  const envoyer = async (texte: string) => {
    if (envoi) return;
    setEnvoi(true);
    if (await encourager(texte, [lui.id])) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      dire(`Envoyé à ${lui.prenom}`);
    }
    setEnvoi(false);
  };

  return (
    <CarteAutre
      prenom={lui.prenom}
      image={visageDe(lui)}
      titre={duJour || aFaire ? `${lui.prenom} a fini` : lui.prenom}
      detail={derniere ? `${derniere.type ?? 'Séance'} · ${duJour ? `à ${heure(derniere.le)}` : quandEnClair(derniere.le, new Date())}` : 'Rien pour l’instant'}
      phrases={aFaire ? [...PHRASES_APRES_SEANCE].sort((a, b) => a.length - b.length).slice(0, 2) : []} // les plus courtes : elles tiennent sur une ligne
      onPhrase={(p) => void envoyer(p)}
      onPress={() => router.navigate('/equipe')}
    />
  );
}

// Un encouragement reçu (le plus récent pas encore vu), en haut de l'écran : on l'ouvre dans l'Équipe,
// on répond « Merci » d'un geste, ou on le ferme.
function BulleMot() {
  const marges = useSafeAreaInsets(); // sous l'heure et la batterie : sinon elles cachent le message
  const { autres, aVoir, marquerVu, encourager } = useEquipe();
  const dernier = aVoir[0];
  const autre = autres.find((m) => m.id === dernier?.de);
  if (!autre) return null;

  const ouvrir = () => {
    void marquerVu();
    router.navigate('/equipe');
  };
  const merci = async () => {
    if (await encourager('Merci', [autre.id])) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void marquerVu();
  };

  return (
    <Animated.View key={`mot-${dernier.id}`} entering={ARRIVEE_TARDIVE} exiting={FadeOut.duration(DUREE.rapide)} style={[styles.bulle, { top: marges.top + 6 }]}>
      {/* Deux boutons côte à côte, pas l'un dans l'autre : un bouton ne peut pas en contenir un autre. */}
      <View style={{ flex: 1 }}>
        <Touchable libelle={`Ouvrir l’Équipe : message de ${autre.prenom}`} onPress={ouvrir}>
          <View style={styles.ligne}>
            <Image source={visageDe(autre)} style={styles.avatarBulle} />
            <View style={{ flex: 1 }}>
              <Text style={[styleTexte(12), { color: 'rgba(255,255,255,0.62)' }]} numberOfLines={1}>
                {`${autre.prenom} t’encourage${aVoir.length > 1 ? ` · ${aVoir.length - 1} autre${aVoir.length > 2 ? 's' : ''}` : ''}`}
              </Text>
              <Text style={[styleTexte(15, true), { color: '#FFFFFF' }]} numberOfLines={2}>{dernier.texte}</Text>
            </View>
          </View>
        </Touchable>
      </View>
      <Touchable libelle={`Répondre « Merci » à ${autre.prenom}`} onPress={() => void merci()}>
        <View style={[styles.merci, { backgroundColor: ORANGE_MERCI }]}>
          <Text style={[styleTexte(14, true), { color: '#FFFFFF' }]}>Merci</Text>
        </View>
      </Touchable>
    </Animated.View>
  );
}

// « On y va ensemble » (marche 3, case 2). Toute la logique est dans regles/ensemble.ts (testée) :
// cette carte ne fait qu'afficher ce que carteEnsemble() décide et envoyer le geste choisi.
function CarteEnsemble() {
  const { compte, validations } = useEtat();
  const { exercices } = useBibliotheque();
  const { programme, deplacer } = useProgramme();
  const { aujourdhui, membres, etat, lettre, envoi, faire } = useEnsemble();
  if (!compte) return null;

  const carte = carteEnsemble({
    etat,
    moi: compte,
    autres: membres.length,
    programme,
    valides: new Set(validations.map((v) => v.seanceId)),
    aujourdhui,
    lettre,
    commencee: (id) => lireBrouillonEnMemoire(cleBrouillon(compte, id, aujourdhui)).commenceLe !== null,
    raison: (commune, remplace) => (programme ? raisonCommuneImpossible(programme, commune, remplace, aujourdhui, aujourdhui, exercices) : 'Programme absent.'),
  });
  if (carte.type === 'rien') return null;

  const prenom = (id: string) => membres.find((m) => m.id === id)?.prenom ?? 'Quelqu’un';
  const enCours = envoi === 'en-cours';
  const geste = (action: () => Promise<boolean>) => async () => {
    if (enCours) return;
    if (await action()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  let surtitre = 'Open gym ensemble';
  let titre = '';
  let detail: string | null = null;
  const boutons: { libelle: string; principal: boolean; action: () => Promise<boolean> }[] = [];
  // Un open gym ramené pour l'occasion retourne à son jour prévu, s'il est encore à venir.
  const remplace = programme?.seances.find((s) => s.id === etat.remplace);
  const retour = remplace?.deplaceDe && remplace.deplaceDe > aujourdhui ? remplace.deplaceDe : null;
  const seRetirer = async () => {
    if (!(await faire('retire'))) return false;
    if (remplace && retour) await deplacer(remplace.id, retour);
    return true;
  };
  // Le retrait change la séance des autres : une petite question d'abord (choix de Curtis, 04/12).
  // On peut de toute façon reproposer ou revenir tant que son open gym n'est pas commencé.
  const retirer = {
    libelle: 'Finalement chacun la sienne',
    principal: false,
    action: async () => {
      const oui = await confirmer(
        'Tu n’y vas plus ?',
        'Ta séance redevient ton open gym habituel. Tu pourras revenir dessus tant qu’elle n’est pas commencée.',
        'Chacun la sienne',
      );
      return oui ? seRetirer() : false;
    },
  };

  switch (carte.type) {
    case 'proposer': {
      // Après un retrait, on le dit : la carte revient pour pouvoir relancer, pas par erreur.
      const relance = etat.monGeste === 'retire';
      titre = relance ? 'Reproposer ?' : 'On y va ensemble ?';
      detail = `${listeDePrenoms(membres.map((m) => m.prenom))} reçoi${membres.length > 1 ? 'vent' : 't'} la proposition. Ta séance du jour devient la séance commune, à ton niveau.`;
      boutons.push({ libelle: relance ? 'Reproposer' : 'Proposer', principal: true, action: () => faire('propose', { commune: carte.lettre, remplace: carte.remplace }) });
      break;
    }
    case 'revenir': {
      const { rejoindre } = carte;
      titre = `${listeDePrenoms(carte.avec.map(prenom))} y ${carte.avec.length > 1 ? 'vont' : 'va'}`;
      detail = `Tu fais la tienne. Tu peux encore venir tant que ta séance n’est pas commencée.${
        rejoindre.ramene ? ` Ton open gym de ${jourEnClair(rejoindre.ramene, null).split(' ')[0]} passerait à aujourd’hui.` : ''
      }`;
      boutons.push({
        libelle: 'Finalement j’y vais',
        principal: false,
        action: async () => {
          if (rejoindre.ramene) await deplacer(rejoindre.remplace, aujourdhui);
          return faire('rejoint', { remplace: rejoindre.remplace });
        },
      });
      break;
    }
    case 'en-attente':
      titre = carte.declinent.length ? `${listeDePrenoms(carte.declinent.map(prenom))} fai${carte.declinent.length > 1 ? 'ont' : 't'} la sienne` : 'Proposition envoyée';
      detail = carte.declinent.length ? 'Tu gardes ton open gym du jour.' : 'Ta séance devient la séance commune dès que quelqu’un dit oui.';
      // Tout le groupe a dit « chacun la sienne » : on referme simplement la carte.
      if (carte.peutRetirer)
        boutons.push(carte.declinent.length >= membres.length ? { libelle: 'D’accord', principal: false, action: seRetirer } : retirer);
      break;
    case 'a-lieu':
      surtitre = 'Open gym à plusieurs';
      titre = `Avec ${listeDePrenoms(carte.avec.map(prenom))}`;
      detail = `Ta séance du jour est la séance commune, à ton niveau.${retour ? ` Si tu changes d’avis, ton open gym retourne à ${jourEnClair(retour, null).split(' ')[0]}.` : ''}`;
      if (carte.peutRetirer) boutons.push(retirer);
      break;
    case 'invite': {
      const { rejoindre } = carte;
      surtitre = prenom(carte.de);
      titre = 'Open gym ensemble aujourd’hui ?';
      detail = rejoindre
        ? rejoindre.ramene
          ? `Ton open gym de ${jourEnClair(rejoindre.ramene, null).split(' ')[0]} passe à aujourd’hui. Rien en plus dans ta semaine.`
          : 'Ta séance du jour devient la séance commune, à ton niveau.'
        : `Pas pour toi aujourd’hui. ${carte.raison ?? ''}`;
      if (rejoindre) {
        boutons.push({
          libelle: 'On y va',
          principal: true,
          action: async () => {
            if (rejoindre.ramene) await deplacer(rejoindre.remplace, aujourdhui);
            return faire('rejoint', { remplace: rejoindre.remplace });
          },
        });
      }
      boutons.push({ libelle: 'Chacun la sienne', principal: !rejoindre, action: () => faire('decline') });
      break;
    }
  }

  return (
    <Animated.View key={`ensemble-${carte.type}`} entering={ARRIVEE_TARDIVE} exiting={FadeOut.duration(DUREE.rapide)}>
      <Carte style={styles.carte}>
        <View style={styles.ligne}>
          <Icone nom="users" couleur={THEME.texteDoux} taille={18} />
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>{surtitre}</Text>
        </View>
        <Text style={[styleTitre(24), { color: THEME.texte, marginTop: 10 }]}>{titre}</Text>
        {detail && <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>{detail}</Text>}
        {envoi === 'echec' && (
          <Text style={[styleTexte(13, true), { color: THEME.texte, marginTop: 8 }]}>Pas envoyé : vérifie le réseau et réessaie.</Text>
        )}
        {boutons.length > 0 && (
          <View style={[styles.phrases, styles.pied, { borderColor: THEME.bordure }]}>
            {boutons.map((b) => (
              <Touchable key={b.libelle} libelle={b.libelle} onPress={() => void geste(b.action)()}>
                <View
                  style={[
                    styles.phrase,
                    b.principal ? { backgroundColor: THEME.accent } : { borderWidth: 1.5, borderColor: THEME.bordure },
                    { opacity: enCours ? 0.5 : 1 },
                  ]}
                >
                  <Text style={[styleTexte(14, true), { color: b.principal ? THEME.surAccent : THEME.texte }]}>{b.libelle}</Text>
                </View>
              </Touchable>
            ))}
          </View>
        )}
      </Carte>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  code: { paddingHorizontal: 20, paddingVertical: 16 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  carte: { padding: 16, marginBottom: 10 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  phrase: { height: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  pied: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  bulle: { position: 'absolute', left: 10, right: 10, minHeight: 74, borderRadius: 37, backgroundColor: '#000000', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  avatarBulle: { width: 50, height: 50, borderRadius: 25 },
  merci: { height: 40, borderRadius: 20, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
});
