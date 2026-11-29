// Structure de navigation de BetterU (Expo Router : chaque fichier de src/app est un écran).
//
//   index              Accueil : choix du profil
//   (onglets)/         la barre d'onglets ; pour l'instant seulement Aujourd'hui
//   seance/[id]        la séance : ouverte en zoom depuis sa carte, puis « en cours »
//   seance/valider     la feuille de fin de séance (faite, ressenti, bien passée)
//   seance/noter       la note d'un exercice (poids, toutes les reps), en cochant pendant la séance
//   exercices          la liste des exercices (bibliothèque), depuis Aujourd'hui
//   exercice/[numero]  une fiche exercice, en feuille, depuis la séance ou la liste
//   programme          les 4 semaines du programme, en feuille, depuis « Cette semaine »
// En tout premier : complète le nom d'adresse avant que la navigation démarre (voir le fichier).
import '../plateforme/nomAdresse';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useFond } from '../apparence/images';
import { useChargerPolices } from '../apparence/polices';
import { BibliothequeProvider } from '../donnees/bibliotheque';
import { EtatProvider } from '../donnees/etat';
import { FormeProvider } from '../donnees/forme';
import { RappelProvider } from '../donnees/rappel';
import { ProgrammeProvider } from '../donnees/programme';

export default function Racine() {
  const policesChargees = useChargerPolices();
  const fond = useFond();
  if (!policesChargees) return null; // une fraction de seconde au lancement (2,5 s au plus)

  return (
    <EtatProvider>
      <BibliothequeProvider>
      <ProgrammeProvider>
      <FormeProvider>
      <RappelProvider>
      <StatusBar style="dark" />
      {/* Sous chaque écran : la couleur moyenne de la photo, jamais du blanc (pendant les fondus) */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: fond.teinte } }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="(onglets)" options={{ animation: 'fade' }} />
        <Stack.Screen name="seance/[id]" />
        <Stack.Screen
          name="seance/valider"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
          }}
        />
        <Stack.Screen
          name="seance/noter"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
          }}
        />
        <Stack.Screen name="exercices/index" />
        {/* Feuille iOS classique : elle glisse par-dessus et se referme en la tirant vers le bas */}
        <Stack.Screen name="exercice/[numero]" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="deplacer"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
          }}
        />
        <Stack.Screen name="forme" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="profil"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
          }}
        />
      </Stack>
      </RappelProvider>
      </FormeProvider>
      </ProgrammeProvider>
      </BibliothequeProvider>
    </EtatProvider>
  );
}
