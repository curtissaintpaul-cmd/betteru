// Onglet Aujourd'hui (PRD, section 10), d'après le prototype validé par Curtis le 08/12
// (betteru-maquettes/proto-accueil) :
// - l'accueil tient en un écran : bonjour, la scène en relief de l'entraînement (on glisse vers le suivant),
//   la séance en grand, la barre forme · semaine · l'autre et le bouton qui l'ouvre ;
// - en descendant, la suite monte par-dessus comme une feuille : open gym ensemble, les widgets (forme, semaine,
//   l'autre à encourager), puis « Ta journée ».
// Un encouragement reçu s'ouvre en haut, comme l'île dynamique. Les morceaux visuels sont dans ui/Accueil.tsx.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated as AnimatedRN, Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { imageDeMoi, imageDuo } from '../../apparence/images';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { cleBrouillon, lireBrouillonEnMemoire } from '../../donnees/brouillon';
import { useDuo } from '../../donnees/duo';
import { useEnsemble } from '../../donnees/ensemble';
import { useEtat } from '../../donnees/etat';
import { useForme, useSeanceDuJour } from '../../donnees/forme';
import { useProgramme } from '../../donnees/programme';
import { SEANCE_EXEMPLE, type Seance } from '../../donnees/seances';
import { detailActivite, PHRASES_APRES_SEANCE, quandEnClair, semaineDe, titreSeanceFaite, type Activite } from '../../regles/duo';
import { heureEnClair } from '../../regles/base';
import { courseDuJour, resumeSortie } from '../../regles/course';
import { carteEnsemble, listeDePrenoms } from '../../regles/ensemble';
import { couleurForme, phraseVersion } from '../../regles/forme';
import {
  ajouterJours,
  jourEnClair,
  lundiDe,
  nombreExercices,
  prochainOpenGym,
  raisonCommuneImpossible,
  seancesDuJour,
  type SeancePrevue,
} from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { exercicesPrincipaux, NOM_ZONE, zonesDeSeance } from '../../regles/zones';
import { Bloc, EcranFeuille, FilJournee, Mosaique, PageAccueil, TuileAutre, TuileForme, TuileSemaine, type Etape, type SeanceAffichee } from '../../ui/Accueil';
import { confirmer } from '../../ui/confirmer';
import { DefilementContexte } from '../../ui/Defilement';
import { Icone } from '../../ui/Icone';
import { ARRIVEE_TARDIVE, DUREE } from '../../ui/mouvement';
import type { Scene } from '../../ui/SceneRelief';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const ORANGE_MERCI = '#FF6A2B'; // l'orange des muscles allumés, le jour

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const heure = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// Ce que montre la scène pour un entraînement, et la séance en grand dessous.
type Fiche = { scene: Scene; seance: SeanceAffichee; aujourdhui: boolean };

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
  const date = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const aujourdhui = jourLocal(maintenant);
  // La prochaine séance du programme (aujourd'hui ou plus tard). Sans programme reçu, la séance d'exemple T01 ;
  // programme terminé, rien d'inventé.
  const prochaine = prochainOpenGym(programme.programme, aujourdhui);
  const prevue: Seance | undefined = programme.programme
    ? prochaine && { ...prochaine, exemple: false }
    : programme.statut === 'chargement'
      ? undefined
      : SEANCE_EXEMPLE;
  // Aujourd'hui, la version qui tient compte de la forme du jour (allégée, récupération…).
  const duJourAdaptee = useSeanceDuJour(prevue && !prevue.exemple ? prevue.id : undefined);
  const seance: Seance | undefined = prevue && !prevue.exemple && duJourAdaptee.seance ? duJourAdaptee.seance : prevue;
  const adaptation = duJourAdaptee.adaptation;
  // La forme du jour : sa couleur et sa version, ou rien tant qu'elle n'est pas renseignée.
  const formeVue = forme ? FORMES[FORME_DE_COULEUR[adaptation?.couleur ?? couleurForme(forme)]] : null;
  const phraseSeance = seance && !seance.exemple && seance.jour !== aujourdhui
    ? 'Ta forme du jour l’adaptera le jour venu'
    : phraseVersion(forme ? (adaptation?.version ?? null) : null);
  const coursDuJour = seancesDuJour(programme.programme, aujourdhui).find((s) => s.nature === 'cours');
  // Cours réservé par un proche : « CrossFit à 19 h » ; cours du duo : « cours coaché ».
  const ceJour = coursDuJour && (coursDuJour.reserve ? `${coursDuJour.titre} à ${heureEnClair(coursDuJour.reserve.heure)}` : 'cours coaché');
  const validee = (id: string) => validations.findLast((v) => v.seanceId === id && v.date === aujourdhui);
  const quandDe = (s: Seance | SeancePrevue) => ('exemple' in s && s.exemple ? 'Exemple' : majuscule(jourEnClair(s.jour, aujourdhui).split(' ')[0]));

  // Les entraînements de la scène : celui du jour, puis le suivant (deux au plus, dans l'ordre des jours).
  // Un jour de course avec aussi une séance, ce sont ces deux-là.
  const toutes = programme.programme?.seances ?? [];
  const course = courseDuJour(toutes, aujourdhui);
  const courseSuivante = toutes.filter((s) => s.nature === 'course' && s.jour > aujourdhui).sort((a, b) => a.jour.localeCompare(b.jour))[0];
  const entrainements: (Seance | SeancePrevue)[] = [course, seance, courseSuivante]
    .filter((s): s is Seance | SeancePrevue => !!s)
    .sort((a, b) => a.jour.localeCompare(b.jour))
    .slice(0, 2);

  // Un jour sans entraînement a sa scène à lui, le banc, avant la prochaine séance et son vrai décor (Curtis, 14/12).
  const premiere = entrainements[0];
  const reposAujourdhui = !!premiere && premiere.jour !== aujourdhui && !('exemple' in premiere && premiere.exemple);
  const fiches: Fiche[] = (reposAujourdhui ? entrainements.slice(0, 1) : entrainements).map((s) => {
    const quand = quandDe(s);
    const v = validee(s.id);
    const duJour = s.jour === aujourdhui || ('exemple' in s && s.exemple);
    const halo = duJour && formeVue ? formeVue.couleur : null;
    if (s.nature === 'course') {
      const km = s.sortie?.distance_km;
      return {
        aujourdhui: duJour,
        scene: {
          cle: s.id,
          course: true,
          decor: moi?.sport === 'trail' ? 'trail' : 'piste',
          mot: km ? `${String(Math.round(km * 10) / 10).replace('.', ',')} KM` : s.duree_min ? `${s.duree_min} MIN` : 'GO',
          halo,
          choix: `${quand} · Course`,
          libelle: `Ton avatar, en course : ${s.titre}`,
        },
        seance: {
          sur: [quand, 'Course', s.duree_min ? `${s.duree_min} min` : ''].filter(Boolean).join(' · '),
          titre: s.titre,
          detail: s.sortie ? resumeSortie(s) : null,
          action: { libelle: `Ouvrir la sortie ${s.titre}`, onPress: () => router.push(`/course/${s.id}`), faite: v ? v.faite : null },
        },
      };
    }
    // Ce que la séance travaille, allumé sur l'avatar ; le mot géant est la zone au nom le plus court (« DOS »).
    const zones = zonesDeSeance(exercicesPrincipaux(s.blocs).map((e) => e.numero), MUSCLES_EXERCICE);
    const mot = zones.map((z) => NOM_ZONE[z]).sort((a, b) => a.length - b.length)[0] ?? 'Gym';
    return {
      aujourdhui: duJour,
      scene: { cle: s.id, course: false, decor: moi?.sport === 'hybride' ? 'hyrox' : 'salle', mot: mot.toUpperCase(), halo, choix: `${quand} · Muscu`, libelle: `Ton avatar. Travaillé : ${zones.map((z) => NOM_ZONE[z]).join(', ') || 'tout le corps'}` },
      seance: {
        sur: [quand, s.duree_min ? `${s.duree_min} min` : '', `${nombreExercices(s)} exercices`].filter(Boolean).join(' · '),
        titre: s.titre,
        // Une fois la forme donnée, la version retenue (complète, allégée…)
        detail: forme && s.jour === aujourdhui && !v ? phraseSeance : ceJour && s.jour !== aujourdhui ? `Aujourd’hui : ${ceJour}` : null,
        action: { libelle: `Ouvrir la séance ${s.titre}`, onPress: () => router.push(`/seance/${s.id}`), faite: v ? v.faite : null },
      },
    };
  });
  if (reposAujourdhui && coursDuJour) {
    // Un jour de cours n'est pas un jour de repos : la salle, et le cours.
    fiches.unshift({
      aujourdhui: true,
      scene: { cle: coursDuJour.id, course: false, decor: moi?.sport === 'hybride' ? 'hyrox' : 'salle', mot: 'BOX', halo: formeVue?.couleur ?? null, choix: 'Aujourd’hui · Cours', libelle: `Ton avatar, en cours : ${ceJour}` },
      seance: { sur: 'Aujourd’hui · Cours', titre: coursDuJour.reserve ? coursDuJour.titre : 'Cours coaché', detail: coursDuJour.reserve ? `À la box · ${heureEnClair(coursDuJour.reserve.heure)}` : null, action: null },
    });
  } else if (reposAujourdhui) {
    fiches.unshift({
      aujourdhui: false,
      scene: { cle: 'repos', course: false, decor: 'repos', mot: '', halo: formeVue?.couleur ?? null, choix: 'Aujourd’hui · Repos', libelle: 'Ton avatar, au repos' },
      seance: { sur: 'Aujourd’hui · Repos', titre: 'Jour de repos', detail: `Prochaine séance : ${quandDe(premiere).toLowerCase()}`, action: null },
    });
  }
  // Plus rien de prévu (ou programme en route) : l'avatar seul, et on le dit.
  if (!fiches.length) {
    const chargement = programme.statut === 'chargement';
    fiches.push({
      aujourdhui: false,
      scene: { cle: 'repos', course: false, decor: 'repos', mot: '', halo: formeVue?.couleur ?? null, choix: '', libelle: 'Ton avatar' },
      seance: {
        sur: 'Séance du jour',
        titre: chargement ? 'Ouverture…' : 'Programme terminé',
        detail: chargement ? null : 'La suite arrive avec la prochaine préparation.',
        action: null,
      },
    });
  }
  const fiche = fiches[Math.min(actif, fiches.length - 1)];

  // Les séances faites cette semaine (le fil du Duo), la sienne et celle de l'autre, et celles prévues.
  const semaine = semaineDe(duo.fil, compte ?? '', aujourdhui);
  const faitesAutre = duo.autre ? semaineDe(duo.fil, duo.autre.id, aujourdhui).faites : null;
  const lundi = lundiDe(aujourdhui);
  const prevues = programme.programme
    ? toutes.filter((s) => (s.nature === 'open-gym' || s.nature === 'course') && s.jour >= lundi && s.jour <= ajouterJours(lundi, 6)).length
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
        heure: f.seance.action?.faite !== null && f.seance.action ? 'Fait' : 'Aujourd’hui',
        titre: f.seance.titre,
        detail: f.seance.sur,
        faite: f.seance.action?.faite === true,
        onPress: f.seance.action?.onPress,
      })),
    ...(duo.autre
      ? duo.fil
          .filter((a) => a.proprietaire === duo.autre?.id && a.jour === aujourdhui)
          .map((a) => ({ heure: heure(a.noteeLe), titre: titreSeanceFaite(duo.autre!.prenom, a.type), detail: detailActivite(a), faite: true }))
      : []),
  ];

  return (
    <DefilementContexte.Provider value={defilement}>
      <EcranFeuille
        defilement={defilement}
        rafraichir={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor={THEME.texteDoux} />}
        accueil={
          <PageAccueil
            prenom={moi.prenom}
            sexe={moi.sexe}
            date={majuscule(date)}
            imageProfil={imageDeMoi(profil, moi)}
            onProfil={() => router.push('/profil')}
            scenes={fiches.map((f) => f.scene)}
            actif={Math.min(actif, fiches.length - 1)}
            onActif={setActif}
            seance={fiche.seance}
            barre={{
              forme: { couleur: formeVue?.couleur ?? null, titre: formeVue?.titre ?? 'Ta forme' },
              semaine: prevues ? `Semaine ${semaine.faites}/${prevues}` : `Semaine ${semaine.faites}`,
              autre: duo.autre && faitesAutre !== null ? { image: imageDuo(duo.autre.prenom, duo.autre.portrait), prenom: duo.autre.prenom, nombre: faitesAutre } : null,
            }}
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
    </DefilementContexte.Provider>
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
      <Verre theme={THEME} rayon={24} relief style={styles.carte}>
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
      </Verre>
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
