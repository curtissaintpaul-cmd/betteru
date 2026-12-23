// Fiche exercice (PRD, section 6 ; refonte du 22/12, d'après la maquette validée) : le mouvement en grand, qui se joue tout
// seul, et ses étapes qu'on fait défiler. Plus bas, le reste : à quoi il sert, muscles, matériel, variantes, et d'où vient
// chaque conseil (le bouton « i » y descend). Ouverte par-dessus la séance ou la liste ; on la referme en la glissant.
//
// Profil prudent : une fiche de vigilance modérée affiche « Si ça tire, on arrête. » au-dessus des étapes.
// Les fiches de vigilance forte ou inconnue n'arrivent jamais sur son iPhone.
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { useEtat } from '../../donnees/etat';
import { avecAvertissement, estPrudent, FAMILLES, pourUnProfilPrudent, sourcesFiche } from '../../regles/bibliotheque';
import { Carte } from '../../ui/Carte';
import { useMouvementReduit } from '../../ui/Defilement';
import { Fermer } from '../../ui/Fermer';
import { Icone } from '../../ui/Icone';
import { EtapesExercice, Vignette } from '../../ui/Illustration';
import { FondPose, PoseGrande, posesDe, useBoucle, useLot } from '../../ui/PoseGrande';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';
import { surAppareil } from '../../ui/appareil';

const AVERTISSEMENT = THEME.alerte;
const APERCU = 34; // ce qui dépasse de la suite, en bas : on voit qu'on peut descendre

export default function FicheExercice() {
  const { numero } = useLocalSearchParams<{ numero: string }>();
  const marges = useSafeAreaInsets();
  const { profil, moi } = useEtat();
  const bibliotheque = useBibliotheque();
  const exercice = bibliotheque.trouver(Number(numero));
  const defilement = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState({ l: 0, h: 0 });
  const [contenu, setContenu] = useState(0);
  const [bas, setBas] = useState(300);
  const reduit = useMouvementReduit();
  const lot = useLot(moi?.sexe ?? 'homme');
  const poses = exercice ? posesDe(lot, exercice.numero) : [];
  const opacites = useBoucle(poses.length, reduit);

  const fermer = <View style={styles.fermer}><Fermer libelle="Fermer la fiche" onPress={() => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'))} /></View>;

  if (!exercice) {
    const message =
      bibliotheque.statut === 'chargement'
        ? 'Ouverture de la bibliothèque…'
        : bibliotheque.statut === 'indisponible'
          ? surAppareil('La bibliothèque n’est pas encore sur cet iPhone. Elle arrive à la première ouverture avec du réseau.')
          : 'Cette fiche n’est pas proposée sur ton profil.';
    // `key` : le navigateur ne mesure une vue qu'à sa création ; sans elle, l'écran suivant reste vide.
    return (
      <View key="attente" style={styles.page}>
        {fermer}
        <Text style={[styleTexte(17), { color: THEME.texte, marginTop: 88, marginHorizontal: 20 }]}>{message}</Text>
      </View>
    );
  }

  const { fiche } = exercice;
  const [retenir, ...autresConseils] = fiche.points_cles;
  const muscles = fiche.muscles.liste.map((m) => m.replace(/ *\(.*\)/, '')).slice(0, 2).join(', ');
  // Ligne « Pour … » : seulement chez un profil non prudent, pour l'autre profil s'il est prudent.
  const autresPrudents = bibliotheque.prudent
    ? []
    : Object.keys(bibliotheque.prudences).filter((prenom) => prenom !== profil && estPrudent(bibliotheque.prudences, prenom));
  const largeurEtape = Math.min(page.l - 76, 326);
  // Sans image, pas de grand vide au milieu : la fiche commence tout de suite.
  const premierEcran = poses.length ? page.h - APERCU : bas + 76;
  const cadre = { haut: 58, hauteur: Math.max(160, premierEcran - bas - 58), largeur: page.l, ecran: Math.max(contenu, page.h) };

  return (
    <View style={[styles.page, { backgroundColor: poses[0]?.fond[0] ?? THEME.fond }]} onLayout={(e) => setPage({ l: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {page.h > 0 && (
        <ScrollView ref={defilement} showsVerticalScrollIndicator={false} onContentSizeChange={(_, t) => setContenu(t)}>
          <FondPose poses={poses} opacites={opacites} cadre={cadre} />
          <View style={{ height: premierEcran }}>
            <PoseGrande poses={poses} opacites={opacites} cadre={cadre} />
            {muscles !== '' && (
              <Verre rayon={22} panneau style={styles.muscles}>
                <Text style={[styleTexte(16, true), { color: THEME.texte }]} numberOfLines={1}>{muscles[0].toUpperCase() + muscles.slice(1)}</Text>
              </Verre>
            )}
            <View style={[styles.fermer, { top: 70 }]}>
              <Touchable libelle="D’où viennent ces conseils" onPress={() => defilement.current?.scrollToEnd({ animated: !reduit })}>
                <Verre rayon={22} style={styles.rond}>
                  <Icone nom="info-circle" couleur={THEME.texte} taille={21} epaisseur={2} />
                </Verre>
              </Touchable>
            </View>
            <View style={styles.bas} onLayout={(e) => setBas(e.nativeEvent.layout.height)}>
              <Text accessibilityRole="header" style={[styleTitre(30), { color: THEME.texte, paddingLeft: 20, paddingRight: poses.length ? 20 : 72, marginBottom: 14 }]}>{exercice.nom}</Text>
              {avecAvertissement(exercice, bibliotheque.prudent) && (
                <View style={styles.conseil}>
                  <Icone nom="alert-triangle" couleur={AVERTISSEMENT} taille={22} epaisseur={2.2} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styleTexte(16, true), { color: AVERTISSEMENT }]}>Si ça tire, on arrête.</Text>
                    {exercice.vigilance_pourquoi ? <Text style={[styleTexte(14), { color: THEME.texte }]}>{exercice.vigilance_pourquoi}</Text> : null}
                  </View>
                </View>
              )}
              <ScrollView horizontal style={{ overflow: 'visible' }} showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={largeurEtape + 10} contentContainerStyle={styles.etapes}>
                {fiche.etapes.map((etape, i) => (
                  <Verre key={i} rayon={30} panneau style={[styles.etape, { width: largeurEtape }]}>
                    <Text style={[styleTitre(21), { color: THEME.texte }]}>
                      {i + 1}
                      <Text style={{ color: encre(0.5) }}> sur {fiche.etapes.length}</Text>
                    </Text>
                    <Text style={[styleTexte(17, true), { color: THEME.texte, marginTop: 8 }]}>{etape.texte}</Text>
                  </Verre>
                ))}
              </ScrollView>
              {retenir && (
                <View style={[styles.conseil, { marginTop: 14, marginBottom: 0 }]}>
                  <Icone nom="alert-circle" couleur={THEME.texte} taille={22} epaisseur={2} />
                  <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{retenir.texte}</Text>
                </View>
              )}
            </View>
          </View>

          <View style={{ paddingHorizontal: 16, paddingBottom: marges.bottom + 24, gap: 10 }}>
            <Bloc titre="À quoi ça sert">
              <Text style={[styleTexte(16), { color: THEME.texte }]}>{fiche.objectif.texte}</Text>
              {autresConseils.map((c, i) => <Text key={i} style={[styleTexte(16), { color: THEME.texte, marginTop: 8 }]}>{c.texte}</Text>)}
            </Bloc>
            {reduit && poses.length > 1 && <EtapesExercice numero={exercice.numero} largeur={page.l - 32} />}
            {fiche.muscles.liste.length > 0 && <Bloc titre="Muscles"><Pastilles liste={fiche.muscles.liste} /></Bloc>}
            {fiche.materiel.liste.length > 0 && <Bloc titre="Matériel"><Pastilles liste={fiche.materiel.liste} /></Bloc>}
            {fiche.variantes.length > 0 && (
              <Bloc titre="Variantes">
                {fiche.variantes.map((variante, i) => {
                  const cible = variante.numero !== null ? bibliotheque.trouver(variante.numero) : undefined;
                  const ligne = (
                    <View style={[styles.variante, i > 0 && styles.separe]}>
                      {cible && <Vignette numero={cible.numero} nom="" largeur={44} hauteur={55} rayon={12} />}
                      <View style={{ flex: 1 }}>
                        <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{variante.nom}</Text>
                        <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{variante.type}</Text>
                      </View>
                      {cible && <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={18} />}
                    </View>
                  );
                  if (!cible) return <View key={i}>{ligne}</View>;
                  return <Touchable key={i} libelle={`${variante.type}, ${cible.nom}`} onPress={() => router.push(`/exercice/${cible.numero}`)}>{ligne}</Touchable>;
                })}
              </Bloc>
            )}
            <Bloc titre="D’où viennent ces conseils">
              {sourcesFiche(fiche).map(({ source, pour }) => (
                <View key={source} style={{ marginBottom: 8 }}>
                  <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{source}</Text>
                  <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{pour}</Text>
                </View>
              ))}
              <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 4 }]}>
                Fiche n° {exercice.numero}, {FAMILLES.find((f) => f.id === exercice.famille)?.nom}
                {exercice.origines.length > 0 ? `. Séances ${exercice.origines.join(', ')}` : ''}
                {exercice.lien ? `. Vidéo : ${exercice.lien}` : ''}
              </Text>
              {autresPrudents.map((prenom) => (
                <Text key={prenom} style={[styleTexte(15, true), { color: THEME.texte, marginTop: 10 }]}>Pour {prenom} : {pourUnProfilPrudent(exercice)}</Text>
              ))}
            </Bloc>
          </View>
        </ScrollView>
      )}

      {fermer}
    </View>
  );
}

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <Carte style={{ padding: 20 }}>
      <Text accessibilityRole="header" style={[styleTitre(20), { color: THEME.texte, marginBottom: 10 }]}>{titre}</Text>
      {children}
    </Carte>
  );
}

function Pastilles({ liste }: { liste: string[] }) {
  return (
    <View style={styles.pastilles}>
      {liste.map((element) => (
        <View key={element} style={styles.pastille}>
          <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{element}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  fermer: { position: 'absolute', top: 16, right: 16, zIndex: 1 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  muscles: { position: 'absolute', top: 16, left: 16, height: 44, maxWidth: '72%', paddingHorizontal: 17, justifyContent: 'center' },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: 18 },
  etapes: { gap: 10, paddingHorizontal: 20 },
  etape: { padding: 20, minHeight: 128 },
  conseil: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 14 },
  separe: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: encre(0.12) },
  pastilles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pastille: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 6, backgroundColor: THEME.fond },
  variante: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, minHeight: 56 },
});
