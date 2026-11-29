// Feuille « Déplacer » un open gym (PRD, section 8 ; choix de Curtis, 29/11), ouverte depuis
// l'onglet Semaine. Les 7 jours de SA semaine : ceux qui respectent les règles de la préparation
// se touchent, les autres disent pourquoi. Revenir au jour prévu est un choix comme un autre.
// Rangé sur l'iPhone d'abord, puis envoyé au casier ; la préparation du dimanche en tient compte.
// Rien n'est inscrit dans l'agenda (ça viendra avec la case « open gym proposé, validé, inscrit »).
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useBibliotheque } from '../donnees/bibliotheque';
import { useEtat } from '../donnees/etat';
import { useProgramme } from '../donnees/programme';
import { deplacable, jourEnClair, joursPossibles } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { Icone } from '../ui/Icone';
import { Touchable } from '../ui/Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function FeuilleDeplacer() {
  const marges = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { programme, deplacer } = useProgramme();
  const { exercices } = useBibliotheque();
  const { validations } = useEtat();
  const [envoi, setEnvoi] = useState(false);
  const aujourdhui = jourLocal(new Date());

  const seance = programme?.seances.find((s) => s.id === id);
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));

  if (!programme || !seance || !deplacable(seance, validations, aujourdhui)) {
    return (
      <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
        <Text style={[styleTitre(28), { color: THEME.texte }]}>Déplacer</Text>
        <Text style={[styleTexte(16), { color: THEME.texte, marginTop: 10 }]}>
          Cet open gym ne se déplace plus : il est passé ou déjà validé.
        </Text>
      </View>
    );
  }

  const jours = joursPossibles(programme, seance.id, aujourdhui, exercices);
  const prevu = seance.deplaceDe ?? seance.jour;

  const choisir = async (jour: string) => {
    if (envoi) return;
    setEnvoi(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await deplacer(seance.id, jour);
    fermer();
  };

  return (
    <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
      <Text style={[styleTitre(28), { color: THEME.texte }]}>Déplacer {seance.titre}</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>
        Un autre jour de la même semaine, qui garde un jour de repos et les règles de ton programme.
      </Text>

      <View style={{ marginTop: 14 }}>
        {jours.map((j, i) => {
          const titre = jourEnClair(j.jour, aujourdhui);
          const sousTitre = j.actuel ? 'Jour actuel' : !j.possible ? j.raison : j.jour === prevu ? 'Jour prévu par le programme' : null;
          const contenu = (
            <View style={[styles.jour, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }, { opacity: j.possible ? 1 : 0.45 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styleTexte(17, j.actuel), { color: THEME.texte }]}>{titre.charAt(0).toUpperCase() + titre.slice(1)}</Text>
                {sousTitre ? <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>{sousTitre}</Text> : null}
              </View>
              {j.actuel ? <Icone nom="check" couleur={THEME.texte} taille={20} epaisseur={2.2} /> : j.possible ? <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={18} /> : null}
            </View>
          );
          return j.possible && !j.actuel ? (
            <Touchable key={j.jour} libelle={`Déplacer à ${titre}`} onPress={() => void choisir(j.jour)}>
              {contenu}
            </Touchable>
          ) : (
            <View key={j.jour} accessibilityLabel={`${titre} : ${sousTitre ?? ''}`}>
              {contenu}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  jour: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
});
