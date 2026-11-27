// Onglet Aujourd'hui (PRD, section 10) : salutation, forme du jour, séance, aperçu de la semaine.
// Maquette : la séance et la semaine sont des EXEMPLES, marqués comme tels à l'écran.
import { useState, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { StyleBord } from '../ui/ContourIrise';
import { DefilementContexte } from '../ui/Defilement';
import { Icone } from '../ui/Icone';
import type { NomIcone } from '../ui/icones-tabler';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';
import { AVATARS, type Fond, type Profil } from './images';
import { styleTexte, styleTitre, type PoliceTexte, type PoliceTitre } from './polices';
import { FORMES, type Forme, type Theme } from './themes';

type Props = {
  theme: Theme;
  titre: PoliceTitre;
  texte: PoliceTexte;
  fond: Fond;
  bord: StyleBord;
  profil: Profil;
  onChangerProfil: () => void;
  reglages?: ReactNode;
};

const ORDRE_FORMES: Forme[] = ['en-forme', 'fatigue', 'pas-bien'];

const ADAPTATION: Record<Forme, string> = {
  'en-forme': 'Aucune adaptation aujourd’hui',
  fatigue: 'Une série en moins sur chaque exercice',
  'pas-bien': 'Remplacée par 20 min de mobilité douce',
};

// Statuts d'exemple pour l'aperçu de la semaine.
const SEMAINE = [
  { jour: 'L', statut: 'fait' },
  { jour: 'M', statut: 'repos' },
  { jour: 'M', statut: 'fait' },
  { jour: 'J', statut: 'aujourdhui' },
  { jour: 'V', statut: 'prevu' },
  { jour: 'S', statut: 'prevu' },
  { jour: 'D', statut: 'repos' },
] as const;

const ONGLETS: { nom: string; icone: NomIcone }[] = [
  { nom: 'Aujourd’hui', icone: 'sun' },
  { nom: 'Semaine', icone: 'calendar-week' },
  { nom: 'Coach', icone: 'compass' },
  { nom: 'Progrès', icone: 'chart-line' },
  { nom: 'Duo', icone: 'users' },
];

export function EcranAujourdhui({ theme, titre, texte, fond, bord, profil, onChangerProfil, reglages }: Props) {
  const marges = useSafeAreaInsets();
  const ecran = useWindowDimensions();
  const [defilement] = useState(() => new Animated.Value(0));
  const [forme, setForme] = useState<Forme>('en-forme');
  const [seanceTouchee, setSeanceTouchee] = useState(false);
  const etat = FORMES[forme];
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const changerForme = () => setForme(ORDRE_FORMES[(ORDRE_FORMES.indexOf(forme) + 1) % ORDRE_FORMES.length]);

  const petit = (fort = false) => [styleTexte(texte, 13, fort), { color: theme.texteDoux }];
  const corps = (fort = false) => [styleTexte(texte, 16, fort), { color: theme.texte }];

  return (
    <DefilementContexte.Provider value={defilement}>
    <View style={[styles.page, { backgroundColor: theme.fond }]}>
      {/* La photo du moment (jour ou nuit), floutée comme derrière une vitre dépolie */}
      <Image
        source={fond.source}
        style={{ position: 'absolute', width: ecran.width, height: ecran.height }}
        resizeMode="cover"
        blurRadius={30}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.voile, opacity: 0.3 }]} />

      <Animated.ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 12, paddingBottom: marges.bottom + 110, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: defilement } } }], { useNativeDriver: true })}
      >
        {reglages}

        {/* Salutation, posée directement sur le fond */}
        <View style={styles.entete}>
          <View style={{ flex: 1 }}>
            <Text style={[styleTexte(texte, 13, true), styles.capitale, { color: theme.texteDoux }]}>{date}</Text>
            <Text style={[styleTitre(titre, 34), { color: theme.texte, marginTop: 4 }]}>Bonjour {profil}</Text>
          </View>
          <Touchable libelle="Changer de profil" onPress={onChangerProfil}>
            <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: theme.bordure }]} />
          </Touchable>
        </View>

        {/* Forme du jour */}
        <Touchable libelle="Modifier la forme du jour" onPress={changerForme}>
          <Verre theme={theme} rayon={24} relief bord={bord} style={styles.carte}>
            <View style={styles.ligne}>
              <View style={[styles.pastille, { backgroundColor: etat.couleur }]} />
              <Text style={[petit(true), { flex: 1 }]}>Forme du jour</Text>
              <Text style={petit()}>Modifier</Text>
              <Icone nom="chevron-right" couleur={theme.texteDoux} taille={16} />
            </View>
            <Text style={[styleTitre(titre, 26), { color: theme.texte, marginTop: 10 }]}>{etat.titre}</Text>
            <Text style={[petit(), { marginTop: 2 }]}>{etat.seance}</Text>
          </Verre>
        </Touchable>

        {/* Séance du jour */}
        <Verre theme={theme} rayon={28} intensite={70} relief bord={bord} style={[styles.carte, styles.carteSeance]}>
          <View style={styles.ligne}>
            <Text style={[petit(true), styles.capitale, { flex: 1 }]}>Séance du jour</Text>
            <View style={[styles.badge, { borderColor: theme.texteDoux }]}>
              <Text style={[styleTexte(texte, 11, true), { color: theme.texteDoux }]}>EXEMPLE</Text>
            </View>
          </View>
          <Text style={[styleTitre(titre, 32), { color: theme.texte, marginTop: 10 }]}>Bas du corps</Text>
          <Text style={[petit(), { marginTop: 2 }]}>Fessiers · quadriceps · ischios</Text>

          <View style={[styles.ligne, { marginTop: 18, gap: 18 }]}>
            {(
              [
                ['clock', '45 min'],
                ['flame', 'Moyenne'],
                ['barbell', '5 exercices'],
              ] as const
            ).map(([icone, libelle]) => (
              <View key={libelle} style={[styles.ligne, { gap: 6 }]}>
                <Icone nom={icone} couleur={theme.texte} taille={18} />
                <Text style={corps(true)}>{libelle}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.ligne, styles.adaptation, { borderColor: theme.bordure }]}>
            <View style={[styles.pastille, { backgroundColor: etat.couleur }]} />
            <Text style={[petit(), { flex: 1 }]}>{ADAPTATION[forme]}</Text>
          </View>

          <Touchable libelle="Ouvrir ma séance" onPress={() => setSeanceTouchee(true)} style={[styles.bouton, { backgroundColor: theme.accent }]}>
            <Text style={[styleTexte(texte, 17, true), { color: theme.surAccent }]}>Ouvrir ma séance</Text>
          </Touchable>
          {seanceTouchee && (
            <Text style={[petit(), { textAlign: 'center', marginTop: 10 }]}>
              L’ouverture animée de la séance viendra avec le prototype de mouvement.
            </Text>
          )}
        </Verre>

        {/* Aperçu de la semaine */}
        <Verre theme={theme} rayon={24} relief bord={bord} style={styles.carte}>
          <View style={styles.ligne}>
            <Text style={[petit(true), styles.capitale, { flex: 1 }]}>Cette semaine</Text>
            <Text style={corps(true)}>Open gym : 1 sur 2</Text>
          </View>
          <View style={styles.semaine}>
            {SEMAINE.map(({ jour, statut }, index) => {
              const fait = statut === 'fait';
              const aujourdhui = statut === 'aujourdhui';
              return (
                <View key={index} style={styles.jour}>
                  <Text style={petit(aujourdhui)}>{jour}</Text>
                  <View
                    style={[
                      styles.rond,
                      fait && { backgroundColor: theme.accent },
                      aujourdhui && { borderWidth: 2, borderColor: theme.accent },
                      statut === 'prevu' && { borderWidth: 1, borderColor: theme.texteDoux },
                      statut === 'repos' && { backgroundColor: theme.bordure },
                    ]}
                  >
                    {fait && <Icone nom="check" couleur={theme.surAccent} taille={16} epaisseur={2.4} />}
                  </View>
                </View>
              );
            })}
          </View>
          <Text style={[petit(), { marginTop: 12 }]}>Exemple de semaine : 2 séances faites, 1 jour de repos.</Text>
        </Verre>
      </Animated.ScrollView>

      {/* Barre d'onglets flottante, en verre liquide */}
      <View style={[styles.barreConteneur, { bottom: marges.bottom + 8 }]} pointerEvents="box-none">
        <Verre theme={theme} rayon={32} liquide intensite={80} style={styles.barre}>
          {ONGLETS.map(({ nom, icone }, index) => {
            const actif = index === 0;
            const coach = nom === 'Coach';
            return (
              <View key={nom} style={styles.onglet}>
                {coach ? (
                  <View style={[styles.coach, { backgroundColor: theme.accent }]}>
                    <Icone nom={icone} couleur={theme.surAccent} taille={24} />
                  </View>
                ) : (
                  <Icone nom={icone} couleur={actif ? theme.texte : theme.texteDoux} taille={22} />
                )}
                <Text style={[styleTexte(texte, 10, actif), { color: actif ? theme.texte : theme.texteDoux, lineHeight: 13 }]}>
                  {nom}
                </Text>
              </View>
            );
          })}
        </Verre>
      </View>
    </View>
    </DefilementContexte.Provider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5 },
  carte: { padding: 20, marginBottom: 16 },
  carteSeance: { padding: 22 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pastille: { width: 12, height: 12, borderRadius: 6 },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  adaptation: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  bouton: { height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  semaine: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  jour: { alignItems: 'center', gap: 8 },
  rond: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  barreConteneur: { position: 'absolute', left: 16, right: 16 },
  barre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', height: 72, paddingHorizontal: 6 },
  onglet: { alignItems: 'center', gap: 3, minWidth: 56 },
  coach: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
