// Onglet Progrès (PRD, section 11 ; choix de Curtis, 04/12).
//
// De haut en bas : la régularité (open gym faits sur prévus, 8 dernières semaines, sur une ligne), puis la liste
// courte des mouvements notés, le dernier fait d'abord : une ligne par mouvement (nom, record le plus
// lourd, mini-courbe), qui ouvre sa page (grande courbe et deux records). Au-delà de 10 mouvements,
// une recherche apparaît (Curtis, 04/12 : « si on a 140 exercices »). Uniquement des données notées.
// Tout est privé : la page ne lit que les séances et les programmes du profil connecté.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useHistoriqueOpenGym } from '../../donnees/progres';
import {
  bilanRegularite,
  chercherMouvements,
  detailMouvement,
  jourCourt,
  mouvements,
  recordEnClair,
  regularite,
  SEUIL_RECHERCHE,
  semaineEnClair,
  type Mouvement,
  type SemaineRegularite,
} from '../../regles/progres';
import { jourLocal } from '../../regles/validation';
import { MiniCourbe } from '../../ui/CarteMouvement';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { arrivee } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const BORDURE = 'rgba(12,13,16,0.14)';

const petit = (fort = false) => [styleTexte(13, fort), { color: THEME.texteDoux }];
const corps = (fort = false) => [styleTexte(16, fort), { color: THEME.texte }];

export default function OngletProgres() {
  const marges = useSafeAreaInsets();
  const { pret, profil, compte, validations } = useEtat();
  const historique = useHistoriqueOpenGym();
  const [actualisation, setActualisation] = useState(false);
  const [saisie, setSaisie] = useState('');
  const aujourdhui = jourLocal(new Date());

  if (!profil || !compte) return pret ? <Redirect href="/" /> : null;

  const semaines = regularite(historique.historique.programmes, historique.historique.openGyms, validations, aujourdhui);
  const bilan = bilanRegularite(semaines);
  const liste = mouvements(validations);
  const avecRecherche = liste.length > SEUIL_RECHERCHE;
  const trouves = avecRecherche ? chercherMouvements(liste, saisie) : liste;

  const rafraichir = async () => {
    setActualisation(true);
    await historique.actualiser();
    setActualisation(false);
  };

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 12, paddingBottom: marges.bottom + 100, paddingHorizontal: 20, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} />}
      >
        <Animated.View entering={arrivee(0)}>
          <Text style={[styleTitre(34), { color: THEME.texte }]}>Progrès</Text>
        </Animated.View>

        {historique.statut === 'hors-ligne' && (
          <View style={[styles.ligne, { paddingHorizontal: 4 }]}>
            <Icone nom="cloud-off" couleur={THEME.texteDoux} taille={16} />
            <Text style={[petit(), { flex: 1 }]}>Pas de réseau : voici ce que l’iPhone avait gardé.</Text>
          </View>
        )}

        {/* Régularité : open gym faits sur prévus, semaine par semaine */}
        <Animated.View entering={arrivee(1)}>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <Text style={[petit(true), styles.capitale]}>Régularité</Text>
            <Text style={[corps(true), { marginTop: 4 }]}>Open gym par semaine</Text>
            {semaines.length === 0 ? (
              <Text style={[corps(), { marginTop: 10 }]}>
                {historique.statut === 'chargement'
                  ? 'Ouverture…'
                  : historique.statut === 'indisponible'
                    ? 'Pas de réseau : la régularité s’affichera à la prochaine connexion.'
                    : 'Ta première semaine de programme apparaîtra ici.'}
              </Text>
            ) : (
              <>
                <ChaineRegularite semaines={semaines} />
                <Text style={[petit(), { marginTop: 12 }]}>
                  {bilan ?? 'Le bilan arrivera à la fin de ta première semaine.'}
                </Text>
              </>
            )}
          </Verre>
        </Animated.View>

        {/* Charges : une carte par mouvement, le dernier fait d'abord */}
        <Animated.View entering={arrivee(2)} style={[styles.ligne, { paddingHorizontal: 4, marginTop: 4 }]}>
          <Icone nom="barbell" couleur={THEME.texte} taille={20} />
          <Text style={[corps(true), { flex: 1 }]}>Charges</Text>
        </Animated.View>
        <Animated.View entering={arrivee(3)}>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            {liste.length === 0 ? (
              <Text style={corps()}>Rien de noté pour l’instant. Note tes charges pendant la séance : elles apparaîtront ici.</Text>
            ) : (
              <>
                <Text style={petit()}>
                  {liste.length} mouvement{liste.length > 1 ? 's' : ''} noté{liste.length > 1 ? 's' : ''} · le dernier fait en haut
                </Text>
                {avecRecherche && (
                  <View style={[styles.recherche, { borderColor: BORDURE }]}>
                    <Icone nom="search" couleur={THEME.texteDoux} taille={18} />
                    <TextInput
                      value={saisie}
                      onChangeText={setSaisie}
                      placeholder="Chercher un mouvement"
                      placeholderTextColor={THEME.texteDoux}
                      autoCorrect={false}
                      clearButtonMode="while-editing"
                      returnKeyType="search"
                      style={[styleTexte(16), styles.champ, { color: THEME.texte }]}
                      accessibilityLabel="Chercher un mouvement"
                    />
                  </View>
                )}
                {trouves.length === 0 ? (
                  <Text style={[corps(), { marginTop: 12 }]}>Aucun mouvement ne correspond.</Text>
                ) : (
                  trouves.map((m, rang) => <LigneMouvement key={m.cle} mouvement={m} premier={rang === 0} />)
                )}
              </>
            )}
          </Verre>
        </Animated.View>

        <View style={[styles.ligne, { paddingHorizontal: 4, alignItems: 'flex-start' }]}>
          <Icone nom="lock" couleur={THEME.texteDoux} taille={16} />
          <Text style={[petit(), { flex: 1 }]}>Tes progrès sont privés : personne d’autre ne les voit.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

// Une ligne, de la plus ancienne semaine à celle-ci, comme une série (Curtis, 08/12 : les barres ne se lisaient pas).
function ChaineRegularite({ semaines }: { semaines: readonly SemaineRegularite[] }) {
  const derniere = semaines[semaines.length - 1];
  return (
    <>
      <View style={styles.chaine}>
        {semaines.length > 1 && <View style={[styles.fil, { backgroundColor: BORDURE }]} />}
        {semaines.map((s) => (
          <MaillonSemaine key={s.lundi} semaine={s} />
        ))}
      </View>
      <View style={[styles.ligne, { justifyContent: 'space-between', marginTop: 6 }]}>
        <Text style={petit()}>{jourCourt(semaines[0].lundi)}</Text>
        {semaines.length > 1 && (
          <Text style={petit(derniere.enCours)}>
            {derniere.enCours ? `Cette semaine · ${semaineEnClair(derniere)}` : jourCourt(derniere.lundi)}
          </Text>
        )}
      </View>
    </>
  );
}

// Une semaine sur la ligne : un point par open gym prévu, plein une fois fait ; la semaine tenue se remplit en entier.
function MaillonSemaine({ semaine }: { semaine: SemaineRegularite }) {
  const points = Math.max(semaine.faits, semaine.prevus ?? 0);
  const tenue = semaine.prevus !== null && semaine.prevus > 0 && semaine.faits >= semaine.prevus;
  return (
    <View
      style={[
        styles.maillon,
        tenue ? { backgroundColor: THEME.accent } : { backgroundColor: '#FFFFFF', borderWidth: semaine.enCours ? 1.5 : 1, borderColor: semaine.enCours ? THEME.accent : BORDURE },
      ]}
      accessible
      accessibilityLabel={`${semaine.enCours ? 'Cette semaine' : `Semaine du ${jourCourt(semaine.lundi)}`} : ${semaineEnClair(semaine)}`}
    >
      {points === 0 ? (
        <Text style={[styleTexte(11, true), { color: THEME.texteDoux, lineHeight: 14 }]}>–</Text>
      ) : (
        Array.from({ length: points }, (_, i) => (
          <View key={i} style={[styles.point, { backgroundColor: tenue ? THEME.surAccent : i < semaine.faits ? THEME.accent : '#E3E7ED' }]} />
        ))
      )}
    </View>
  );
}

// Une ligne de la liste courte : nom, détail, record le plus lourd et mini-courbe. Toucher ouvre sa page.
function LigneMouvement({ mouvement: m, premier }: { mouvement: Mouvement; premier: boolean }) {
  const record = recordEnClair(m);
  return (
    <Touchable
      libelle={`${m.nom}, ${record}, ${detailMouvement(m)}`}
      onPress={() => router.push({ pathname: '/mouvement/[cle]', params: { cle: m.cle } })}
    >
      <View style={[styles.rangee, !premier && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }]}>
        <View style={styles.ligne}>
          <Text style={[corps(true), { flex: 1 }]} numberOfLines={2}>
            {m.nom}
          </Text>
          <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={18} />
        </View>
        <View style={[styles.ligne, { marginTop: 4 }]}>
          <Text style={[petit(), { flex: 1 }]} numberOfLines={1}>
            {detailMouvement(m)}
          </Text>
          {!m.poidsDuCorps && (
            <>
              <MiniCourbe mouvement={m} />
              <Text style={[styleTexte(15, true), styles.record, { color: THEME.texte }]}>{record}</Text>
            </>
          )}
        </View>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  carte: { padding: 20 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chaine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 },
  fil: { position: 'absolute', left: 10, right: 10, height: 2, borderRadius: 1 },
  maillon: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 22, minWidth: 22, paddingHorizontal: 6, borderRadius: 11, justifyContent: 'center' },
  point: { width: 8, height: 8, borderRadius: 4 },
  rangee: { paddingVertical: 12 },
  record: { minWidth: 52, textAlign: 'right' },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 44, marginTop: 12, borderWidth: 1.5, borderRadius: 22 },
  champ: { flex: 1, height: '100%' },
});
