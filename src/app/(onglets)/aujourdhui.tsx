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
import Animated, { FadeInDown, FadeOutUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORME_DE_COULEUR, FORMES, GRIS_FORME, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { useEtat } from '../../donnees/etat';
import { useForme, useSeanceDuJour } from '../../donnees/forme';
import { useProgramme } from '../../donnees/programme';
import { SEANCE_EXEMPLE, type Seance } from '../../donnees/seances';
import { couleurForme, phraseVersion, versionDeCouleur } from '../../regles/forme';
import { jourEnClair, nombreExercices, prochainOpenGym, seancesDuJour } from '../../regles/programme';
import { jourLocal, seancesFaites, semaineEnCours } from '../../regles/validation';
import { DefilementContexte } from '../../ui/Defilement';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { arrivee, COURBE, COURBE_RN, DUREE, GLISSEMENT, RESSORT } from '../../ui/mouvement';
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
  const ceJour = duJour.find((s) => s.nature === 'cours')
    ? 'cours coaché'
    : duJour.find((s) => s.nature === 'course')?.titre;
  const prevus = new Set((programme.programme?.seances ?? []).filter((s) => s.nature === 'open-gym').map((s) => s.jour));
  const validationDuJour = seance && validations.findLast((v) => v.seanceId === seance.id && v.date === aujourdhui);

  const actualiser = async () => {
    setActualisation(true);
    await Promise.all([programme.actualiser(), bibliotheque.actualiser()]);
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
      <Touchable libelle="Voir mes 4 semaines" onPress={() => router.push('/programme')}>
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
          <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>Mes 4 semaines</Text>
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
  carte: { padding: 20, marginBottom: 16 },
  // Un seul objet de style (pas une liste) : le zoom d'Expo Router l'exige pour l'élément qu'il agrandit.
  carteSeance: { padding: 22, marginBottom: 16 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  pied: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  coche: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  compteur: { height: 26, overflow: 'hidden', justifyContent: 'center' },
  semaine: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  jour: { alignItems: 'center', gap: 8 },
  prevu: { width: 5, height: 5, borderRadius: 2.5, marginTop: -3 },
  rond: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rondPlein: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
