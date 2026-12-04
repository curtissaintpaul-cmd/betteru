// Le détail d'une sortie de course (PRD, marche 4 ; choix de Curtis, 01/12), ouvert depuis la ligne
// course de l'onglet Semaine ou la carte « Course du jour » d'Aujourd'hui. Il montre ce que la
// préparation a écrit, sans rien inventer : distance, allure de la sortie, blocs avec allure en
// min/km, zone et pulsations, mot du coach, et en une ligne la prochaine course visée.
// Privé : seul le coureur voit son plan. Rien ne se coche ici (pas de lien avec une montre).
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useProgramme } from '../../donnees/programme';
import { compteARebours, distanceEnClair, objectifsAVenir, rythmeEnClair } from '../../regles/course';
import { jourEnClair } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function EcranCourse() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const marges = useSafeAreaInsets();
  const { programme, objectifs } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  const seance = programme?.seances.find((s) => s.id === id && s.nature === 'course');
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));
  const prochaine = seance ? objectifsAVenir(objectifs, seance.jour)[0] : undefined;
  const sortie = seance?.sortie ?? null;
  const jour = seance ? jourEnClair(seance.jour, aujourdhui) : '';

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 20, paddingBottom: marges.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={styles.entete}>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, flex: 1 }]}>
            {seance ? `Course · ${jour.charAt(0).toUpperCase()}${jour.slice(1)}` : 'Course'}
          </Text>
          <Touchable libelle="Fermer" onPress={fermer}>
            <View style={[styles.croix, { borderColor: BORDURE }]}>
              <Icone nom="x" couleur={THEME.texte} taille={18} />
            </View>
          </Touchable>
        </View>

        {!seance ? (
          <Text style={[styleTexte(16), { color: THEME.texte, marginTop: 16 }]}>Cette sortie n’est plus dans ton programme.</Text>
        ) : (
          <>
            <Text style={[styleTitre(32), { color: THEME.texte, marginTop: 8 }]}>{seance.titre}</Text>
            {seance.cle && <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 6 }]}>Séance clé : jambes fraîches la veille.</Text>}

            {sortie && (sortie.distance_km || sortie.rythme) ? (
              <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16 }]}>
                {sortie.distance_km ? (
                  <Text style={[styleTitre(40), { color: THEME.texte }]} accessibilityLabel={`${distanceEnClair(sortie.distance_km)} au total`}>
                    {distanceEnClair(sortie.distance_km)}
                  </Text>
                ) : null}
                {sortie.rythme && <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 2 }]}>{rythmeEnClair(sortie.rythme)}</Text>}
              </Verre>
            ) : null}

            {sortie && sortie.blocs.length > 0 && (
              <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16, paddingVertical: 8 }]}>
                {sortie.blocs.map((b, i) => (
                  <View key={`${i}-${b.titre}`} style={[styles.bloc, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }]}>
                    <View style={[styles.numero, { borderColor: BORDURE }]}>
                      <Text style={[styleTexte(13, true), { color: THEME.texte }]}>{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{[b.titre, b.duree].filter(Boolean).join(' · ')}</Text>
                      {b.rythme && <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>{rythmeEnClair(b.rythme)}</Text>}
                      {b.repos && <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>Pause : {b.repos}</Text>}
                    </View>
                  </View>
                ))}
              </Verre>
            )}

            {sortie?.mot && (
              <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16 }]}>
                <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginBottom: 6 }]}>Le mot du coach</Text>
                <Text style={[styleTexte(16), { color: THEME.texte }]}>{sortie.mot}</Text>
              </Verre>
            )}

            {!sortie && (
              <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 16 }]}>
                Le détail de cette sortie arrive avec la prochaine préparation du dimanche.
              </Text>
            )}

            {prochaine && (
              <View style={styles.objectif} accessible accessibilityLabel={`Objectif : ${prochaine.nom}, ${compteARebours(prochaine, aujourdhui).toLowerCase()}`}>
                <Icone nom="flag" couleur={THEME.texteDoux} taille={18} />
                <Text style={[styleTexte(14), { color: THEME.texteDoux, flex: 1 }]}>
                  Objectif : <Text style={styleTexte(14, true)}>{prochaine.nom}</Text> · {compteARebours(prochaine, aujourdhui).toLowerCase()}
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  croix: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  carte: { padding: 20 },
  bloc: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  numero: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  objectif: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, paddingHorizontal: 4 },
});
