// Lien avec Strava, côté téléphone. Le téléphone ne voit jamais ni le secret de l'app Strava ni les
// jetons : il ouvre un ticket au casier, ouvre le navigateur sur la fonction « strava », et demande
// seulement « suis-je relié ? ».
import * as Linking from 'expo-linking';

import { supabase } from './supabase';

export async function connecterStrava(): Promise<void> {
  // Retour sur Profil : betteru://profil, Expo Go (exps://…/--/profil) ou http://localhost:8090/profil.
  const { data, error } = await supabase.rpc('strava_ouvrir', { p_retour: Linking.createURL('profil') });
  if (error || typeof data !== 'string') throw error ?? new Error('ticket Strava absent');
  // shortcut: Linking ouvre Safari (iOS demande « Ouvrir dans Expo Go ? » au retour) ; expo-web-browser
  // (openAuthSessionAsync) ferait une feuille intégrée, à prendre si ce détour gêne.
  await Linking.openURL(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/strava/debut?passage=${data}`);
}

export async function stravaRelie(): Promise<boolean> {
  const { data, error } = await supabase.rpc('strava_relie');
  if (error) throw error;
  return data === true;
}

// Vrai si Strava a aussi confirmé la révocation ; le lien est effacé au casier dans tous les cas.
export async function deconnecterStrava(): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke('strava/deconnecter', { method: 'POST' });
  if (error) throw error;
  return data?.revoque !== false;
}
