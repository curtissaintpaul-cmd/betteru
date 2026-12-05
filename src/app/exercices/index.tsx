// Liste des exercices (PRD, section 6), ouverte depuis la carte « Exercices » d'Aujourd'hui.
// Une recherche en haut, puis les exercices rangés par famille. Toucher un exercice ouvre sa fiche.
// Seules les fiches permises au profil connecté sont là (la base et l'app les trient).
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { avecAvertissement, chercher, grouperParFamille, type Exercice } from '../../regles/bibliotheque';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { IconeExercice } from '../../ui/Illustration';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const AVERTISSEMENT = '#E8833A';

export default function ListeExercices() {
  const marges = useSafeAreaInsets();
  const { statut, exercices, prudent, recueLe, actualiser } = useBibliotheque();
  const [saisie, setSaisie] = useState('');
  const [actualisation, setActualisation] = useState<'non' | 'en-cours' | 'echec'>('non');

  // Tirer la liste vers le bas : nouvelle demande au casier, tout de suite.
  const tirer = async () => {
    setActualisation('en-cours');
    setActualisation((await actualiser()) ? 'non' : 'echec');
  };

  const sections = useMemo(
    () => grouperParFamille(chercher(exercices, saisie)).map((g) => ({ titre: g.nom, data: g.exercices })),
    [exercices, saisie],
  );

  const vide =
    statut === 'chargement'
      ? 'Ouverture de la bibliothèque…'
      : statut === 'indisponible'
        ? 'La bibliothèque n’est pas encore sur cet iPhone. Elle arrive à la première ouverture avec du réseau.'
        : exercices.length === 0
          ? 'La bibliothèque est vide pour l’instant.'
          : 'Aucun exercice ne correspond.';

  const rendreExercice = ({ item, index, section }: { item: Exercice; index: number; section: { data: readonly Exercice[] } }) => (
    <Touchable libelle={`Ouvrir la fiche ${item.nom}`} onPress={() => router.push(`/exercice/${item.numero}`)}>
      <View
        style={[
          styles.ligne,
          { backgroundColor: THEME.voileCarte },
          index === 0 && styles.premiere,
          index === section.data.length - 1 && styles.derniere,
          index > 0 && styles.separe,
        ]}
      >
        <IconeExercice numero={item.numero} largeur={36} />
        <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{item.nom}</Text>
        {avecAvertissement(item, prudent) && <Icone nom="alert-triangle" couleur={AVERTISSEMENT} taille={18} />}
        <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={18} />
      </View>
    </Touchable>
  );

  return (
    <View style={styles.page}>
      <FondFlou />
      <SectionList
        sections={sections}
        keyExtractor={(e) => String(e.numero)}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={actualisation === 'en-cours'} onRefresh={tirer} tintColor={THEME.texteDoux} />}
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 40, paddingHorizontal: 20 }}
        ListHeaderComponent={
          <View>
            <View style={styles.barreHaut}>
              <Touchable libelle="Revenir" onPress={() => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'))}>
                <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
                  <Icone nom="chevron-left" couleur={THEME.texte} taille={22} />
                </Verre>
              </Touchable>
            </View>
            <Text style={[styleTitre(40), { color: THEME.texte }]}>Exercices</Text>
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4 }]}>
              {exercices.length > 0 ? `${exercices.length} fiches` : ' '}
              {prudent && exercices.length > 0 ? ' · ⚠︎ = si ça tire, on arrête' : ''}
            </Text>
            <Verre theme={THEME} rayon={16} style={styles.recherche}>
              <Icone nom="search" couleur={THEME.texteDoux} taille={18} />
              <TextInput
                value={saisie}
                onChangeText={setSaisie}
                placeholder="Chercher un exercice"
                placeholderTextColor={THEME.texteDoux}
                autoCorrect={false}
                clearButtonMode="while-editing"
                returnKeyType="search"
                style={[styleTexte(16), styles.champ, { color: THEME.texte }]}
                accessibilityLabel="Chercher un exercice"
              />
            </Verre>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>{section.titre}</Text>
        )}
        renderItem={rendreExercice}
        ListEmptyComponent={<Text style={[styleTexte(16), { color: THEME.texteDoux, marginTop: 24 }]}>{vide}</Text>}
        ListFooterComponent={
          recueLe ? (
            <Text style={[styleTexte(12), { color: THEME.texteDoux, marginTop: 24, textAlign: 'center' }]}>
              {actualisation === 'echec' ? 'Pas de réseau : version gardée sur l’iPhone.\n' : ''}
              Reçue le {new Date(recueLe).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · tire vers le bas pour actualiser
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  barreHaut: { flexDirection: 'row', marginBottom: 12 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 24, marginBottom: 8, marginLeft: 4 },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 48, marginTop: 18 },
  champ: { flex: 1, height: 48, paddingVertical: 0, position: 'relative' }, // relative : voir ui/Icone.tsx
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 54, paddingVertical: 8 },
  premiere: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  derniere: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  separe: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(12,13,16,0.10)' },
});
