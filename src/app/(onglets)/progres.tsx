// Onglet Progrès (PRD, section 11 ; choix de Curtis, 04/12).
//
// De haut en bas : la régularité (open gym faits sur prévus, 8 dernières semaines), puis une carte
// par mouvement noté, le dernier fait d'abord : la courbe du tour le plus lourd de chaque séance et
// deux records (« le plus lourd » et « série complète »). Uniquement des données réellement notées.
// Tout est privé : la page ne lit que les séances et les programmes du profil connecté.
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useHistoriqueOpenGym } from '../../donnees/progres';
import {
  bilanRegularite,
  detailMouvement,
  jourCourt,
  kgEnClair,
  mouvements,
  regularite,
  semaineEnClair,
  serieCompleteEnClair,
  type Mouvement,
  type SemaineRegularite,
} from '../../regles/progres';
import { jourLocal } from '../../regles/validation';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { arrivee } from '../../ui/mouvement';
import { Verre } from '../../ui/Verre';

const BORDURE = 'rgba(12,13,16,0.14)';
const HAUTEUR_BARRE = 96;
const HAUTEUR_COURBE = 92;

const petit = (fort = false) => [styleTexte(13, fort), { color: THEME.texteDoux }];
const corps = (fort = false) => [styleTexte(16, fort), { color: THEME.texte }];

export default function OngletProgres() {
  const marges = useSafeAreaInsets();
  const { pret, profil, compte, validations } = useEtat();
  const historique = useHistoriqueOpenGym();
  const [actualisation, setActualisation] = useState(false);
  const aujourdhui = jourLocal(new Date());

  if (!profil || !compte) return pret ? <Redirect href="/" /> : null;

  const semaines = regularite(historique.historique.programmes, historique.historique.openGyms, validations, aujourdhui);
  const bilan = bilanRegularite(semaines);
  const liste = mouvements(validations);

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
                <View style={styles.barres}>
                  {semaines.map((s) => (
                    <BarreSemaine key={s.lundi} semaine={s} />
                  ))}
                </View>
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
        {liste.length === 0 ? (
          <Animated.View entering={arrivee(3)}>
            <Verre theme={THEME} rayon={24} relief style={styles.carte}>
              <Text style={corps()}>Rien de noté pour l’instant. Note tes charges pendant la séance : elles apparaîtront ici.</Text>
            </Verre>
          </Animated.View>
        ) : (
          liste.map((m, rang) => (
            <Animated.View key={m.cle} entering={arrivee(Math.min(3 + rang, 6))}>
              <CarteMouvement mouvement={m} />
            </Animated.View>
          ))
        )}

        <View style={[styles.ligne, { paddingHorizontal: 4, alignItems: 'flex-start' }]}>
          <Icone nom="lock" couleur={THEME.texteDoux} taille={16} />
          <Text style={[petit(), { flex: 1 }]}>Tes progrès sont privés : personne d’autre ne les voit.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function BarreSemaine({ semaine }: { semaine: SemaineRegularite }) {
  const prevus = semaine.prevus ?? semaine.faits;
  const part = prevus > 0 ? Math.min(semaine.faits / prevus, 1) : 0;
  const tenue = semaine.prevus !== null && semaine.prevus > 0 && semaine.faits >= semaine.prevus;
  const texte = semaineEnClair(semaine);
  return (
    <View
      style={styles.semaine}
      accessible
      accessibilityLabel={`Semaine du ${jourCourt(semaine.lundi)}${semaine.enCours ? ', en cours' : ''} : ${texte}`}
    >
      <Text style={[styleTexte(12, true), { color: THEME.texte }]} numberOfLines={1}>
        {semaine.prevus === 0 ? '–' : semaine.prevus === null ? texte : `${semaine.faits}/${semaine.prevus}`}
      </Text>
      <View style={[styles.tube, { borderColor: semaine.enCours ? THEME.accent : BORDURE, borderWidth: semaine.enCours ? 1.5 : 1 }]}>
        {part > 0 && (
          <View style={[styles.remplissage, { height: `${part * 100}%`, backgroundColor: tenue ? THEME.accent : 'rgba(12,13,16,0.38)' }]} />
        )}
      </View>
      <Text style={[styleTexte(11, semaine.enCours), { color: semaine.enCours ? THEME.texte : THEME.texteDoux }]} numberOfLines={1}>
        {semaine.enCours ? 'En cours' : jourCourt(semaine.lundi)}
      </Text>
    </View>
  );
}

function CarteMouvement({ mouvement: m }: { mouvement: Mouvement }) {
  return (
    <Verre theme={THEME} rayon={24} relief style={styles.carte}>
      <Text style={corps(true)}>{m.nom}</Text>
      <Text style={[petit(), { marginTop: 2 }]}>{detailMouvement(m)}</Text>
      {!m.poidsDuCorps && (
        <>
          <Courbe mouvement={m} />
          <View style={[styles.records, { borderColor: BORDURE }]}>
            <View style={{ flex: 1 }}>
              <Text style={petit()}>Le plus lourd</Text>
              <Text style={[corps(true), { marginTop: 2 }]}>{m.plusLourd ? `${kgEnClair(m.plusLourd.kg)} · ${jourCourt(m.plusLourd.jour)}` : '–'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={petit()}>Série complète</Text>
              <Text style={[m.serieComplete ? corps(true) : petit(), { marginTop: 2 }]}>{serieCompleteEnClair(m)}</Text>
            </View>
          </View>
        </>
      )}
    </Verre>
  );
}

// La courbe du tour le plus lourd de chaque séance. Point plein : toutes les reps ; point creux : pas toutes.
function Courbe({ mouvement: m }: { mouvement: Mouvement }) {
  const [largeur, setLargeur] = useState(0);
  const points = m.points.filter((p): p is typeof p & { plusLourd: number } => p.plusLourd !== null);
  if (points.length === 0) return null;
  const valeurs = points.map((p) => p.plusLourd);
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const marge = 8;
  const x = (i: number) => (points.length === 1 ? largeur / 2 : marge + (i * (largeur - 2 * marge)) / (points.length - 1));
  const y = (kg: number) => (max === min ? HAUTEUR_COURBE / 2 : marge + ((max - kg) * (HAUTEUR_COURBE - 2 * marge)) / (max - min));
  const mesurer = (e: LayoutChangeEvent) => setLargeur(e.nativeEvent.layout.width);
  return (
    <View style={{ marginTop: 14 }}>
      <View style={styles.axe}>
        <Text style={petit()}>{kgEnClair(max)}</Text>
        {max !== min && <Text style={petit()}>{kgEnClair(min)}</Text>}
      </View>
      <View onLayout={mesurer} style={{ height: HAUTEUR_COURBE }}>
        {largeur > 0 && (
          <Svg width={largeur} height={HAUTEUR_COURBE}>
            {points.length > 1 && (
              <Polyline
                points={points.map((p, i) => `${x(i)},${y(p.plusLourd)}`).join(' ')}
                fill="none"
                stroke={THEME.accent}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {points.map((p, i) => (
              <Circle
                key={`${p.jour}-${i}`}
                cx={x(i)}
                cy={y(p.plusLourd)}
                r={4.5}
                fill={p.toutFait ? THEME.accent : '#FFFFFF'}
                stroke={THEME.accent}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
      </View>
      <View style={styles.axe}>
        <Text style={petit()}>{jourCourt(points[0].jour)}</Text>
        {points.length > 1 && <Text style={petit()}>{jourCourt(points[points.length - 1].jour)}</Text>}
      </View>
      <Text style={[petit(), { marginTop: 6 }]}>
        {points.length === 1 ? 'La courbe se dessine dès la 2ᵉ séance. ' : ''}● toutes les reps · ○ pas toutes
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  carte: { padding: 20 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barres: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 16, gap: 4 },
  semaine: { flex: 1, alignItems: 'center', gap: 6 },
  tube: { width: 22, height: HAUTEUR_BARRE, borderRadius: 11, overflow: 'hidden', justifyContent: 'flex-end' },
  remplissage: { width: '100%', borderRadius: 11 },
  records: { flexDirection: 'row', gap: 12, marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  axe: { flexDirection: 'row', justifyContent: 'space-between' },
});
