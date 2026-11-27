// Point d'entrée des maquettes de la marche 1A.
// Choisi : Verre clair, photo en verre mat derrière Aujourd'hui, volcan le jour, horizon la nuit.
// Restent à comparer : les bords des cartes et les polices.
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icone } from '../ui/Icone';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';
import { EcranAccueil } from './EcranAccueil';
import { EcranAujourdhui } from './EcranAujourdhui';
import type { StyleBord } from '../ui/ContourIrise';
import { PHOTOS, type Moment, type Profil } from './images';
import { PanneauMaquette } from './PanneauMaquette';
import { POLICES_TEXTE, POLICES_TITRE, styleTexte, useChargerPolices } from './polices';
import { THEME } from './themes';

type Ecran = 'accueil' | 'aujourdhui';

const ECRANS = [
  { id: 'accueil', nom: 'Accueil' },
  { id: 'aujourdhui', nom: 'Aujourd’hui' },
] as const;

const MODES = [
  { id: 'auto', nom: 'Auto (réglage de l’iPhone)' },
  { id: 'jour', nom: 'Jour' },
  { id: 'nuit', nom: 'Nuit' },
] as const;

const BORDS = [
  { id: 'normal', nom: 'Normal' },
  { id: 'reflet', nom: 'Reflet de lumière' },
  { id: 'irise', nom: 'Irisé discret' },
] as const satisfies readonly { id: StyleBord; nom: string }[];

function trouver<T extends { id: string }>(liste: readonly T[], id: string): T {
  return liste.find((element) => element.id === id) ?? liste[0];
}

export function Maquettes() {
  const policesChargees = useChargerPolices();
  const marges = useSafeAreaInsets();
  const [ecran, setEcran] = useState<Ecran>('accueil');
  const [profil, setProfil] = useState<Profil>('Curtis');
  const apparence = useColorScheme();
  const [mode, setMode] = useState<string>('auto');
  const [bord, setBord] = useState<string>('reflet'); // choix v1 de Curtis (27/11)
  const [titreId, setTitreId] = useState<string>('aileron'); // choix v1
  const [texteId, setTexteId] = useState<string>('manrope'); // choix v1
  const [panneauOuvert, setPanneauOuvert] = useState(false);

  const theme = THEME;
  // Auto : la nuit suit le mode sombre de l'iPhone.
  const moment: Moment = mode === 'auto' ? (apparence === 'dark' ? 'nuit' : 'jour') : (mode as Moment);
  const titre = trouver(POLICES_TITRE, titreId);
  const texte = trouver(POLICES_TEXTE, texteId);
  const fond = PHOTOS[moment];

  // Bouton des réglages de maquette : flottant en haut de l'accueil ; sur Aujourd'hui, en haut
  // de la page (il défile avec elle et ne cache jamais une carte ni la barre d'onglets).
  const boutonReglages = (
    <Touchable libelle="Réglages de la maquette" onPress={() => setPanneauOuvert(true)}>
      <Verre theme={theme} rayon={18} liquide style={styles.pilule}>
        <Icone nom="adjustments-horizontal" couleur={theme.texte} taille={18} />
        <Text style={[styleTexte(texte, 13, true), { color: theme.texte }]}>
          {titre.nom} / {texte.nom}
        </Text>
      </Verre>
    </Touchable>
  );

  if (!policesChargees) {
    return (
      <View style={[styles.chargement, { backgroundColor: theme.fond }]}>
        <ActivityIndicator color={theme.texte} />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />

      {ecran === 'accueil' ? (
        <>
        <EcranAccueil
          theme={theme}
          titre={titre}
          texte={texte}
          fond={fond}
          bord={bord as StyleBord}
          onChoisir={(choisi) => {
            setProfil(choisi);
            setEcran('aujourdhui');
          }}
        />
        <View style={[styles.reglagesHaut, { top: marges.top + 8 }]} pointerEvents="box-none">
          {boutonReglages}
        </View>
        </>
      ) : (
        <EcranAujourdhui
          theme={theme}
          titre={titre}
          texte={texte}
          fond={fond}
          bord={bord as StyleBord}
          profil={profil}
          onChangerProfil={() => setEcran('accueil')}
          reglages={<View style={styles.reglagesDansLaPage}>{boutonReglages}</View>}
        />
      )}

      <PanneauMaquette
        visible={panneauOuvert}
        onFermer={() => setPanneauOuvert(false)}
        theme={theme}
        texte={texte}
        rangees={[
          { titre: 'Écran', choix: ECRANS, actif: ecran, onChoisir: (id) => setEcran(id as Ecran) },
          { titre: 'Moment', choix: MODES, actif: mode, onChoisir: setMode },
          { titre: 'Bords des cartes', choix: BORDS, actif: bord, onChoisir: setBord },
          { titre: 'Police des titres', choix: POLICES_TITRE, actif: titreId, onChoisir: setTitreId },
          { titre: 'Police du texte', choix: POLICES_TEXTE, actif: texteId, onChoisir: setTexteId },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reglagesHaut: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  reglagesDansLaPage: { alignItems: 'center', marginBottom: 16 },
  pilule: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 9 },
});
