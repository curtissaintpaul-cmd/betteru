// Onglet Aujourd'hui (PRD, section 10), d'après la maquette validée par Curtis le 22/12
// (betteru-maquettes/refonte-22-12) :
// - l'accueil tient en un écran : la scène du jour, qu'on glisse vers les six jours suivants, et un panneau de verre
//   avec la séance, un seul grand bouton, la bille de la forme et l'autre ;
// - en descendant, la suite monte par-dessus comme une feuille : open gym ensemble, les widgets (forme, semaine,
//   l'autre à encourager), puis « Ta journée ».
// Un encouragement reçu s'ouvre en haut, comme l'île dynamique. Les morceaux visuels sont dans ui/Accueil.tsx.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated as AnimatedRN, Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeSalle } from '../../apparence/affiches';
import { imageDeMoi, imageDuo } from '../../apparence/images';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { cleBrouillon, lireBrouillonEnMemoire, useBrouillon } from '../../donnees/brouillon';
import { useDuo } from '../../donnees/duo';
import { useEnsemble } from '../../donnees/ensemble';
import { useEtat } from '../../donnees/etat';
import { useForme, useSeanceDuJour } from '../../donnees/forme';
import { useProgramme } from '../../donnees/programme';
import { SEANCE_EXEMPLE, type Seance } from '../../donnees/seances';
import { detailActivite, PHRASES_APRES_SEANCE, quandEnClair, semaineDe, titreSeanceFaite, type Activite } from '../../regles/duo';
import { heureEnClair } from '../../regles/base';
import { resumeSortie } from '../../regles/course';
import { carteEnsemble, listeDePrenoms } from '../../regles/ensemble';
import { couleurForme, phraseVersion } from '../../regles/forme';
import {
  exercicesVisibles,
  ajouterJours,
  jourEnClair,
  joursAVenir,
  lundiDe,
  raisonCommuneImpossible,
  seancesDuJour,
  type SeancePrevue,
} from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { afficheDeSeance } from '../../regles/zones';
import { Carte } from '../../ui/Carte';
import { Bloc, EcranFeuille, FilJournee, Mosaique, PageAccueil, TuileAutre, TuileForme, TuileSemaine, type Etape, type JourScene } from '../../ui/Accueil';
import { confirmer } from '../../ui/confirmer';
import { Icone } from '../../ui/Icone';
import { ARRIVEE_TARDIVE, DUREE } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';

const ORANGE_MERCI = '#FF6A2B'; // l'orange des muscles allumés, le jour

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const heure = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// Un écran de la scène, et la séance notée aujourd'hui (faite, pas faite, ou pas encore).
type Fiche = JourScene & { faite: boolean | null };

export default function Aujourdhui() {
  const { pret, profil, moi, compte, validations } = useEtat();
  const [defilement] = useState(() => new AnimatedRN.Value(0));
  const { forme } = useForme();
  const bibliotheque = useBibliotheque();
  const programme = useProgramme();
  const duo = useDuo();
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
    const faite = validations.findLast((v) => v.seanceId === s.id && v.date === aujourdhui)?.faite ?? null;
    const base = { aujourdhui: duJour, date: exemple ? 'Exemple' : dateDe(s.jour), titre: s.titre, faite };
    // Deux entraînements le même jour : le premier annonce le second.
    const puis = suivante && `puis ${suivante.titre.charAt(0).toLowerCase()}${suivante.titre.slice(1)}`;
    const detail = (...morceaux: (string | number | false | null | undefined)[]) => [faite === false && 'Pas faite', ...morceaux, puis].filter(Boolean).join(' · ') || null;

    if (s.nature === 'cours') {
      return {
        ...base,
        titre: s.reserve ? s.titre : 'Cours coaché',
        detail: detail(s.reserve ? `À ${heureEnClair(s.reserve.heure)}, à la box` : 'Le coach s’occupe de tout'),
        action: null,
        scene: { cle: s.id, decor: decorSalle, miroir: true, mot: 'COURS', libelle: `Ton avatar, en cours : ${s.titre}` },
      };
    }
    if (s.nature === 'course') {
      // Sans sortie détaillée, la distance est souvent dans le titre (« 5 km chronométré »).
      const km = s.sortie?.distance_km ?? Number(/(\d+(?:[.,]\d+)?)\s*km\b/i.exec(s.titre)?.[1].replace(',', '.') ?? 0);
      const mot = km ? `${String(Math.round(km * 10) / 10).replace('.', ',')}  KM` : s.duree_min ? `${s.duree_min}  MIN` : 'GO';
      return {
        ...base,
        detail: detail(s.sortie ? resumeSortie(s) : 'Course', s.duree_min && `${s.duree_min} min`),
        action: { libelle: faite === null ? 'Voir la course' : 'Revoir', onPress: () => router.push(`/course/${s.id}`) },
        scene: { cle: s.id, decor: moi?.sport === 'trail' ? 'trail' : 'piste', mot: faite ? 'FAIT' : mot, libelle: `Ton avatar, en course : ${s.titre}` },
      };
    }
    const { mot, zones } = afficheDeSeance(s.blocs, MUSCLES_EXERCICE);
    // Le même compte que la page de la séance : sans les exercices retirés par prudence.
    const connu = (numero: number) => !bibliotheque.prudent || bibliotheque.trouver(numero) !== undefined;
    const nombre = s.blocs.reduce((n, b) => n + exercicesVisibles(b, bibliotheque.prudent, connu).visibles.length, 0);
    // Une fois la forme donnée, on dit la version retenue si ce n'est pas la complète.
    const version = duJour && faite === null && adaptation?.version && adaptation.version !== 'complete' && phraseVersion(adaptation.version);
    const commencer = duJour && faite === null;
    return {
      ...base,
      detail: detail(version, s.duree_min && `${s.duree_min} min`, !version && nombre > 0 && `${nombre} exercices`),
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

  // Les séances faites cette semaine (le fil du Duo), les siennes, et celles prévues ; et ce que l'autre a fait aujourd'hui.
  const semaine = semaineDe(duo.fil, compte ?? '', aujourdhui);
  const autreAujourdhui = duo.fil.filter((a) => a.proprietaire === duo.autre?.id && a.jour === aujourdhui);
  const lundi = lundiDe(aujourdhui);
  const prevues = programme.programme
    ? programme.programme.seances.filter((s) => (s.nature === 'open-gym' || s.nature === 'course') && s.jour >= lundi && s.jour <= ajouterJours(lundi, 6)).length
    : null;

  const actualiser = async () => {
    setActualisation(true);
    await Promise.all([programme.actualiser(), bibliotheque.actualiser(), duo.actualiser(), ensemble.actualiser()]);
    setActualisation(false);
  };
  const ouvrirForme = () => router.push('/forme');

  // Personne n'est connecté sur cet iPhone : retour à l'accueil pour choisir son profil.
  if (!moi) return pret ? <Redirect href="/" /> : null;

  // Ta journée, de haut en bas : la forme, ses entraînements du jour, ce qu'a fait l'autre.
  const etapes: Etape[] = [
    forme && formeVue
      ? { heure: heure(forme.noteeLe), titre: `Ta forme : ${formeVue.titre.toLowerCase()}`, detail: formeVue.seance, faite: true, onPress: ouvrirForme }
      : { heure: 'À faire', titre: 'Ta forme du jour', detail: 'Pas encore donnée', faite: false, onPress: ouvrirForme },
    ...fiches
      .filter((f) => f.aujourdhui)
      .map((f) => ({
        heure: f.faite === null ? 'Aujourd’hui' : f.faite ? 'Fait' : 'Pas fait',
        titre: f.titre,
        detail: f.detail ?? '',
        faite: f.faite === true,
        onPress: f.action?.onPress,
      })),
    ...(duo.autre
      ? autreAujourdhui.map((a) => ({ heure: heure(a.noteeLe), titre: titreSeanceFaite(duo.autre!.prenom, a.type), detail: detailActivite(a), faite: true }))
      : []),
  ];

  return (
    <>
      <EcranFeuille
        defilement={defilement}
        rafraichir={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor={THEME.texteDoux} />}
        accueil={
          <PageAccueil
            sexe={moi.sexe}
            jours={fiches}
            actif={Math.min(actif, fiches.length - 1)}
            onActif={setActif}
            imageProfil={imageDeMoi(profil, moi)}
            onProfil={() => router.push('/profil')}
            forme={{ couleur: formeVue?.couleur ?? null, titre: formeVue?.titre ?? 'Ta forme', onPress: ouvrirForme }}
            autre={duo.autre && { image: imageDuo(duo.autre.prenom, duo.autre.portrait), prenom: duo.autre.prenom, faite: autreAujourdhui.length > 0 }}
          />
        }
      >
        {/* « On y va ensemble » : proposer, répondre, ou qui vient (choix de Curtis, 01/12) */}
        <View style={styles.ensemble}>
          <CarteEnsemble />
        </View>
        <Bloc titre="En un coup d’œil">
          <Mosaique>
            <TuileForme forme={formeVue && { couleur: formeVue.couleur, titre: formeVue.titre, phrase: formeVue.seance }} onPress={ouvrirForme} />
            <TuileSemaine faites={semaine.faites} prevues={prevues || null} jours={semaine.jours} onPress={() => router.navigate('/semaine')} />
            <TuileDeLAutre />
          </Mosaique>
        </Bloc>
        <Bloc titre="Ta journée">
          <FilJournee etapes={etapes} />
        </Bloc>
      </EcranFeuille>

      {/* Un encouragement reçu s'ouvre en haut, comme l'île dynamique */}
      <BulleMot />
    </>
  );
}

const MERCI_AFFICHE = 1800; // ms : « Envoyé » reste visible, puis la tuile revient à sa dernière séance

// L'autre : sa dernière séance faite ; à encourager en un geste tant qu'on ne l'a pas fait.
function TuileDeLAutre() {
  const { autre, fil, aEncourager, encourager } = useDuo();
  // Une fois le mot parti, la séance n'est plus « à encourager » : on la garde le temps du « Envoyé ».
  const [envoye, setEnvoye] = useState<{ seance: Activite; texte: string } | null>(null);
  useEffect(() => {
    if (!envoye) return;
    const minuteur = setTimeout(() => setEnvoye(null), MERCI_AFFICHE);
    return () => clearTimeout(minuteur);
  }, [envoye]);
  if (!autre) return null;

  const seance = envoye?.seance ?? aEncourager;
  const derniere = seance ?? fil.find((a) => a.proprietaire === autre.id);
  const envoyer = async (texte: string) => {
    if (envoye || !seance) return;
    if (await encourager(texte)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEnvoye({ seance, texte });
    }
  };

  return (
    <TuileAutre
      prenom={autre.prenom}
      image={imageDuo(autre.prenom, autre.portrait)}
      ligne={derniere ? `${derniere.type ?? 'Séance'} faite · ${quandEnClair(derniere.noteeLe, new Date())}` : 'Pas encore de séance'}
      phrases={seance ? [...PHRASES_APRES_SEANCE].sort((a, b) => a.length - b.length).slice(0, 2) : []} // les plus courtes : la tuile est étroite
      envoye={envoye?.texte ?? null}
      onPhrase={(p) => void envoyer(p)}
      onPress={() => router.navigate('/duo')}
    />
  );
}

// Un encouragement reçu (le plus récent pas encore vu), en haut de l'écran : on l'ouvre dans le Duo,
// on répond « Merci » d'un geste, ou on le ferme.
function BulleMot() {
  const marges = useSafeAreaInsets(); // sous l'heure et la batterie : sinon elles cachent le message
  const { autre, aVoir, marquerVu, encourager } = useDuo();
  const dernier = aVoir[0];
  if (!autre || !dernier) return null;

  const ouvrir = () => {
    void marquerVu();
    router.navigate('/duo');
  };
  const merci = async () => {
    if (await encourager('Merci')) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void marquerVu();
  };

  return (
    <Animated.View key={`mot-${dernier.id}`} entering={ARRIVEE_TARDIVE} exiting={FadeOut.duration(DUREE.rapide)} style={[styles.bulle, { top: marges.top + 6 }]}>
      {/* Deux boutons côte à côte, pas l'un dans l'autre : un bouton ne peut pas en contenir un autre. */}
      <View style={{ flex: 1 }}>
        <Touchable libelle={`Ouvrir le Duo : message de ${autre.prenom}`} onPress={ouvrir}>
          <View style={styles.ligne}>
            <Image source={imageDuo(autre.prenom, autre.portrait)} style={styles.avatarBulle} />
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
  ensemble: { paddingHorizontal: 20, paddingTop: 16 },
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
