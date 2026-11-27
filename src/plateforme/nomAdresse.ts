// Le « nom d'adresse » (scheme) de l'app, comme betteru://, dont Expo Router a besoin au démarrage
// pour fabriquer l'adresse de l'écran d'accueil.
//
// Pourquoi ce fichier (vu le 27/11) : dans Snack sur iPhone, la configuration chargée par Expo Go
// n'a pas de scheme, et la navigation plante avant le premier écran avec « Cannot make a deep link
// into a standalone app with no custom scheme defined ». On le complète AVANT que la navigation
// démarre : ce fichier est importé en premier par src/app/_layout.tsx, qu'Expo Router lit avant
// d'afficher quoi que ce soit. En local (app.json a un scheme), il ne change rien.
import Constants from 'expo-constants';

export const NOM_ADRESSE = 'betteru';

type ConfigAvecScheme = { scheme?: string | string[] };
type ManifesteMisAJour = { extra?: { expoClient?: ConfigAvecScheme } };

export function assurerNomAdresse(): void {
  const config = Constants.expoConfig as ConfigAvecScheme | null;
  if (config) {
    if (!config.scheme) config.scheme = NOM_ADRESSE;
    return;
  }
  // Pas de configuration lisible : on la crée dans le manifeste chargé par Expo Go.
  const manifeste = Constants.__unsafeNoWarnManifest2 as ManifesteMisAJour | null;
  if (manifeste) {
    manifeste.extra ??= {};
    manifeste.extra.expoClient ??= {};
    manifeste.extra.expoClient.scheme ??= NOM_ADRESSE;
  }
}

assurerNomAdresse();
