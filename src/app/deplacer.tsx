// Déplacer un open gym sans le porter au doigt (bouton « Déplacer » de la séance) : les 7 jours de sa semaine, ceux qui
// respectent les règles de la préparation en menthe, les autres avec la raison. Revenir au jour prévu est un choix comme
// un autre. Rangé sur l'iPhone d'abord, puis envoyé au casier ; la préparation du dimanche en tient compte.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useBibliotheque } from '../donnees/bibliotheque';
import { useEtat } from '../donnees/etat';
import { useProgramme } from '../donnees/programme';
import { deplacable, jourEnClair, joursPossibles } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { CarteJour } from '../ui/CarteJour';
import { dire } from '../ui/MotBref';

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function FeuilleDeplacer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { programme, deplacer } = useProgramme();
  const { exercices } = useBibliotheque();
  const { moi, validations } = useEtat();
  const [envoi, setEnvoi] = useState(false);
  const aujourdhui = jourLocal(new Date());

  const seance = programme?.seances.find((s) => s.id === id);
  if (!programme || !moi || !seance || !deplacable(seance, validations, aujourdhui)) {
    return (
      <View style={styles.feuille}>
        <Text style={[styleTitre(28), { color: THEME.texte }]}>Déplacer</Text>
        <Text style={[styleTexte(16), { color: THEME.texte, marginTop: 10 }]}>Cet open gym ne se déplace plus : il est passé ou déjà validé.</Text>
      </View>
    );
  }

  const prevu = seance.deplaceDe ?? seance.jour;
  const choisir = async (jour: string) => {
    if (envoi) return;
    setEnvoi(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await deplacer(seance.id, jour);
    if (router.canGoBack()) router.back();
    else router.replace('/semaine');
    dire(`Séance posée ${jourEnClair(jour, aujourdhui).split(' ')[0].toLowerCase()}`);
  };

  return (
    <View style={styles.feuille}>
      <Text accessibilityRole="header" style={[styleTitre(30), { color: THEME.texte }]}>Pose-la où ?</Text>
      <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4, marginBottom: 14 }]}>{seance.titre}</Text>
      <View style={{ gap: 8 }}>
        {joursPossibles(programme, seance.id, aujourdhui, exercices).map((j) => {
          const date = majuscule(jourEnClair(j.jour, null).split(' ').slice(0, 2).join(' ')).replace(/^(...)\S*/, '$1.');
          return j.actuel ? (
            <CarteJour key={j.jour} sexe={moi.sexe} jour={{ cle: j.jour, date, titre: 'Elle est ici', detail: null, decor: null }} />
          ) : (
            <CarteJour
              key={j.jour}
              sexe={moi.sexe}
              jour={{ cle: j.jour, date, titre: 'Pas possible', detail: null, decor: null, onPress: j.possible ? () => void choisir(j.jour) : undefined }}
              accueil={{ possible: j.possible, raison: j.possible && j.jour === prevu ? 'Le jour prévu par le programme' : j.raison }}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ feuille: { paddingHorizontal: 16, paddingTop: 30, paddingBottom: 20, backgroundColor: THEME.fond } });
