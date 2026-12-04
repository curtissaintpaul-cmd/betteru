// Onglet Aujourd'hui (PRD, section 10) : salutation, forme du jour, séance, suivi de la semaine.
//
// Prototype de mouvement :
// - les éléments arrivent l'un après l'autre quand on vient de l'accueil ;
// - la carte de séance s'ouvre en zoom (le zoom natif d'iOS) ;
// - au retour d'une séance validée, la carte « Cette semaine » se met à jour sous tes yeux.
import * as Haptics from 'expo-haptics';
import { Link, Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated as AnimatedRN, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS } from '../../apparence/images';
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
import { detailActivite, PHRASES_APRES_SEANCE, quandEnClair, titreSeanceFaite } from '../../regles/duo';
import { courseDuJour, resumeSortie } from '../../regles/course';
import { carteEnsemble, listeDePrenoms } from '../../regles/ensemble';
import { couleurForme, phraseVersion, versionDeCouleur } from '../../regles/forme';
import { jourEnClair, nombreExercices, prochainOpenGym, raisonCommuneImpossible, seancesDuJour } from '../../regles/programme';
import { jourLocal, seancesFaites, semaineEnCours } from '../../regles/validation';
import { confirmer } from '../../ui/confirmer';
import { DefilementContexte } from '../../ui/Defilement';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { ARRIVEE_TARDIVE, arrivee, COURBE, COURBE_RN, DUREE, GLISSEMENT, RESSORT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

// Le temps que la séance se referme en zoom : la carte se met à jour juste après, quand on la voit.
const APRES_RETOUR = 450;

export default function Aujourdhui() {
  const marges = useSafeAreaInsets();
  const { pret, profil, validations, enAttente } = useEtat();
  const [defilement] = useState(() => new AnimatedRN.Value(0));
  const { forme } = useForme();
  const bibliotheque = useBibliotheque();
  const programme = useProgramme();
  const duo = useDuo();
  const ensemble = useEnsemble();
  const [actualisation, setActualisation] = useState(false);
  const maintenant = new Date();
  const date = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const aujourdhui = jourLocal(maintenant);
  const semaine = semaineEnCours(maintenant, validations);
  const faites = seancesFaites(semaine);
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
  // Une course du jour a sa propre carte (CarteCourse) : ici, seulement le cours coaché.
  const ceJour = duJour.some((s) => s.nature === 'cours') ? 'cours coaché' : undefined;
  const prevus = new Set((programme.programme?.seances ?? []).filter((s) => s.nature === 'open-gym').map((s) => s.jour));
  const validationDuJour = seance && validations.findLast((v) => v.seanceId === seance.id && v.date === aujourdhui);

  const actualiser = async () => {
    setActualisation(true);
    await Promise.all([programme.actualiser(), bibliotheque.actualiser(), duo.actualiser(), ensemble.actualiser()]);
    setActualisation(false);
  };

  const ouvrirForme = () => router.push('/forme');

  // Personne n'est connecté sur cet iPhone : retour à l'accueil pour choisir son profil.
  if (!profil) return pret ? <Redirect href="/" /> : null;

  const petit = (fort = false) => [styleTexte(13, fort), { color: THEME.texteDoux }];
  const corps = (fort = false) => [styleTexte(16, fort), { color: THEME.texte }];

  return (
    <DefilementContexte.Provider value={defilement}>
      <View style={styles.page}>
        <FondFlou />

        <AnimatedRN.ScrollView
          contentContainerStyle={{ paddingTop: marges.top + 12, paddingBottom: marges.bottom + 100, paddingHorizontal: 20 }}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor={THEME.texteDoux} />}
          onScroll={AnimatedRN.event([{ nativeEvent: { contentOffset: { y: defilement } } }], { useNativeDriver: true })}
        >
          {/* Salutation, posée directement sur le fond */}
          <Animated.View entering={arrivee(0)} style={styles.entete}>
            <View style={{ flex: 1 }}>
              <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>{date}</Text>
              <Text style={[styleTitre(34), { color: THEME.texte, marginTop: 4 }]}>Bonjour {profil}</Text>
            </View>
            <Touchable libelle="Ouvrir mon profil" onPress={() => router.push('/profil')}>
              <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: THEME.bordure }]} />
            </Touchable>
          </Animated.View>

          {/* Duo : un encouragement reçu (jusqu'à ce qu'on le ferme), sinon la séance de l'autre aujourd'hui */}
          <CarteDuo />

          {/* Forme du jour */}
          <Animated.View entering={arrivee(1)}>
            <Touchable libelle={forme ? 'Modifier la forme du jour' : 'Renseigner la forme du jour'} onPress={ouvrirForme}>
              <Verre theme={THEME} rayon={24} relief style={styles.carte}>
                <View style={styles.ligne}>
                  <View style={[styles.pastille, { backgroundColor: etat.couleur }]} />
                  <Text style={[petit(true), { flex: 1 }]}>Forme du jour</Text>
                  <Text style={petit()}>{forme ? 'Modifier' : '20 secondes'}</Text>
                  <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={16} />
                </View>
                <Text style={[styleTitre(26), { color: THEME.texte, marginTop: 10 }]}>{etat.titre}</Text>
                <Text style={[petit(), { marginTop: 2 }]}>
                  {forme ? phraseVersion(adaptation?.version ?? versionDeCouleur(couleurForme(forme))) : 'Énergie, fatigue, gêne, temps : la séance s’adapte.'}
                </Text>
              </Verre>
            </Touchable>
          </Animated.View>

          {/* « On y va ensemble » : proposer, répondre, ou qui vient (choix de Curtis, 01/12) */}
          <CarteEnsemble />

          {/* La sortie de course du jour, pour un coureur (choix de Curtis, 01/12) */}
          <CarteCourse />

          {/* Séance du jour : toute la carte s'ouvre en zoom */}
          <Animated.View entering={arrivee(2)}>
            {seance ? (
              <Link href={`/seance/${seance.id}`} asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ouvrir la séance ${seance.titre}`}
                  onPressIn={() => Haptics.selectionAsync()}
                  style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
                >
                  <Link.AppleZoom>
                    {/* Un seul bloc natif (collapsable={false}) : sinon le zoom ne garde que la première
                        couche de la carte, le verre, et le texte disparaît. */}
                    <View collapsable={false}>
                    <Verre theme={THEME} rayon={28} intensite={70} relief style={styles.carteSeance}>
                      <View style={styles.ligne}>
                        <Text style={[petit(true), styles.capitale, { flex: 1 }]}>
                          {seance.exemple || seance.jour === aujourdhui ? 'Séance du jour' : `Prochaine · ${jourEnClair(seance.jour, aujourdhui)}`}
                        </Text>
                        {seance.exemple && (
                          <View style={[styles.badge, { borderColor: THEME.texteDoux }]}>
                            <Text style={[styleTexte(11, true), { color: THEME.texteDoux }]}>EXEMPLE</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styleTitre(32), { color: THEME.texte, marginTop: 10 }]}>{seance.titre}</Text>
                      <Text style={[petit(), { marginTop: 2 }]}>
                        {[seance.duree_min ? `${seance.duree_min} min` : undefined, `${nombreExercices(seance)} exercices`].filter(Boolean).join(' · ')}
                      </Text>
                      {ceJour && !seance.exemple && seance.jour !== aujourdhui && (
                        <Text style={[petit(true), { marginTop: 8 }]}>Aujourd’hui : {ceJour}</Text>
                      )}

                      <Animated.View layout={GLISSEMENT} style={[styles.ligne, styles.pied, { borderColor: THEME.bordure }]}>
                        {validationDuJour ? (
                          <Animated.View key="validee" entering={ZoomIn.delay(APRES_RETOUR).duration(DUREE.normale).easing(COURBE)} style={[styles.ligne, { flex: 1 }]}>
                            <View style={[styles.coche, { backgroundColor: THEME.accent }]}>
                              <Icone nom={validationDuJour.faite ? 'check' : 'x'} couleur={THEME.surAccent} taille={14} epaisseur={2.6} />
                            </View>
                            <Text style={[corps(true), { flex: 1 }]}>
                              {validationDuJour.faite ? 'Faite aujourd’hui' : 'Notée comme non faite'}
                            </Text>
                          </Animated.View>
                        ) : (
                          <View style={[styles.ligne, { flex: 1 }]}>
                            <View style={[styles.pastille, { backgroundColor: etat.couleur }]} />
                            <Text style={[petit(), { flex: 1 }]}>{phraseSeance}</Text>
                          </View>
                        )}
                        <Text style={corps(true)}>Voir</Text>
                        <Icone nom="chevron-right" couleur={THEME.texte} taille={18} />
                      </Animated.View>
                    </Verre>
                    </View>
                  </Link.AppleZoom>
                </Pressable>
              </Link>
            ) : (
              <Verre theme={THEME} rayon={28} intensite={70} relief style={styles.carteSeance}>
                <Text style={[petit(true), styles.capitale]}>Séance du jour</Text>
                <Text style={[styleTitre(26), { color: THEME.texte, marginTop: 10 }]}>
                  {programme.statut === 'chargement' ? 'Ouverture…' : 'Programme terminé'}
                </Text>
                {programme.statut !== 'chargement' && (
                  <Text style={[petit(), { marginTop: 4 }]}>Plus de séance prévue. La suite arrive avec la prochaine préparation.</Text>
                )}
              </Verre>
            )}
          </Animated.View>

          {/* Suivi de la semaine : uniquement ce qui a réellement été validé */}
          <Animated.View entering={arrivee(3)}>
            <CarteSemaine semaine={semaine} faites={faites} enAttente={enAttente} prevus={prevus} />
          </Animated.View>

          {/* Bibliothèque : toutes les fiches exercices permises à ce profil */}
          <Animated.View entering={arrivee(4)}>
            <Touchable libelle="Ouvrir les exercices" onPress={() => router.push('/exercices')}>
              <Verre theme={THEME} rayon={24} relief style={styles.carte}>
                <View style={styles.ligne}>
                  <Icone nom="book-2" couleur={THEME.texte} taille={22} />
                  <View style={{ flex: 1 }}>
                    <Text style={corps(true)}>Exercices</Text>
                    <Text style={petit()}>
                      {bibliotheque.statut === 'prete'
                        ? `${bibliotheque.exercices.length} fiches · comment faire chaque mouvement`
                        : bibliotheque.statut === 'indisponible'
                          ? 'Arrive à la première ouverture avec du réseau'
                          : 'Ouverture…'}
                    </Text>
                  </View>
                  <Icone nom="chevron-right" couleur={THEME.texte} taille={18} />
                </View>
              </Verre>
            </Touchable>
          </Animated.View>
        </AnimatedRN.ScrollView>
      </View>
    </DefilementContexte.Provider>
  );
}

// En haut d'Aujourd'hui, ce qui vient de l'autre : un encouragement pas encore vu, puis le bloc
// « Malaurie a fait son open gym » qui pousse à l'encourager (choix de Curtis, 01/12).
function CarteDuo() {
  return (
    <>
      <CarteMot />
      <CarteSeanceAutre />
    </>
  );
}

function CarteMot() {
  const { autre, aVoir, marquerVu } = useDuo();
  const dernier = aVoir[0];
  if (!autre || !dernier) return null;

  const ouvrir = () => {
    void marquerVu();
    router.navigate('/duo');
  };

  return (
    <Animated.View key={`mot-${dernier.id}`} entering={ARRIVEE_TARDIVE} exiting={FadeOut.duration(DUREE.rapide)}>
      {/* La croix est posée À CÔTÉ de la carte touchable, pas dedans : un bouton ne peut pas en contenir un autre. */}
      <View>
        <Touchable libelle={`Ouvrir le Duo : message de ${autre.prenom}`} onPress={ouvrir}>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <View style={styles.ligne}>
              <Image source={AVATARS[autre.prenom]} style={styles.petitAvatar} />
              <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>{`${autre.prenom} t’encourage`}</Text>
              <View style={styles.fermer} />
            </View>
            <Text style={[styleTitre(24), { color: THEME.texte, marginTop: 10 }]}>{dernier.texte}</Text>
            {aVoir.length > 1 && (
              <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 4 }]}>
                Et {aVoir.length - 1} autre{aVoir.length > 2 ? 's' : ''} dans le Duo
              </Text>
            )}
          </Verre>
        </Touchable>
        <View style={styles.fermerPlace}>
          <Touchable libelle="Fermer le message" onPress={() => void marquerVu()}>
            <View style={styles.fermer}>
              <Icone nom="x" couleur={THEME.texteDoux} taille={16} />
            </View>
          </Touchable>
        </View>
      </View>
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

type PropsSemaine = { semaine: ReturnType<typeof semaineEnCours>; faites: number; enAttente: number; prevus: ReadonlySet<string> };

function CarteSemaine({ semaine, faites, enAttente, prevus }: PropsSemaine) {
  // Animations de base de React Native (pas useAnimatedStyle de Reanimated : il plante dans le
  // moteur de Snack, vu au banc d'essai le 27/11).
  const [echelle] = useState(() => new AnimatedRN.Value(1));
  const precedent = useRef(faites);

  // Une séance de plus : la carte se soulève légèrement, une fois, quand on revient la voir.
  useEffect(() => {
    if (faites > precedent.current) {
      AnimatedRN.sequence([
        AnimatedRN.delay(APRES_RETOUR),
        AnimatedRN.timing(echelle, { toValue: 1.025, duration: DUREE.rapide, easing: COURBE_RN, useNativeDriver: true }),
        AnimatedRN.timing(echelle, { toValue: 1, duration: DUREE.lente, easing: COURBE_RN, useNativeDriver: true }),
      ]).start();
      const vibration = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), APRES_RETOUR);
      precedent.current = faites;
      return () => clearTimeout(vibration);
    }
    precedent.current = faites;
  }, [faites, echelle]);

  return (
    <AnimatedRN.View style={{ transform: [{ scale: echelle }] }}>
      <Touchable libelle="Voir la semaine" onPress={() => router.navigate('/semaine')}>
      <Verre theme={THEME} rayon={24} relief style={styles.carte}>
        <View style={styles.ligne}>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>Cette semaine</Text>
          {/* Le chiffre défile vers le haut quand il change, comme un compteur */}
          <View style={styles.compteur}>
            <Animated.Text
              key={faites}
              entering={FadeInDown.delay(faites > 0 ? APRES_RETOUR : 0).duration(DUREE.normale).easing(COURBE)}
              exiting={FadeOutUp.duration(DUREE.rapide)}
              style={[styleTitre(22), { color: THEME.texte }]}
            >
              {faites}
            </Animated.Text>
          </View>
          <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{faites > 1 ? 'séances faites' : 'séance faite'}</Text>
        </View>

        <View style={styles.semaine}>
          {semaine.map((jour) => (
            <View key={jour.date} style={styles.jour}>
              <Text style={[styleTexte(13, jour.aujourdhui), { color: jour.aujourdhui ? THEME.texte : THEME.texteDoux }]}>
                {jour.lettre}
              </Text>
              <View
                style={[
                  styles.rond,
                  { borderWidth: jour.aujourdhui ? 2 : 1, borderColor: jour.aujourdhui ? THEME.accent : THEME.bordure },
                ]}
              >
                {jour.faite && (
                  <Animated.View
                    entering={ZoomIn.delay(APRES_RETOUR).springify().duration(RESSORT.vif.duration).dampingRatio(RESSORT.vif.dampingRatio)}
                    style={[styles.rondPlein, { backgroundColor: THEME.accent }]}
                  >
                    <Icone nom="check" couleur={THEME.surAccent} taille={16} epaisseur={2.4} />
                  </Animated.View>
                )}
              </View>
              {/* Point discret : un open gym est prévu ce jour-là */}
              <View style={[styles.prevu, { backgroundColor: prevus.has(jour.date) && !jour.faite ? THEME.texteDoux : 'transparent' }]} />
            </View>
          ))}
        </View>
        <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 12 }]}>
          {enAttente > 0
            ? 'Enregistré sur l’iPhone. Envoi au casier dès que le réseau revient.'
            : faites === 0
              ? 'Rien de validé pour l’instant cette semaine.'
              : 'Seulement ce que tu as validé dans l’app.'}
        </Text>
        <View style={[styles.ligne, styles.pied, { borderColor: THEME.bordure }]}>
          <Icone nom="calendar-week" couleur={THEME.texte} taille={18} />
          <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>Voir la semaine</Text>
          <Icone nom="chevron-right" couleur={THEME.texte} taille={18} />
        </View>
      </Verre>
      </Touchable>
    </AnimatedRN.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5 },
  petitAvatar: { width: 28, height: 28, borderRadius: 14 },
  fermer: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  fermerPlace: { position: 'absolute', top: 16, right: 16 },
  carte: { padding: 20, marginBottom: 16 },
  // Un seul objet de style (pas une liste) : le zoom d'Expo Router l'exige pour l'élément qu'il agrandit.
  carteSeance: { padding: 22, marginBottom: 16 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  phrase: { height: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  ecrire: { marginTop: 12, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5 },
  pied: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  coche: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  compteur: { height: 26, overflow: 'hidden', justifyContent: 'center' },
  semaine: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  jour: { alignItems: 'center', gap: 8 },
  prevu: { width: 5, height: 5, borderRadius: 2.5, marginTop: -3 },
  rond: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rondPlein: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});

// La sortie du jour en une carte qui ouvre son détail. Rien les jours sans course.
function CarteCourse() {
  const { programme } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  const course = courseDuJour(programme?.seances ?? [], aujourdhui);
  if (!course) return null;
  return (
    <Animated.View entering={arrivee(2)}>
      <Touchable libelle={`Ouvrir la sortie ${course.titre}`} onPress={() => router.push(`/course/${course.id}`)}>
        <Verre theme={THEME} rayon={24} relief style={styles.carte}>
          <View style={styles.ligne}>
            <Icone nom="run" couleur={THEME.texte} taille={18} />
            <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>Course du jour</Text>
            <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>Détail</Text>
            <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={16} />
          </View>
          <Text style={[styleTitre(24), { color: THEME.texte, marginTop: 10 }]}>{course.titre}</Text>
          {course.sortie ? <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>{resumeSortie(course)}</Text> : null}
        </Verre>
      </Touchable>
    </Animated.View>
  );
}
