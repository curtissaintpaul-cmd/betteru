// Structure de navigation de BetterU (Expo Router : chaque fichier de src/app est un écran).
//
//   index              l'entrée : le profil de cet iPhone, ou son prénom et son code
//   (onglets)/         la barre d'onglets : Aujourd'hui, Semaine, Exercices, Progrès, Équipe
//   seance/[id]        la page de la séance : tout ce qui est prévu, et « Commencer »
//   seance/encours     pendant l'effort : un exercice à la fois, en grand ; la flèche referme
//   seance/noter       le poids d'un tour, en feuille par-dessus l'exercice
//   seance/valider     la fin de la séance, plein écran : c'était comment ?
//   exercice/[numero]  une fiche exercice, en feuille, depuis la séance ou la liste
//   deplacer           déplacer un open gym sans le porter au doigt, en feuille, depuis la séance
//   cours              noter ou enlever un cours réservé (proche), page qui monte, depuis Semaine
//   ecrire             écrire un mot à quelqu'un ou à toute l'équipe, page qui monte
//   membre/[id]        quelqu'un de l'équipe en grand, page qui monte, depuis Équipe
//   vitrine            mes statues, page qui monte, depuis Équipe
//   statue/[cle]       une statue en grand ; s'ouvre seule quand on vient de la gagner
//   inviter            le nom de l'équipe et le code à donner, page qui monte, depuis Équipe
//   bienvenue          parcours d'accueil (onboarding V4) : un proche qui arrive, ou refait depuis Profil
//   code               le code perso d'un proche, page qui monte, depuis Profil et Aujourd'hui
//   signaler           un bug ou une idée, page qui monte, depuis Profil
// En tout premier : complète le nom d'adresse avant que la navigation démarre (voir le fichier).
import '../plateforme/nomAdresse';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ComponentProps } from 'react';
import { Platform } from 'react-native';

import { useChargerPolices } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { retrouverApparence } from '../donnees/apparence';
import { BibliothequeProvider } from '../donnees/bibliotheque';
import { EnsembleProvider } from '../donnees/ensemble';
import { EquipeProvider } from '../donnees/equipe';
import { EtatProvider } from '../donnees/etat';
import { FormeProvider } from '../donnees/forme';
import { RappelProvider } from '../donnees/rappel';
import { ProgrammeProvider } from '../donnees/programme';
import { AlertePoche } from '../ui/AlertePoche';
import { ConseilInstallation } from '../ui/ConseilInstallation';
import { FermerFeuille } from '../ui/FermerFeuille';
import { MotBref } from '../ui/MotBref';

// Petite feuille qui monte du bas. Sur l'iPhone, on la referme en la tirant vers le bas. Un navigateur
// ne connaît pas ces feuilles : elles y prennent tout l'écran, d'où la croix ajoutée en haut.
const FEUILLE: ComponentProps<typeof Stack.Screen>['options'] = {
  presentation: 'formSheet',
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  sheetCornerRadius: 32,
  ...(Platform.OS === 'web' && { headerShown: true, header: () => <FermerFeuille /> }),
};

export default function Racine() {
  const policesChargees = useChargerPolices();
  useEffect(() => void retrouverApparence(), []);
  if (!policesChargees) return null; // une fraction de seconde au lancement (2,5 s au plus)

  return (
    <EtatProvider>
      <BibliothequeProvider>
      <EnsembleProvider>
      <ProgrammeProvider>
      <FormeProvider>
      <RappelProvider>
      <EquipeProvider>
      <StatusBar style="auto" />
      {/* Le fond de tous les écrans : un gris clair uni, ou un noir doux la nuit */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: THEME.fond } }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="(onglets)" options={{ animation: 'fade' }} />
        <Stack.Screen name="seance/[id]" />
        {/* Le geste de fermeture du système confisquerait les glissements « passer » et « revenir » : la flèche ferme */}
        <Stack.Screen name="seance/encours" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="seance/valider" options={{ animation: 'fade' }} />
        <Stack.Screen name="seance/noter" options={FEUILLE} />
        {/* Feuille iOS classique : elle glisse par-dessus et se referme en la tirant vers le bas */}
        <Stack.Screen name="exercice/[numero]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="deplacer" options={FEUILLE} />
        <Stack.Screen name="cours" options={{ presentation: 'modal' }} />
        <Stack.Screen name="forme" options={{ presentation: 'modal' }} />
        <Stack.Screen name="course/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="course/noter" options={{ presentation: 'modal' }} />
        <Stack.Screen name="objectif/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="mouvement/[cle]" options={{ presentation: 'modal' }} />
        {/* Page qui monte, champ posé sur le clavier : il ne cache jamais ce qu'on écrit */}
        <Stack.Screen name="ecrire" options={{ presentation: 'modal' }} />
        <Stack.Screen name="membre/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="vitrine" options={{ presentation: 'modal' }} />
        <Stack.Screen name="statue/[cle]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="inviter" options={{ presentation: 'modal' }} />
        {/* Plein écran, sans geste de retour : le parcours a son propre bouton retour */}
        <Stack.Screen name="bienvenue" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="code" options={{ presentation: 'modal' }} />
        <Stack.Screen name="signaler" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profil" options={{ presentation: 'modal' }} />
      </Stack>
      <MotBref />
      <ConseilInstallation />
      <AlertePoche />
      </EquipeProvider>
      </RappelProvider>
      </FormeProvider>
      </ProgrammeProvider>
      </EnsembleProvider>
      </BibliothequeProvider>
    </EtatProvider>
  );
}
