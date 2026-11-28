// Connexion au casier commun (Supabase), réglée comme le guide Expo SDK 58 « Using Supabase ».
//
// - L'adresse et la clé PUBLIQUE viennent de .env.local (ignoré par Git). Aucune clé secrète ici :
//   ce que chacun peut lire ou écrire est décidé par les règles de la base, pas par l'app.
// - La session (« je suis Curtis sur cet iPhone ») est rangée dans la petite base SQLite de
//   l'iPhone : on ne tape son code qu'une fois.
import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const adresse = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clePublique = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!adresse || !clePublique) {
  throw new Error('Casier commun non configuré : créer .env.local à partir de .env.example, puis relancer le serveur.');
}

export const supabase = createClient(adresse, clePublique, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  // fetch relu à chaque requête (et non mémorisé au démarrage) : le banc d'essai web peut ainsi
  // simuler une coupure de réseau. Aucun effet sur l'iPhone.
  global: { fetch: ((entree, options) => globalThis.fetch(entree, options)) as typeof fetch },
});

// La session se renouvelle seule quand l'app est à l'écran, et se met en pause sinon.
AppState.addEventListener('change', (etat) => {
  if (etat === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
