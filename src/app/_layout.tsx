// Structure de navigation de BetterU (Expo Router : chaque fichier de src/app est un écran).
//
//   index              Accueil : choix du profil
//   (onglets)/         la barre d'onglets : Aujourd'hui, Semaine, Duo
//   seance/[id]        la page de la séance : tout ce qui est prévu, et « Commencer »
//   seance/encours     pendant l'effort : un exercice à la fois, en grand ; la flèche referme
//   seance/noter       le poids d'un tour, en feuille par-dessus l'exercice
//   seance/valider     la fin de la séance, plein écran : c'était comment ?
//   exercice/[numero]  une fiche exercice, en feuille, depuis la séance ou la liste
//   deplacer           déplacer un open gym, en feuille, depuis l'onglet Semaine
//   cours              noter ou enlever un cours réservé (proche), en feuille, depuis Semaine
//   ecrire             écrire un mot à l'autre, page qui monte, depuis Duo et Aujourd'hui
//   bienvenue          parcours d'accueil d'un proche (onboarding V4), en essai depuis Profil
// En tout premier : complète le nom d'adresse avant que la navigation démarre (voir le fichier).
import '../plateforme/nomAdresse';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useChargerPolices } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { BibliothequeProvider } from '../donnees/bibliotheque';
import { DuoProvider } from '../donnees/duo';
import { EnsembleProvider } from '../donnees/ensemble';
import { EtatProvider } from '../donnees/etat';
import { FormeProvider } from '../donnees/forme';
import { RappelProvider } from '../donnees/rappel';
import { ProgrammeProvider } from '../donnees/programme';
import { MotBref } from '../ui/MotBref';

export default function Racine() {
  const policesChargees = useChargerPolices();
  if (!policesChargees) return null; // une fraction de seconde au lancement (2,5 s au plus)

  return (
    <EtatProvider>
      <BibliothequeProvider>
      <EnsembleProvider>
      <ProgrammeProvider>
      <FormeProvider>
      <RappelProvider>
      <DuoProvider>
      <StatusBar style="dark" />
      {/* Le fond de tous les écrans : un gris clair uni (refonte du 22/12) */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: THEME.fond } }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="(onglets)" options={{ animation: 'fade' }} />
        <Stack.Screen name="seance/[id]" />
        {/* Le geste de fermeture du système confisquerait les glissements « passer » et « revenir » : la flèche ferme */}
        <Stack.Screen name="seance/encours" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="seance/valider" options={{ animation: 'fade' }} />
        <Stack.Screen
          name="seance/noter"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
          }}
        />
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
        <Stack.Screen
          name="cours"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
          }}
        />
        <Stack.Screen name="forme" options={{ presentation: 'modal' }} />
        <Stack.Screen name="course/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="objectif/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="mouvement/[cle]" options={{ presentation: 'modal' }} />
        {/* Page qui monte, champ en haut : le clavier ne cache jamais ce qu'on écrit */}
        <Stack.Screen name="ecrire" options={{ presentation: 'modal' }} />
        {/* Plein écran, sans geste de retour : le parcours a son propre bouton retour */}
        <Stack.Screen name="bienvenue" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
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
      <MotBref />
      </DuoProvider>
      </RappelProvider>
      </FormeProvider>
      </ProgrammeProvider>
      </EnsembleProvider>
      </BibliothequeProvider>
    </EtatProvider>
  );
}
