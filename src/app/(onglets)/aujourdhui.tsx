// Onglet Aujourd'hui (PRD, section 10), direction « Halo » choisie par Curtis le 07/12 : la page tourne autour
// de l'avatar 3D, seul au centre, muscles du jour allumés. Dessous, sans carte : le prochain entraînement en
// grand (la course un jour de course), puis une barre forme · semaine · l'autre. Une fois la forme donnée, le
// halo derrière l'avatar prend sa couleur. Un encouragement reçu s'ouvre en haut, comme l'île dynamique.
// En faisant défiler : open gym ensemble, ce qu'a fait l'autre.
//
// Prototype de mouvement : les éléments arrivent l'un après l'autre quand on vient de l'accueil.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated as AnimatedRN, Image, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS } from '../../apparence/images';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, GRIS_FORME, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { cleBrouillon, lireBrouillonEnMemoire } from '../../donnees/brouillon';
import { useDuo } from '../../donnees/duo';
import { useEnsemble } from '../../donnees/ensemble';
import { useEtat } from '../../donnees/etat';
import { useForme, useSeanceDuJour } from '../../donnees/forme';
import { useProgramme } from '../../donnees/programme';
import { SEANCE_EXEMPLE, type Seance } from '../../donnees/seances';
import { detailActivite, PHRASES_APRES_SEANCE, quandEnClair, semaineDe, titreSeanceFaite } from '../../regles/duo';
import { courseDuJour, resumeSortie } from '../../regles/course';
import { carteEnsemble, listeDePrenoms } from '../../regles/ensemble';
import { couleurForme, phraseVersion } from '../../regles/forme';
import { jourEnClair, nombreExercices, prochainOpenGym, raisonCommuneImpossible, seancesDuJour } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { exercicesPrincipaux, ZONES_COURSE, zonesDeSeance } from '../../regles/zones';
import { AfficheAvatar } from '../../ui/AfficheAvatar';
import { confirmer } from '../../ui/confirmer';
import { DefilementContexte } from '../../ui/Defilement';
import { Icone } from '../../ui/Icone';
import { ARRIVEE_TARDIVE, arrivee, COURBE, DUREE } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

// Le temps que la séance se referme en zoom : la carte se met à jour juste après, quand on la voit.
const APRES_RETOUR = 450;
const ORANGE_MERCI = '#FF6A2B'; // l'orange des muscles allumés, le jour

export default function Aujourdhui() {
  const marges = useSafeAreaInsets();
  const { pret, profil, compte, validations } = useEtat();
  const ecran = useWindowDimensions();
  const [defilement] = useState(() => new AnimatedRN.Value(0));
  const { forme } = useForme();
  const bibliotheque = useBibliotheque();
  const programme = useProgramme();
  const duo = useDuo();
  const ensemble = useEnsemble();
  const [actualisation, setActualisation] = useState(false);
  const [placeAvatar, setPlaceAvatar] = useState(0);
  const maintenant = new Date();
  const date = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const aujourdhui = jourLocal(maintenant);
  // La carte montre la prochaine séance du programme (aujourd'hui ou plus tard). Sans programme
  // reçu, la séance d'exemple T01 ; programme terminé, rien d'inventé.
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
  // La forme du jour : sa couleur, ou gris tant qu'elle n'est pas renseignée.
  const etat = forme
    ? (() => {
        const a = FORMES[FORME_DE_COULEUR[adaptation?.couleur ?? couleurForme(forme)]];
        return { couleur: a.couleur, titre: a.titre };
      })()
    : { couleur: GRIS_FORME, titre: 'Comment ça va ?' };
  const phraseSeance = seance && !seance.exemple && seance.jour !== aujourdhui
    ? 'Ta forme du jour l’adaptera le jour venu'
    : phraseVersion(forme ? (adaptation?.version ?? null) : null);
  const duJour = seancesDuJour(programme.programme, aujourdhui);
  const ceJour = duJour.some((s) => s.nature === 'cours') ? 'cours coaché' : undefined;
  // Ce que la séance travaille, allumé sur l'avatar (les muscles éclairés de ses exercices illustrés).
  // Un jour de course, c'est elle l'entraînement du jour ; sinon la séance (du jour ou la prochaine, et on le dit).
  const course = courseDuJour(programme.programme?.seances ?? [], aujourdhui);
  const zones = course
    ? ZONES_COURSE
    : seance
      ? zonesDeSeance(exercicesPrincipaux(seance.blocs).map((e) => e.numero), MUSCLES_EXERCICE)
      : [];
  const quand = !seance || seance.exemple || seance.jour === aujourdhui ? 'Aujourd’hui' : jourEnClair(seance.jour, aujourdhui);
  const validationDuJour = seance && validations.findLast((v) => v.seanceId === seance.id && v.date === aujourdhui);
  // Les séances faites cette semaine, la sienne et celle de l'autre (le fil du Duo).
  const faitesMoi = compte ? semaineDe(duo.fil, compte, aujourdhui).faites : 0;
  const faitesAutre = duo.autre ? semaineDe(duo.fil, duo.autre.id, aujourdhui).faites : null;

  const actualiser = async () => {
    setActualisation(true);
    await Promise.all([programme.actualiser(), bibliotheque.actualiser(), duo.actualiser(), ensemble.actualiser()]);
    setActualisation(false);
  };

  const ouvrirForme = () => router.push('/forme');

  // Personne n'est connecté sur cet iPhone : retour à l'accueil pour choisir son profil.
  if (!profil) return pret ? <Redirect href="/" /> : null;

  const petit = (fort = false) => [styleTexte(13, fort), { color: THEME.texteDoux }];

  // Le prochain entraînement, en grand sous l'avatar : la course un jour de course, sinon la séance.
  const ouvrirSeance = seance ? () => router.push(`/seance/${seance.id}`) : undefined;
  const heros = course
    ? {
        sur: ['Aujourd’hui', 'Course'],
        titre: course.titre,
        detail: course.sortie ? resumeSortie(course) : null,
        ouvrir: () => router.push(`/course/${course.id}`),
        libelle: `Ouvrir la sortie ${course.titre}`,
      }
    : seance
      ? {
          sur: [seance.exemple ? 'Exemple' : quand, seance.duree_min ? `${seance.duree_min} min` : '', `${nombreExercices(seance)} exercices`],
          titre: seance.titre,
          // Une fois la forme donnée, la version retenue (complète, allégée…)
          detail: forme && seance.jour === aujourdhui && !validationDuJour ? phraseSeance : ceJour && seance.jour !== aujourdhui ? `Aujourd’hui : ${ceJour}` : null,
          ouvrir: ouvrirSeance!,
          libelle: `Ouvrir la séance ${seance.titre}`,
        }
      : null;

  return (
    <DefilementContexte.Provider value={defilement}>
      <View style={[styles.page, { backgroundColor: THEME.fond }]}>
        <AnimatedRN.ScrollView
          contentContainerStyle={{ paddingTop: marges.top + 12, paddingBottom: marges.bottom + 82, paddingHorizontal: 20, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor={THEME.texteDoux} />}
          onScroll={AnimatedRN.event([{ nativeEvent: { contentOffset: { y: defilement } } }], { useNativeDriver: true })}
        >
          {/* Salutation, posée directement sur le fond */}
          <Animated.View entering={arrivee(0)} style={styles.entete}>
            <View style={{ flex: 1 }}>
              <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>{date}</Text>
              <Text style={[styleTitre(30), { color: THEME.texte, marginTop: 4 }]}>Bonjour {profil}</Text>
            </View>
            <Touchable libelle="Ouvrir mon profil" onPress={() => router.push('/profil')}>
              <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: THEME.bordure }]} />
            </Touchable>
          </Animated.View>

          {/* L'avatar, seul au centre, avec le halo de la forme : il prend toute la place libre de l'écran */}
          <Animated.View
            entering={arrivee(1)}
            style={{ marginHorizontal: -20, flex: 1, minHeight: ecran.height * 0.4 }}
            onLayout={(e) => setPlaceAvatar(Math.round(e.nativeEvent.layout.height))}
          >
            <AfficheAvatar profil={profil} zones={zones} course={!!course} halo={forme ? etat.couleur : null} hauteur={placeAvatar || Math.round(ecran.height * 0.4)} />
          </Animated.View>

          {/* Le prochain entraînement, sans carte */}
          <Animated.View entering={arrivee(2)}>
            {heros ? (
              <Touchable libelle={heros.libelle} onPress={heros.ouvrir}>
                <View>
                  <Text style={[petit(true), styles.capitale]} numberOfLines={1}>{heros.sur.filter(Boolean).join(' · ')}</Text>
                  <Text style={[styleTitre(36), { color: THEME.texte, marginTop: 4 }]} numberOfLines={2}>{heros.titre}</Text>
                  {heros.detail && <Text style={[petit(true), { marginTop: 2 }]} numberOfLines={2}>{heros.detail}</Text>}
                </View>
              </Touchable>
            ) : (
              <View>
                <Text style={[petit(true), styles.capitale]}>Séance du jour</Text>
                <Text style={[styleTitre(36), { color: THEME.texte, marginTop: 4 }]}>{programme.statut === 'chargement' ? 'Ouverture…' : 'Programme terminé'}</Text>
                {programme.statut !== 'chargement' && (
                  <Text style={[petit(), { marginTop: 2 }]}>Plus de séance prévue. La suite arrive avec la prochaine préparation.</Text>
                )}
              </View>
            )}
          </Animated.View>

          {/* Une seule barre : forme · semaine · l'autre, et le bouton qui ouvre l'entraînement */}
          <Animated.View entering={arrivee(3)} style={[styles.ligne, { marginTop: 12, marginBottom: 12 }]}>
            <Verre theme={THEME} rayon={24} relief style={styles.barre}>
              <Touchable libelle={forme ? `Forme du jour : ${etat.titre}` : 'Renseigner la forme du jour'} onPress={ouvrirForme}>
                <View style={styles.segment}>
                  {forme ? <View style={[styles.pastille, { backgroundColor: etat.couleur }]} /> : <Icone nom="heart" couleur={THEME.texte} taille={16} />}
                  <Text style={[styleTexte(13, true), { color: THEME.texte }]} numberOfLines={1}>{forme ? etat.titre : 'Ta forme'}</Text>
                </View>
              </Touchable>
              <View style={[styles.separation, { backgroundColor: THEME.bordure }]} />
              <Touchable libelle={`Ta semaine : ${faitesMoi} séance${faitesMoi > 1 ? 's' : ''} faite${faitesMoi > 1 ? 's' : ''}`} onPress={() => router.navigate('/semaine')}>
                <View style={styles.segment}>
                  <Icone nom="flame" couleur={THEME.texte} taille={16} />
                  <Text style={[styleTexte(13, true), { color: THEME.texte }]} numberOfLines={1}>{faitesMoi ? `Semaine ${faitesMoi}` : 'Ta semaine'}</Text>
                </View>
              </Touchable>
              {duo.autre && faitesAutre !== null && (
                <>
                  <View style={[styles.separation, { backgroundColor: THEME.bordure }]} />
                  <Touchable libelle={`${duo.autre.prenom} : ${faitesAutre} cette semaine`} onPress={() => router.navigate('/duo')}>
                    <View style={styles.segment}>
                      <Image source={AVATARS[duo.autre.prenom]} style={styles.mini} />
                      {faitesAutre > 0 && <Text style={[styleTexte(13, true), { color: THEME.texte }]}>{faitesAutre}</Text>}
                    </View>
                  </Touchable>
                </>
              )}
            </Verre>
            {heros && (
              validationDuJour && !course ? (
                <Animated.View key="validee" entering={ZoomIn.delay(APRES_RETOUR).duration(DUREE.normale).easing(COURBE)} style={[styles.rond, { backgroundColor: THEME.accent }]}>
                  <Icone nom={validationDuJour.faite ? 'check' : 'x'} couleur={THEME.surAccent} taille={20} epaisseur={2.6} />
                </Animated.View>
              ) : (
                <Touchable libelle={heros.libelle} onPress={heros.ouvrir}>
                  <View style={[styles.rond, { backgroundColor: THEME.accent }]}>
                    <Icone nom="chevron-right" couleur={THEME.surAccent} taille={22} epaisseur={2.4} />
                  </View>
                </Touchable>
              )
            )}
          </Animated.View>

          {/* Un jour de course avec aussi une séance : la séance, plus bas */}
          {course && seance && seance.jour === aujourdhui && ouvrirSeance && (
            <Touchable libelle={`Ouvrir la séance ${seance.titre}`} onPress={ouvrirSeance}>
              <Verre theme={THEME} rayon={22} relief style={styles.carte}>
                <Text style={[petit(true), styles.capitale]}>Aussi aujourd’hui</Text>
                <Text style={[styleTitre(22), { color: THEME.texte, marginTop: 6 }]} numberOfLines={1}>{seance.titre}</Text>
              </Verre>
            </Touchable>
          )}

          {/* « On y va ensemble » : proposer, répondre, ou qui vient (choix de Curtis, 01/12) */}
          <CarteEnsemble />

          {/* Ce qu'a fait le groupe aujourd'hui, pour l'encourager */}
          <CarteSeanceAutre />
        </AnimatedRN.ScrollView>

        {/* Un encouragement reçu s'ouvre en haut, comme l'île dynamique */}
        <BulleMot />
      </View>
    </DefilementContexte.Provider>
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
            <Image source={AVATARS[autre.prenom]} style={styles.avatarBulle} />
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

const MERCI_AFFICHE = 1800; // ms : « Envoyé » reste visible, puis le bloc s'en va

function CarteSeanceAutre() {
  const { autre, aEncourager, encourager, ecarterSeance } = useDuo();
  // Une fois le mot parti, la séance n'est plus « à encourager » : on la garde le temps du « Envoyé ».
  const [envoye, setEnvoye] = useState<{ seance: NonNullable<typeof aEncourager>; texte: string } | null>(null);
  useEffect(() => {
    if (!envoye) return;
    const minuteur = setTimeout(() => setEnvoye(null), MERCI_AFFICHE);
    return () => clearTimeout(minuteur);
  }, [envoye]);

  const seance = envoye?.seance ?? aEncourager;
  if (!autre || !seance) return null;

  const envoyer = async (texte: string) => {
    if (envoye) return;
    if (await encourager(texte)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEnvoye({ seance, texte });
    }
  };

  return (
    <Animated.View key={`seance-${seance.id}`} entering={ARRIVEE_TARDIVE} exiting={FadeOut.duration(DUREE.rapide)}>
      <View>
        <Verre theme={THEME} rayon={24} relief style={styles.carte}>
          <View style={styles.ligne}>
            <Image source={AVATARS[autre.prenom]} style={styles.petitAvatar} />
            <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>
              {`${autre.prenom} · ${quandEnClair(seance.noteeLe, new Date())}`}
            </Text>
            <View style={styles.fermer} />
          </View>
          <Text style={[styleTitre(24), { color: THEME.texte, marginTop: 10 }]}>{titreSeanceFaite(autre.prenom, seance.type)}</Text>
          <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>{detailActivite(seance)}</Text>

          {envoye ? (
            <Animated.View entering={FadeIn.duration(DUREE.rapide)} style={[styles.ligne, styles.pied, { borderColor: THEME.bordure }]}>
              <View style={[styles.coche, { backgroundColor: THEME.accent }]}>
                <Icone nom="check" couleur={THEME.surAccent} taille={14} epaisseur={2.6} />
              </View>
              <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]} numberOfLines={1}>
                {`Envoyé : « ${envoye.texte} »`}
              </Text>
            </Animated.View>
          ) : (
            <View style={[styles.pied, { borderColor: THEME.bordure }]}>
              <Text style={[styleTexte(14, true), { color: THEME.texte }]}>Va l’encourager :</Text>
              <View style={styles.phrases}>
                {PHRASES_APRES_SEANCE.map((phrase) => (
                  <Touchable key={phrase} libelle={`Envoyer « ${phrase} » à ${autre.prenom}`} onPress={() => void envoyer(phrase)}>
                    <View style={[styles.phrase, { backgroundColor: THEME.accent }]}>
                      <Text style={[styleTexte(14, true), { color: THEME.surAccent }]}>{phrase}</Text>
                    </View>
                  </Touchable>
                ))}
              </View>
              <Touchable libelle={`Écrire un mot à ${autre.prenom}`} onPress={() => router.push('/ecrire')}>
                <View style={[styles.ligne, styles.ecrire, { borderColor: THEME.bordure }]}>
                  <Icone nom="pencil" couleur={THEME.texte} taille={18} />
                  <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>Écrire un mot</Text>
                  <Icone nom="chevron-right" couleur={THEME.texte} taille={18} />
                </View>
              </Touchable>
            </View>
          )}
        </Verre>
        {!envoye && (
          <View style={styles.fermerPlace}>
            <Touchable libelle={`Masquer la séance de ${autre.prenom}`} onPress={() => void ecarterSeance(seance.id)}>
              <View style={styles.fermer}>
                <Icone nom="x" couleur={THEME.texteDoux} taille={16} />
              </View>
            </Touchable>
          </View>
        )}
      </View>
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
  page: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5 },
  petitAvatar: { width: 28, height: 28, borderRadius: 14 },
  fermer: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  fermerPlace: { position: 'absolute', top: 16, right: 16 },
  carte: { padding: 16, marginBottom: 10 },
  // Un seul objet de style (pas une liste) : le zoom d'Expo Router l'exige pour l'élément qu'il agrandit.
  carteSeance: { padding: 18, marginBottom: 10 },
  pilule: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, borderRadius: 18, paddingHorizontal: 14 },
  rondForme: { width: 30, height: 30, borderRadius: 15 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  phrase: { height: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  ecrire: { marginTop: 12, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5 },
  pied: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  coche: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  barre: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 4 },
  segment: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 48, paddingHorizontal: 10 },
  separation: { width: StyleSheet.hairlineWidth, height: 20 },
  mini: { width: 22, height: 22, borderRadius: 11 },
  rond: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  bulle: { position: 'absolute', left: 10, right: 10, minHeight: 74, borderRadius: 37, backgroundColor: '#000000', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  avatarBulle: { width: 50, height: 50, borderRadius: 25 },
  merci: { height: 40, borderRadius: 20, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
});
