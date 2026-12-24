// Onglet Progrès (PRD, section 11 ; choix de Curtis, 04/12 ; refonte du 22/12, d'après la maquette validée).
//
// En haut, la régularité : l'avatar se remplit de menthe à mesure des open gym tenus (chez un proche, ses courses aussi), et chaque semaine a sa ligne de
// points (8 dernières semaines). Dessous, les charges : ce qui a progressé d'abord, puis le reste, le dernier fait en
// haut ; toucher un mouvement ouvre sa courbe. Au-delà de 10 mouvements, une recherche apparaît (Curtis, 04/12 : « si on
// a 140 exercices »). Uniquement des données notées, et tout est privé : la page ne lit que le profil connecté.
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { STATUES_FIN } from '../../apparence/images';
import { aLEchelle, styleTexte, styleTitre } from '../../apparence/polices';
import { encre, THEME, VERT } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useProgramme } from '../../donnees/programme';
import { useHistoriqueOpenGym } from '../../donnees/progres';
import { estDeBase, jourEnClair } from '../../regles/programme';
import {
  bilanOpenGym,
  chercherMouvements,
  departBattu,
  detailMouvement,
  jourCourt,
  kgEnClair,
  mouvements,
  recordEnClair,
  regularite,
  SEUIL_RECHERCHE,
  semaineEnClair,
  type Mouvement,
  type SemaineRegularite,
} from '../../regles/progres';
import { jourLocal } from '../../regles/validation';
import { useRemontee } from '../../ui/BarreOnglets';
import { Carte } from '../../ui/Carte';
import { useMouvementReduit } from '../../ui/Defilement';
import { Icone } from '../../ui/Icone';
import { useTeinteDuHaut } from '../../ui/teinteDuHaut';
import { Touchable } from '../../ui/Touchable';
import { surAppareil } from '../../ui/appareil';

const STATUE = 402;

export default function OngletProgres() {
  const marges = useSafeAreaInsets();
  useTeinteDuHaut();
  const { pret, moi, compte, validations } = useEtat();
  const historique = useHistoriqueOpenGym();
  const { programme } = useProgramme();
  const [actualisation, setActualisation] = useState(false);
  const [saisie, setSaisie] = useState('');
  const defilement = useRef<ScrollViewInstance>(null);
  useRemontee('progres', () => defilement.current?.scrollTo({ y: 0, animated: true }));
  const aujourdhui = jourLocal(new Date());

  if (!moi || !compte) return pret ? <Redirect href="/" /> : null;

  const semaines = regularite(historique.historique.programmes, historique.historique.openGyms, validations, aujourdhui);
  const bilan = bilanOpenGym(semaines);
  const proche = estDeBase(programme?.id ?? ''); // ses courses comptent aussi : on dit « séance »
  const nom = !proche ? 'open gym' : bilan && bilan.faits > 1 ? 'séances' : 'séance';
  const liste = mouvements(validations);
  const avecRecherche = liste.length > SEUIL_RECHERCHE;
  const trouves = avecRecherche ? chercherMouvements(liste, saisie) : liste;
  const enProgres = trouves.filter((m) => departBattu(m));
  const autres = trouves.filter((m) => !departBattu(m));

  const rafraichir = async () => {
    setActualisation(true);
    await historique.actualiser();
    setActualisation(false);
  };

  return (
    <ScrollView
      ref={defilement}
      contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 110, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} />}
    >
      <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte, paddingHorizontal: 4 }]}>Progrès</Text>

      <View style={styles.regularite}>
        <StatueRemplie sexe={moi.sexe} part={bilan ? bilan.faits / bilan.prevus : 0} />
        <View style={styles.dit}>
          {bilan ? (
            <View accessible accessibilityLabel={`${bilan.faits} ${nom} sur ${bilan.prevus}`}>
              <Text style={[styleTitre(128), styles.geant]} numberOfLines={1} adjustsFontSizeToFit>
                {bilan.faits}
                <Text style={{ fontSize: aLEchelle(54), color: encre(0.32) }}> /{bilan.prevus}</Text>
              </Text>
              <Text style={[styleTexte(16, true), styles.legende]}>
                {nom} {bilan.depuis ? `tenu${proche ? 'e' : ''}${bilan.faits > 1 ? 's' : ''} depuis le ${jourEnClair(bilan.depuis, null).split(' ').slice(1).join(' ')}` : 'cette semaine'}
              </Text>
            </View>
          ) : (
            <Text style={[styleTexte(16, true), styles.legende]}>
              {historique.statut === 'chargement'
                ? 'Ouverture…'
                : historique.statut === 'indisponible'
                  ? 'Pas de réseau : ta régularité s’affichera à la prochaine connexion.'
                  : proche
                    ? 'Ta première séance prévue apparaîtra ici.'
                    : 'Ton premier open gym prévu apparaîtra ici.'}
            </Text>
          )}
          <View style={styles.semaines}>
            {semaines.map((s) => <LigneSemaine key={s.lundi} semaine={s} />)}
          </View>
        </View>
      </View>

      {historique.statut === 'hors-ligne' && (
        <View style={styles.note}>
          <Icone nom="cloud-off" couleur={THEME.texteDoux} taille={18} />
          <Text style={[styleTexte(14), { color: THEME.texteDoux, flex: 1 }]}>{surAppareil('Pas de réseau : voici ce que l’iPhone avait gardé.')}</Text>
        </View>
      )}

      {avecRecherche && (
        <View style={styles.recherche}>
          <Icone nom="search" couleur={THEME.texteDoux} taille={20} />
          <TextInput
            value={saisie}
            onChangeText={setSaisie}
            placeholder="Chercher un mouvement"
            placeholderTextColor={THEME.texteDoux}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={[styleTexte(16), styles.champ]}
            accessibilityLabel="Chercher un mouvement"
          />
        </View>
      )}

      {liste.length === 0 && (
        <Carte style={styles.vide}>
          <Text style={[styleTitre(19), { color: THEME.texte }]}>Tes charges</Text>
          <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>Note-les pendant ta séance : elles s’affichent ici.</Text>
        </Carte>
      )}
      {liste.length > 0 && trouves.length === 0 && <Text style={[styleTexte(16), { color: THEME.texte, margin: 20 }]}>Aucun mouvement ne correspond.</Text>}
      <Groupe titre="Tu portes plus lourd" mouvements={enProgres} />
      <Groupe titre={enProgres.length ? 'Tes autres charges' : 'Tes charges'} mouvements={autres} />

      <View style={styles.note}>
        <Icone nom="lock" couleur={THEME.texteDoux} taille={18} />
        <Text style={[styleTexte(14), { color: THEME.texteDoux, flex: 1 }]}>Personne d’autre ne voit cette page.</Text>
      </View>
    </ScrollView>
  );
}

// L'avatar, blanc, qui se remplit de menthe depuis les pieds : la même statue peinte, dévoilée par le bas.
function StatueRemplie({ sexe, part }: { sexe: 'homme' | 'femme'; part: number }) {
  const { source, menthe, ratio } = STATUES_FIN[sexe];
  const reduit = useMouvementReduit();
  const [niveau, setNiveau] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setNiveau(part));
    return () => cancelAnimationFrame(id);
  }, [part]);
  const taille = { width: STATUE * ratio, height: STATUE };
  return (
    <View pointerEvents="none" style={styles.statue}>
      <Svg width={170} height={30} style={styles.socle}>
        <Defs>
          <RadialGradient id="ombre" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
            <Stop offset="0" stopColor="#0C0D10" stopOpacity="0.26" />
            <Stop offset="1" stopColor="#0C0D10" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={85} cy={15} rx={85} ry={15} fill="url(#ombre)" />
      </Svg>
      <Image source={source} style={taille} />
      <Animated.View style={[styles.menthe, { width: taille.width, height: STATUE * Math.min(1, niveau), transitionProperty: 'height', transitionDuration: reduit ? 0 : 1100, transitionTimingFunction: cubicBezier(0.22, 0.8, 0.24, 1) }]}>
        <Image source={menthe} style={[taille, { position: 'absolute', bottom: 0 }]} />
      </Animated.View>
    </View>
  );
}

// Une semaine : un point par open gym prévu, plein une fois fait.
function LigneSemaine({ semaine }: { semaine: SemaineRegularite }) {
  const { fontScale } = useWindowDimensions(); // toujours 1 sur le web, où aLEchelle s'en charge ; l'inverse dans l'app
  const points = Math.max(semaine.faits, semaine.prevus ?? 0);
  const nom = semaine.enCours ? 'Cette sem.' : jourCourt(semaine.lundi);
  return (
    <View style={styles.semaine} accessible accessibilityLabel={`${semaine.enCours ? 'Cette semaine' : `Semaine du ${nom}`} : ${semaineEnClair(semaine)}`}>
      <Text style={[styleTexte(14), { color: THEME.texteDoux, width: aLEchelle(76) * fontScale }]} numberOfLines={1}>{nom}</Text>
      {points === 0 && <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>–</Text>}
      {Array.from({ length: points }, (_, i) => (
        <View key={i} style={[styles.point, i < semaine.faits && { backgroundColor: VERT }]} />
      ))}
    </View>
  );
}

function Groupe({ titre, mouvements: liste }: { titre: string; mouvements: readonly Mouvement[] }) {
  if (liste.length === 0) return null;
  return (
    <View style={styles.groupe}>
      <Text accessibilityRole="header" style={[styleTitre(26), { color: THEME.texte, marginBottom: 4, paddingHorizontal: 1 }]}>{titre}</Text>
      {liste.map((m) => {
        const depart = departBattu(m);
        const detail = depart ? `${kgEnClair(depart.kg)} le ${jourCourt(depart.jour)}` : detailMouvement(m);
        return (
          <Touchable key={m.cle} libelle={`${m.nom}, ${recordEnClair(m)}, ${detail}`} onPress={() => router.push({ pathname: '/mouvement/[cle]', params: { cle: m.cle } })}>
            <Carte style={styles.mouvement}>
              <View style={{ flex: 1 }}>
                <Text style={[styleTexte(16, true), { color: THEME.texte }]} numberOfLines={2}>{m.nom}</Text>
                <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 1 }]}>{detail}</Text>
              </View>
              {m.plusLourd ? <Text style={[styleTitre(30), { color: THEME.texte }]}>{recordEnClair(m)}</Text> : <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={20} />}
            </Carte>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  regularite: { minHeight: 402, marginTop: -6 },
  statue: { position: 'absolute', right: 26, top: -20 },
  socle: { position: 'absolute', bottom: -4, left: -30 },
  menthe: { position: 'absolute', left: 0, bottom: 0, overflow: 'hidden' },
  dit: { width: 205, paddingLeft: 4, paddingTop: 44, paddingBottom: 20 },
  geant: { color: THEME.texte, lineHeight: aLEchelle(132), marginLeft: -4 },
  legende: { color: THEME.texte, maxWidth: 176 },
  semaines: { marginTop: 20, gap: 5 },
  semaine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  point: { width: 12, height: 12, borderRadius: 6, backgroundColor: encre(0.1) },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 18, borderRadius: 26, backgroundColor: THEME.carte, marginTop: 10 },
  champ: { flex: 1, height: '100%', color: THEME.texte },
  vide: { padding: 20, marginTop: 10 },
  groupe: { marginTop: 18, gap: 8 },
  mouvement: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 15, minHeight: 72, borderRadius: 26 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, paddingHorizontal: 4 },
});
