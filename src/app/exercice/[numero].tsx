// Fiche exercice (PRD, section 6) : à quoi il sert, comment le faire, muscles, matériel,
// variantes, d'où il vient. Chaque consigne affiche sa source (un guide, une séance, ou
// « ajout du coach »). Ouverte en feuille par-dessus la séance ou la liste des exercices :
// on la referme en la glissant vers le bas.
//
// Profil prudent : une fiche de vigilance modérée commence par « Si ça tire, on arrête. »
// Les fiches de vigilance forte ou inconnue n'arrivent jamais sur son iPhone.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { useEtat } from '../../donnees/etat';
import {
  avecAvertissement,
  estPrudent,
  FAMILLES,
  libelleSource,
  pourUnProfilPrudent,
  type Consigne,
} from '../../regles/bibliotheque';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { EtapesExercice } from '../../ui/Illustration';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const AVERTISSEMENT = '#E8833A';

export default function FicheExercice() {
  const { numero } = useLocalSearchParams<{ numero: string }>();
  const marges = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profil } = useEtat();
  const bibliotheque = useBibliotheque();
  const exercice = bibliotheque.trouver(Number(numero));

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'));
  const barre = (
    <View style={styles.barreHaut}>
      <Touchable libelle="Fermer la fiche" onPress={fermer}>
        <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
          <Icone nom="x" couleur={THEME.texte} taille={20} />
        </Verre>
      </Touchable>
    </View>
  );

  if (!exercice) {
    const message =
      bibliotheque.statut === 'chargement'
        ? 'Ouverture de la bibliothèque…'
        : bibliotheque.statut === 'indisponible'
          ? 'La bibliothèque n’est pas encore sur cet iPhone. Elle arrive à la première ouverture avec du réseau.'
          : 'Cette fiche n’est pas proposée sur ton profil.';
    return (
      <View style={[styles.page, { paddingTop: marges.top + 8, paddingHorizontal: 20 }]}>
        <FondFlou />
        {barre}
        <Verre theme={THEME} rayon={24} relief style={styles.carte}>
          <Text style={[styleTexte(16), { color: THEME.texte }]}>{message}</Text>
        </Verre>
      </View>
    );
  }

  const { fiche } = exercice;
  const famille = FAMILLES.find((f) => f.id === exercice.famille)?.nom ?? '';
  const avertir = avecAvertissement(exercice, bibliotheque.prudent);
  // Ligne « Pour … » : seulement chez un profil non prudent, pour l'autre profil s'il est prudent.
  const autresPrudents = bibliotheque.prudent
    ? []
    : Object.keys(bibliotheque.prudences).filter((prenom) => prenom !== profil && estPrudent(bibliotheque.prudences, prenom));

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 40, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {barre}

        <View>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>
            {famille} · n° {exercice.numero}
          </Text>
          <Text style={[styleTitre(34), { color: THEME.texte, marginTop: 6 }]}>{exercice.nom}</Text>
        </View>

        <View style={{ marginTop: 16 }}>
          <EtapesExercice numero={exercice.numero} largeur={width - 40} />
        </View>

        {avertir && (
          <View>
            <Verre theme={THEME} rayon={22} relief style={[styles.carte, styles.alerte]}>
              <Icone nom="alert-triangle" couleur={AVERTISSEMENT} taille={26} epaisseur={2} />
              <View style={{ flex: 1 }}>
                <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Si ça tire, on arrête.</Text>
                {exercice.vigilance_pourquoi ? (
                  <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>{exercice.vigilance_pourquoi}</Text>
                ) : null}
              </View>
            </Verre>
          </View>
        )}

        <View>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <Titre>À quoi ça sert</Titre>
            <Text style={[styleTexte(17), { color: THEME.texte }]}>{fiche.objectif.texte}</Text>
            <Source source={fiche.objectif.source} />
          </Verre>
        </View>

        <View>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <Titre>Comment faire</Titre>
            {fiche.etapes.map((etape, index) => (
              <View key={index} style={[styles.etape, index > 0 && styles.separe]}>
                <View style={[styles.puce, { backgroundColor: THEME.accent }]}>
                  <Text style={[styleTexte(13, true), { color: THEME.surAccent, lineHeight: 16 }]}>{index + 1}</Text>
                </View>
                <ConsigneTexte consigne={etape} />
              </View>
            ))}
            {fiche.points_cles.length > 0 && (
              <View style={[styles.separe, { marginTop: 14 }]}>
                <Text style={[styleTexte(14, true), { color: THEME.texte, marginBottom: 6 }]}>À retenir</Text>
                {fiche.points_cles.map((point, index) => (
                  <View key={index} style={styles.point}>
                    <Text style={[styleTexte(16), { color: THEME.texteDoux }]}>•</Text>
                    <ConsigneTexte consigne={point} />
                  </View>
                ))}
              </View>
            )}
          </Verre>
        </View>

        <View>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <Titre>Muscles</Titre>
            <Pastilles liste={fiche.muscles.liste} />
            <Source source={fiche.muscles.source} />
            <View style={{ height: 16 }} />
            <Titre>Matériel</Titre>
            <Pastilles liste={fiche.materiel.liste} />
            <Source source={fiche.materiel.source} />
          </Verre>
        </View>

        {fiche.variantes.length > 0 && (
          <View>
            <Verre theme={THEME} rayon={24} relief style={styles.carte}>
              <Titre>Variantes et remplacements</Titre>
              {fiche.variantes.map((variante, index) => {
                const cible = variante.numero !== null ? bibliotheque.trouver(variante.numero) : undefined;
                const contenu = (
                  <View style={[styles.variante, index > 0 && styles.separe]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{variante.nom}</Text>
                      <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>
                        {variante.type} · {libelleSource(variante.source)}
                      </Text>
                    </View>
                    {cible && <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={18} />}
                  </View>
                );
                return cible ? (
                  <Touchable key={index} libelle={`Ouvrir la fiche ${cible.nom}`} onPress={() => router.push(`/exercice/${cible.numero}`)}>
                    {contenu}
                  </Touchable>
                ) : (
                  <View key={index}>{contenu}</View>
                );
              })}
            </Verre>
          </View>
        )}

        <View>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <Titre>D’où il vient</Titre>
            <Text style={[styleTexte(16), { color: THEME.texte }]}>
              {exercice.origines.length > 0
                ? `Séances ${exercice.origines.join(', ')}`
                : exercice.ajout_du_coach
                  ? 'Ajout du coach'
                  : 'Inconnu'}
              {exercice.origines.length > 0 && exercice.ajout_du_coach ? ' · ajout du coach' : ''}
            </Text>
            <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 4 }]}>
              Vidéo de démonstration : {exercice.lien ?? 'lien inconnu pour l’instant'}
            </Text>
            {autresPrudents.map((prenom) => (
              <Text key={prenom} style={[styleTexte(14, true), { color: THEME.texteDoux, marginTop: 10 }]}>
                Pour {prenom} : {pourUnProfilPrudent(exercice)}
              </Text>
            ))}
          </Verre>
        </View>
      </ScrollView>
    </View>
  );
}

function Titre({ children }: { children: string }) {
  return <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginBottom: 10 }]}>{children}</Text>;
}

function Source({ source }: { source: string }) {
  return <Text style={[styleTexte(12), { color: THEME.texteDoux, marginTop: 6 }]}>Source : {libelleSource(source)}</Text>;
}

function ConsigneTexte({ consigne }: { consigne: Consigne }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styleTexte(16), { color: THEME.texte }]}>{consigne.texte}</Text>
      <Text style={[styleTexte(12), { color: THEME.texteDoux, marginTop: 2 }]}>{libelleSource(consigne.source)}</Text>
    </View>
  );
}

function Pastilles({ liste }: { liste: string[] }) {
  if (liste.length === 0) return <Text style={[styleTexte(16), { color: THEME.texte }]}>Inconnu</Text>;
  return (
    <View style={styles.pastilles}>
      {liste.map((element) => (
        <View key={element} style={[styles.pastille, { borderColor: THEME.bordure, backgroundColor: THEME.voileCarte }]}>
          <Text style={[styleTexte(14, true), { color: THEME.texte }]}>{element}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  barreHaut: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  carte: { padding: 20, marginTop: 16 },
  alerte: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  etape: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  separe: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(12,13,16,0.12)' },
  puce: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  point: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  pastilles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pastille: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 },
  variante: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, minHeight: 52 },
});
