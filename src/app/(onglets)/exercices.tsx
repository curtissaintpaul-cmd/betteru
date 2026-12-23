// Onglet Exercices (PRD, section 6 ; onglet depuis le 06/12 ; refonte du 22/12, d'après la maquette validée) : le corps
// entier, on touche un muscle, et les exercices qui le travaillent défilent en bas. Le dos et les fessiers ont leur
// bouton : ils ne se voient pas de face. La loupe ouvre toute la bibliothèque, rangée par famille, avec la recherche.
// Seules les fiches permises au profil connecté sont là (la base et l'app les trient).
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, SectionList, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { CORPS, EXERCICE_DE_DOS } from '../../apparence/images';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { useEtat } from '../../donnees/etat';
import { avecAvertissement, chercher, grouperParFamille, type Exercice } from '../../regles/bibliotheque';
import { exercicesDeLaZone, NOM_ZONE, type Zone } from '../../regles/zones';
import { hautDeLaBarre, useRemontee } from '../../ui/BarreOnglets';
import { useMouvementReduit } from '../../ui/Defilement';
import { Fermer } from '../../ui/Fermer';
import { Icone } from '../../ui/Icone';
import { Vignette } from '../../ui/Illustration';
import { FondPose, hautDuFond, PoseGrande, posesDe, useBoucle, useLot } from '../../ui/PoseGrande';
import { useTeinteDuHaut } from '../../ui/teinteDuHaut';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';
import { surAppareil } from '../../ui/appareil';

const AVERTISSEMENT = THEME.alerte;
const PANNEAU = 162;
type ZoneDeFace = keyof typeof CORPS.homme.muscles;
type ZoneDeDos = keyof typeof EXERCICE_DE_DOS;
const DE_DOS = Object.keys(EXERCICE_DE_DOS) as ZoneDeDos[];
const estDeDos = (z: Zone): z is ZoneDeDos => z in EXERCICE_DE_DOS;
// Où toucher chaque muscle, en parts de la statue : gauche, haut, largeur, hauteur. Large : un doigt n'est pas une souris.
const OU_TOUCHER: Record<ZoneDeFace, readonly (readonly [number, number, number, number])[]> = {
  epaules: [[-0.14, 0.13, 0.44, 0.115], [0.74, 0.13, 0.4, 0.115]],
  pectoraux: [[0.3, 0.15, 0.44, 0.105]],
  bras: [[-0.14, 0.245, 0.48, 0.17], [0.76, 0.245, 0.38, 0.17]],
  abdos: [[0.34, 0.255, 0.42, 0.16]],
  cuisses: [[-0.1, 0.415, 1.2, 0.285]],
  mollets: [[-0.1, 0.7, 1.2, 0.3]],
};

const ouvrir = (e: Exercice) => router.push(`/exercice/${e.numero}`);

export default function Exercices() {
  const [parNom, setParNom] = useState(false);
  const [zone, setZone] = useState<Zone>('epaules');
  useRemontee('exercices', () => setParNom(false));
  return parNom ? <ParNom fermer={() => setParNom(false)} /> : <ParMuscle zone={zone} choisir={setZone} chercher={() => setParNom(true)} />;
}

function useVide() {
  const { statut, exercices } = useBibliotheque();
  if (statut === 'chargement') return 'Ouverture de la bibliothèque…';
  if (statut === 'indisponible') return surAppareil('La bibliothèque n’est pas encore sur cet iPhone. Elle arrive à la première ouverture avec du réseau.');
  return exercices.length === 0 ? 'La bibliothèque est vide pour l’instant.' : null;
}

function ParMuscle({ zone, choisir, chercher: ouvrirRecherche }: { zone: Zone; choisir: (z: Zone) => void; chercher: () => void }) {
  const marges = useSafeAreaInsets();
  const { width: l, height: h } = useWindowDimensions();
  const { moi } = useEtat();
  const { exercices, prudent } = useBibliotheque();
  const vide = useVide();
  const reduit = useMouvementReduit();
  const liste = useMemo(() => exercicesDeLaZone(exercices, zone, MUSCLES_EXERCICE), [exercices, zone]);

  const sexe = moi?.sexe ?? 'homme';
  useTeinteDuHaut(hautDuFond(posesDe(useLot(sexe), estDeDos(zone) ? EXERCICE_DE_DOS[zone] : null)));
  const { source, ratio, muscles } = CORPS[useLot(sexe)];
  const basPanneau = hautDeLaBarre(marges) + 10;
  const haut = marges.top + 12;
  const hauteur = Math.min(516, h - haut - basPanneau - PANNEAU + 6);
  const largeur = hauteur * ratio;
  const gauche = Math.max((l - largeur) / 2 + 14, 150);
  const fondu = { transitionProperty: 'opacity' as const, transitionDuration: reduit ? 0 : 400 };

  return (
    <View style={styles.page}>
      <FondPose poses={[]} opacites={[]} cadre={{ haut: 0, hauteur: h, largeur: l, ecran: h }} />
      {DE_DOS.map((z) => (
        <Animated.View key={z} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: zone === z ? 1 : 0 }, fondu]}>
          <DeDos sexe={sexe} zone={z} haut={haut + 58} bas={basPanneau + PANNEAU} largeur={l} ecran={h} />
        </Animated.View>
      ))}

      <Animated.View pointerEvents={estDeDos(zone) ? 'none' : 'auto'} style={[styles.absolu, { left: gauche, top: haut, width: largeur, height: hauteur, opacity: estDeDos(zone) ? 0 : 1 }, fondu]}>
        <View pointerEvents="none">
          <Svg width={210} height={34} style={{ position: 'absolute', left: largeur / 2 - 105, top: hauteur - 24 }}>
            <Defs>
              <RadialGradient id="sol" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
                <Stop offset="0" stopColor="#0C0D10" stopOpacity="0.28" />
                <Stop offset="1" stopColor="#0C0D10" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Ellipse cx={105} cy={17} rx={105} ry={17} fill="url(#sol)" />
          </Svg>
          <Image source={source} style={{ width: largeur, height: hauteur }} accessibilityIgnoresInvertColors />
          {(Object.keys(muscles) as ZoneDeFace[]).map((z) => (
            <Animated.Image key={z} source={muscles[z]} style={[styles.absolu, { width: largeur, height: hauteur, opacity: zone === z ? 1 : 0 }, fondu]} accessibilityIgnoresInvertColors />
          ))}
        </View>
        {(Object.keys(OU_TOUCHER) as ZoneDeFace[]).map((z) =>
          OU_TOUCHER[z].map(([x, y, w, t], i) => (
            <Pressable
              key={z + i}
              onPress={() => choisir(z)}
              accessible={i === 0}
              accessibilityRole="button"
              accessibilityLabel={NOM_ZONE[z]}
              accessibilityState={{ selected: zone === z }}
              style={[styles.absolu, { left: x * largeur, top: y * hauteur, width: w * largeur, height: t * hauteur }]}
            />
          )),
        )}
      </Animated.View>

      <View pointerEvents="none" style={[styles.titre, { top: marges.top + 8 }]}>
        <Text accessibilityRole="header" style={[styleTitre(32), { color: THEME.texte }]}>Exercices</Text>
        <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>Touche un muscle</Text>
      </View>
      <View style={[styles.loupe, { top: marges.top + 4 }]}>
        <Touchable libelle="Chercher un exercice par son nom" onPress={ouvrirRecherche}>
          <Verre rayon={22} style={styles.rond}>
            <Icone nom="search" couleur={THEME.texte} taille={20} epaisseur={2.2} />
          </Verre>
        </Touchable>
      </View>

      <View style={[styles.puces, { top: haut + hauteur * 0.45 }]}>
        {DE_DOS.map((z) => <Puce key={z} nom={NOM_ZONE[z]} choisi={zone === z} onPress={() => choisir(z)} />)}
        {estDeDos(zone) && <Puce nom="De face" onPress={() => choisir('epaules')} />}
      </View>

      <Verre rayon={32} panneau style={[styles.panneau, { bottom: basPanneau }]}>
        <View style={styles.entete}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styleTitre(20), { color: THEME.texte, flex: 1 }]}>{NOM_ZONE[zone]}</Text>
          {!vide && <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{liste.length} exercice{liste.length > 1 ? 's' : ''}</Text>}
        </View>
        {vide ? (
          <Text style={[styleTexte(15), styles.vide]}>{vide}</Text>
        ) : (
          <FlatList
            key={zone}
            horizontal
            data={liste}
            keyExtractor={(e) => String(e.numero)}
            showsHorizontalScrollIndicator={false}
            initialNumToRender={6}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}
            renderItem={({ item }) => (
              <Touchable libelle={`${item.nom}${avecAvertissement(item, prudent) ? ', si ça tire, on arrête' : ''}`} onPress={() => ouvrir(item)}>
                <Vignette numero={item.numero} nom={item.nom} />
                {avecAvertissement(item, prudent) && <View style={styles.alerte}><Icone nom="alert-triangle" couleur={AVERTISSEMENT} taille={14} epaisseur={2.2} /></View>}
              </Touchable>
            )}
          />
        )}
      </Verre>
    </View>
  );
}

function Puce({ nom, choisi = false, onPress }: { nom: string; choisi?: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={nom} choisi={choisi} onPress={onPress} style={{ alignSelf: 'flex-start' }}>
      <Verre rayon={22} style={styles.puce}>
        {choisi && <View style={styles.puceChoisie} />}
        <Text style={[styleTexte(16, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{nom}</Text>
      </Verre>
    </Touchable>
  );
}

function DeDos({ sexe, zone, haut, bas, largeur, ecran }: { sexe: 'homme' | 'femme'; zone: ZoneDeDos; haut: number; bas: number; largeur: number; ecran: number }) {
  const poses = posesDe(useLot(sexe), EXERCICE_DE_DOS[zone]).slice(0, 1);
  const opacites = useBoucle(1, true);
  const cadre = { haut, hauteur: ecran - haut - bas, largeur, ecran };
  return (
    <>
      <FondPose poses={poses} opacites={opacites} cadre={cadre} />
      <View style={[StyleSheet.absoluteFill, { transform: [{ translateX: 26 }] }]}>{/* de la place pour les boutons, à gauche */}
        <PoseGrande poses={poses} opacites={opacites} cadre={cadre} />
      </View>
    </>
  );
}

function ParNom({ fermer }: { fermer: () => void }) {
  const marges = useSafeAreaInsets();
  const { exercices, prudent, recueLe, actualiser } = useBibliotheque();
  const vide = useVide() ?? 'Aucun exercice ne correspond.';
  const [saisie, setSaisie] = useState('');
  const [actualisation, setActualisation] = useState<'non' | 'en-cours' | 'echec'>('non');

  // Tirer la liste vers le bas : nouvelle demande au casier, tout de suite.
  const tirer = async () => {
    setActualisation('en-cours');
    setActualisation((await actualiser()) ? 'non' : 'echec');
  };
  const sections = useMemo(() => grouperParFamille(chercher(exercices, saisie)).map((g) => ({ titre: g.nom, data: g.exercices })), [exercices, saisie]);

  return (
    <View style={styles.page}>
      <View style={[styles.barre, { paddingTop: marges.top + 4 }]}>
        <View style={styles.recherche}>
          <Icone nom="search" couleur={THEME.texteDoux} taille={20} />
          <TextInput
            autoFocus
            value={saisie}
            onChangeText={setSaisie}
            placeholder="Nom de l’exercice"
            placeholderTextColor={THEME.texteDoux}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={[styleTexte(16), styles.champ]}
            accessibilityLabel="Nom de l’exercice"
          />
        </View>
        <Fermer libelle="Revenir au corps" onPress={fermer} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(e) => String(e.numero)}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={actualisation === 'en-cours'} onRefresh={tirer} tintColor={THEME.texteDoux} />}
        contentContainerStyle={{ paddingBottom: marges.bottom + 110, paddingHorizontal: 16 }}
        ListHeaderComponent={
          prudent && exercices.length > 0 ? (
            <View style={[styles.legende, styles.cle]}>
              <Icone nom="alert-triangle" couleur={AVERTISSEMENT} taille={16} epaisseur={2.2} />
              <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>Si ça tire, on arrête</Text>
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={[styleTitre(22), styles.famille]}>{section.titre}</Text>}
        renderItem={({ item, index, section }) => (
          <Touchable
            libelle={`${item.nom}${avecAvertissement(item, prudent) ? ', si ça tire, on arrête' : ''}`}
            onPress={() => ouvrir(item)}
            style={[styles.ligne, index === 0 && styles.premiere, index === section.data.length - 1 && styles.derniere]}
          >
            <Vignette numero={item.numero} nom="" largeur={44} hauteur={55} rayon={12} />
            <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{item.nom}</Text>
            {avecAvertissement(item, prudent) && <Icone nom="alert-triangle" couleur={AVERTISSEMENT} taille={18} />}
          </Touchable>
        )}
        ListEmptyComponent={<Text style={[styleTexte(16), styles.legende, { marginTop: 24 }]}>{vide}</Text>}
        ListFooterComponent={
          recueLe ? (
            <Text style={[styleTexte(13), styles.recue]}>
              {actualisation === 'echec' ? surAppareil('Pas de réseau : version gardée sur l’iPhone.\n') : ''}
              {exercices.length} fiches, reçues le {new Date(recueLe).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  absolu: { position: 'absolute' },
  titre: { position: 'absolute', left: 20 },
  loupe: { position: 'absolute', right: 16 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  puces: { position: 'absolute', left: 16, gap: 10 },
  puce: { height: 44, paddingHorizontal: 17, justifyContent: 'center' },
  puceChoisie: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 22, backgroundColor: THEME.accent },
  panneau: { position: 'absolute', left: 10, right: 10, height: PANNEAU, paddingTop: 16 },
  entete: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginBottom: 12, minHeight: 26 },
  vide: { color: THEME.texte, paddingHorizontal: 18 },
  alerte: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
  barre: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
  recherche: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: THEME.carte },
  champ: { flex: 1, height: 48, paddingVertical: 0, color: THEME.texte, letterSpacing: 0 }, // letterSpacing : iOS réutilise le champ du code personnel, aux chiffres très espacés
  legende: { color: THEME.texteDoux, marginHorizontal: 4, marginTop: 4 },
  cle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  famille: { color: THEME.texte, marginTop: 22, marginBottom: 10, marginLeft: 4 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: THEME.carte },
  premiere: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 12 },
  derniere: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24, paddingBottom: 12 },
  recue: { color: THEME.texteDoux, marginTop: 24, textAlign: 'center' },
});
