// Onglet Aujourd'hui (PRD, section 10) : salutation, forme du jour, séance, suivi de la semaine.
//
// Prototype de mouvement :
// - les éléments arrivent l'un après l'autre quand on vient de l'accueil ;
// - la carte de séance s'ouvre en zoom (le zoom natif d'iOS) ;
// - au retour d'une séance validée, la carte « Cette semaine » se met à jour sous tes yeux.
import * as Haptics from 'expo-haptics';
import { Link, Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated as AnimatedRN, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { FORMES, THEME, type Forme } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { useEtat } from '../../donnees/etat';
import { SEANCES } from '../../donnees/seances';
import { jourLocal, seancesFaites, semaineEnCours } from '../../regles/validation';
import { DefilementContexte } from '../../ui/Defilement';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { arrivee, COURBE, COURBE_RN, DUREE, GLISSEMENT, RESSORT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const ORDRE_FORMES: Forme[] = ['en-forme', 'fatigue', 'pas-bien'];
const SEANCE_DU_JOUR = SEANCES[0];
// Le temps que la séance se referme en zoom : la carte se met à jour juste après, quand on la voit.
const APRES_RETOUR = 450;

export default function Aujourdhui() {
  const marges = useSafeAreaInsets();
  const { pret, profil, validations, enAttente } = useEtat();
  const [defilement] = useState(() => new AnimatedRN.Value(0));
  const [forme, setForme] = useState<Forme>('en-forme');
  const bibliotheque = useBibliotheque();
  const etat = FORMES[forme];
  const maintenant = new Date();
  const date = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const semaine = semaineEnCours(maintenant, validations);
  const faites = seancesFaites(semaine);
  const validationDuJour = validations.findLast(
    (v) => v.seanceId === SEANCE_DU_JOUR.id && v.date === jourLocal(maintenant),
  );

  const changerForme = () => setForme(ORDRE_FORMES[(ORDRE_FORMES.indexOf(forme) + 1) % ORDRE_FORMES.length]);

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
          onScroll={AnimatedRN.event([{ nativeEvent: { contentOffset: { y: defilement } } }], { useNativeDriver: true })}
        >
          {/* Salutation, posée directement sur le fond */}
          <Animated.View entering={arrivee(0)} style={styles.entete}>
            <View style={{ flex: 1 }}>
              <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>{date}</Text>
              <Text style={[styleTitre(34), { color: THEME.texte, marginTop: 4 }]}>Bonjour {profil}</Text>
            </View>
            <Touchable libelle="Changer de profil" onPress={() => router.replace('/')}>
              <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: THEME.bordure }]} />
            </Touchable>
          </Animated.View>

          {/* Forme du jour */}
          <Animated.View entering={arrivee(1)}>
            <Touchable libelle="Modifier la forme du jour" onPress={changerForme}>
              <Verre theme={THEME} rayon={24} relief style={styles.carte}>
                <View style={styles.ligne}>
                  <View style={[styles.pastille, { backgroundColor: etat.couleur }]} />
                  <Text style={[petit(true), { flex: 1 }]}>Forme du jour</Text>
                  <Text style={petit()}>Modifier</Text>
                  <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={16} />
                </View>
                <Text style={[styleTitre(26), { color: THEME.texte, marginTop: 10 }]}>{etat.titre}</Text>
                <Text style={[petit(), { marginTop: 2 }]}>{etat.seance}</Text>
              </Verre>
            </Touchable>
          </Animated.View>

          {/* Séance du jour : toute la carte s'ouvre en zoom */}
          <Animated.View entering={arrivee(2)}>
            <Link href={`/seance/${SEANCE_DU_JOUR.id}`} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ouvrir la séance du jour"
                onPressIn={() => Haptics.selectionAsync()}
                style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
              >
                <Link.AppleZoom>
                  {/* Un seul bloc natif (collapsable={false}) : sinon le zoom ne garde que la première
                      couche de la carte, le verre, et le texte disparaît. */}
                  <View collapsable={false}>
                  <Verre theme={THEME} rayon={28} intensite={70} relief style={styles.carteSeance}>
                    <View style={styles.ligne}>
                      <Text style={[petit(true), styles.capitale, { flex: 1 }]}>Séance du jour</Text>
                      {SEANCE_DU_JOUR.exemple && (
                        <View style={[styles.badge, { borderColor: THEME.texteDoux }]}>
                          <Text style={[styleTexte(11, true), { color: THEME.texteDoux }]}>EXEMPLE</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styleTitre(32), { color: THEME.texte, marginTop: 10 }]}>{SEANCE_DU_JOUR.titre}</Text>
                    <Text style={[petit(), { marginTop: 2 }]}>{SEANCE_DU_JOUR.exercices.length} exercices</Text>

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
                          <Text style={[petit(), { flex: 1 }]}>{etat.seance}</Text>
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
          </Animated.View>

          {/* Suivi de la semaine : uniquement ce qui a réellement été validé */}
          <Animated.View entering={arrivee(3)}>
            <CarteSemaine semaine={semaine} faites={faites} enAttente={enAttente} />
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

type PropsSemaine = { semaine: ReturnType<typeof semaineEnCours>; faites: number; enAttente: number };

function CarteSemaine({ semaine, faites, enAttente }: PropsSemaine) {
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
      </Verre>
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
  rond: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rondPlein: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
