// Un objectif de course en grand (refonte du 22/12) : les jours qui restent derrière l'avatar, le temps visé et l'allure
// qu'il demande, où on en est de la préparation, et la course d'après. Ouvert depuis l'onglet Semaine.
// Privé : seuls ses propres objectifs sont sur l'iPhone.
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeCourse, FORMAT_SCENE } from '../../apparence/affiches';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useProgramme } from '../../donnees/programme';
import { compteARebours, datesEnClair, distanceEnClair, joursAvant, objectifsAVenir, semainePreparation, tempsVise } from '../../regles/course';
import { jourEnClair } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { Carte } from '../../ui/Carte';
import { CarteJour } from '../../ui/CarteJour';
import { Chemin } from '../../ui/Chemin';
import { Fermer } from '../../ui/Fermer';
import { SceneFixe } from '../../ui/SceneRelief';
import { Verre } from '../../ui/Verre';

export default function EcranObjectif() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const marges = useSafeAreaInsets();
  const { width: w } = useWindowDimensions();
  const { moi } = useEtat();
  const { objectifs } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  const objectif = objectifs.find((o) => o.id === id);
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));
  const echelle = w / FORMAT_SCENE.largeur;

  if (!objectif || !moi) {
    return (
      <View style={[styles.page, styles.introuvable]}>
        <Text style={[styleTexte(16), { color: THEME.texte }]}>Cette course n’est plus dans tes objectifs.</Text>
        <Fermer onPress={fermer} />
      </View>
    );
  }

  const jours = joursAvant(objectif, aujourdhui);
  const rebours = compteARebours(objectif, aujourdhui);
  const vise = tempsVise(objectif);
  const ou = semainePreparation(objectif, aujourdhui);
  const suivante = objectifsAVenir(objectifs, aujourdhui).find((o) => o.id !== objectif.id && o.du >= objectif.du);
  const jourFixe = objectif.du === objectif.au;
  const quand = jourFixe ? `${jourEnClair(objectif.du, null)} ${objectif.du.slice(0, 4)}` : `${datesEnClair(objectif)}, jour à préciser`;
  // Deux chiffres s'écartent pour laisser passer la tête de l'avatar.
  const mot = jours === 0 ? 'GO' : String(jours).length === 2 ? String(jours).split('').join(' ') : String(jours);
  const chiffres = [
    objectif.distance_km ? { valeur: distanceEnClair(objectif.distance_km).replace(' km', ''), nom: 'km' } : null,
    vise && { valeur: vise.temps, nom: 'visé' },
    vise && { valeur: vise.allure, nom: 'au km' },
  ].filter((c) => c !== null);

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={{ paddingBottom: marges.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={styles.scene}>
          <SceneFixe sexe={moi.sexe} scene={{ cle: objectif.id, decor: decorDeCourse(moi.sport), mot, libelle: `Ton avatar. ${objectif.nom} : ${rebours.toLowerCase()}` }} remonte={45} />
          <LinearGradient colors={['rgba(238,240,243,0)', THEME.fond]} locations={[0, 0.22]} style={[styles.fondu, { top: 262 * echelle }]} />
        </View>
        <View style={[styles.contenu, { paddingTop: 392 * echelle }]}>
          <Text accessibilityRole="header" style={[styleTitre(40), styles.nom]}>{objectif.nom}</Text>
          <Text style={[styleTexte(16), styles.quand]}>{[quand.charAt(0).toUpperCase() + quand.slice(1), objectif.lieu].filter(Boolean).join(' · ')}</Text>
          {objectif.but && <Text style={[styleTexte(16, true), styles.but]}>{objectif.but}</Text>}
          {chiffres.length > 0 && (
            <View style={styles.chiffres}>
              {chiffres.map((c) => (
                <Carte key={c.nom} style={styles.chiffre}>
                  <View accessible accessibilityLabel={`${c.valeur} ${c.nom}`}>
                    <Text style={[styleTitre(26), { color: THEME.texte }]} numberOfLines={1} adjustsFontSizeToFit>{c.valeur}</Text>
                    <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{c.nom}</Text>
                  </View>
                </Carte>
              ))}
            </View>
          )}
          {ou && (
            <Carte style={styles.carte}>
              <Text style={[styleTexte(16, true), { color: THEME.texte }]}>Semaine {ou.semaine} sur {ou.total}</Text>
              <Chemin total={ou.total} faits={ou.semaine - 1} part={ou.part} libelle={`Semaine ${ou.semaine} sur ${ou.total} de la préparation`} />
            </Carte>
          )}
          {suivante && (
            <CarteJour
              sexe={moi.sexe}
              jour={{
                cle: suivante.id,
                date: suivante.du === suivante.au ? `Ensuite, le ${datesEnClair(suivante)}` : `Ensuite, ${datesEnClair(suivante)}`,
                titre: suivante.nom,
                detail: suivante.distance_km ? distanceEnClair(suivante.distance_km) : 'Distance à préciser',
                decor: 'trail',
                onPress: () => router.replace(`/objectif/${suivante.id}`),
              }}
            />
          )}
        </View>
      </ScrollView>
      <View style={styles.haut} pointerEvents="box-none">
        <Verre theme={THEME} rayon={22} style={styles.pilule}>
          <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{rebours}</Text>
        </Verre>
        <Fermer onPress={fermer} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  introuvable: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: 24 },
  scene: { position: 'absolute', top: 0, left: 0, right: 0, height: 900 },
  fondu: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  contenu: { paddingHorizontal: 16, gap: 8 },
  nom: { color: THEME.texte, paddingHorizontal: 4 },
  quand: { color: THEME.texteDoux, paddingHorizontal: 4, marginTop: -2 },
  but: { color: THEME.texte, paddingHorizontal: 4, marginTop: -4 },
  chiffres: { flexDirection: 'row', gap: 8, marginTop: 6 },
  chiffre: { flex: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14 },
  carte: { borderRadius: 22, paddingHorizontal: 18, paddingVertical: 16 },
  haut: { position: 'absolute', top: 16, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  pilule: { height: 44, paddingHorizontal: 17, justifyContent: 'center' },
});
