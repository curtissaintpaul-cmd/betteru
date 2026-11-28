// Code personnel : savoir si un profil a déjà son code, le créer, l'utiliser.
// Le code n'est jamais gardé par l'app : il part au casier, qui ne garde qu'une empreinte.
import { isAuthApiError, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';

import type { Profil } from '../apparence/images';
import { adresseCachee, estProfil } from '../regles/code';
import { supabase } from './supabase';

export type ProblemeEntree = 'code-incorrect' | 'reseau' | 'trop-d-essais' | 'deja-un-code' | 'inconnu';
export type ResultatEntree = { ok: true; session: Session } | { ok: false; probleme: ProblemeEntree };

// Les prénoms qui ont déjà choisi leur code (la base ne montre que le prénom avant connexion).
// undefined = pas de réseau ou casier injoignable.
export async function profilsAvecCode(): Promise<Profil[] | undefined> {
  // Sans nouvel essai automatique (la bibliothèque attendrait 7 s) : l'écran propose « Réessayer ».
  const { data, error } = await supabase.from('profils').select('prenom').retry(false);
  if (error) {
    console.warn(`Casier injoignable (profils) : ${error.message}`);
    return undefined;
  }
  return data.map((ligne) => ligne.prenom as string).filter(estProfil);
}

function probleme(erreur: unknown): ProblemeEntree {
  if (isAuthRetryableFetchError(erreur)) return 'reseau';
  if (isAuthApiError(erreur)) {
    if (erreur.status === 429) return 'trop-d-essais';
    if (erreur.code === 'invalid_credentials') return 'code-incorrect';
    if (erreur.code === 'user_already_exists' || erreur.code === 'email_exists') return 'deja-un-code';
  }
  // fetch qui échoue sans réponse (hors ligne sur le web, par exemple)
  if (erreur instanceof Error && /fetch|network|réseau/i.test(erreur.message)) return 'reseau';
  console.warn(`Entrée refusée : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
  return 'inconnu';
}

// Première fois : le profil choisit son code. Le compte se crée et l'iPhone reste connecté.
export async function creerCode(profil: Profil, code: string): Promise<ResultatEntree> {
  try {
    const { data, error } = await supabase.auth.signUp({ email: adresseCachee(profil), password: code });
    if (error) return { ok: false, probleme: probleme(error) };
    // Sans session, la confirmation par mail serait encore active dans Supabase : ce n'est pas le cas
    // (vérifié le 27/11), mais on ne fait pas semblant d'être connecté si ça changeait.
    if (!data.session) return { ok: false, probleme: 'inconnu' };
    return { ok: true, session: data.session };
  } catch (erreur) {
    return { ok: false, probleme: probleme(erreur) };
  }
}

export async function entrerCode(profil: Profil, code: string): Promise<ResultatEntree> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: adresseCachee(profil), password: code });
    if (error) return { ok: false, probleme: probleme(error) };
    return { ok: true, session: data.session };
  } catch (erreur) {
    return { ok: false, probleme: probleme(erreur) };
  }
}
