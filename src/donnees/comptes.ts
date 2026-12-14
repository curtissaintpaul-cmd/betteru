// Code personnel : savoir si un profil a déjà son code, le créer, l'utiliser.
// Le code n'est jamais gardé par l'app : il part au casier, qui ne garde qu'une empreinte.
import { isAuthApiError, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';

import type { Profil } from '../apparence/images';
import { adresseCachee, adresseProche, estProfil } from '../regles/code';
import { rangerReglage } from './poche';
import { supabase } from './supabase';

export type ProblemeEntree = 'code-incorrect' | 'reseau' | 'trop-d-essais' | 'deja-un-code' | 'invitation-refusee' | 'inconnu';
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
  // La base refuse l'inscription (prive.nouveau_compte) : code d'invitation faux, expiré ou plein.
  // Supabase la range parmi les erreurs réseau (statut 500) : à tester avant elles.
  if (isAuthRetryableFetchError(erreur) && erreur.status === 500 && /database error/i.test(erreur.message)) return 'invitation-refusee';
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

// Un proche entre avec le code d'invitation du groupe (choix de Curtis : le code suffit). Son iPhone
// invente une adresse et une clé secrète, gardée dans la poche pour se reconnecter si la session se
// perd. shortcut: sans code perso, effacer l'app perd le compte ; le code perso viendra dans Profil.
export async function rejoindreGroupe(invitation: string): Promise<ResultatEntree> {
  try {
    const adresse = adresseProche(Crypto.randomUUID());
    const cle = (Crypto.randomUUID() + Crypto.randomUUID()).replace(/-/g, '');
    const { data, error } = await supabase.auth.signUp({ email: adresse, password: cle, options: { data: { invitation } } });
    if (error) return { ok: false, probleme: probleme(error) };
    if (!data.session) return { ok: false, probleme: 'inconnu' };
    // Le compte existe déjà : une poche illisible ne doit pas le faire passer pour un échec.
    await rangerReglage(`cle-proche|${data.session.user.id}`, JSON.stringify({ adresse, cle })).catch((e: unknown) => console.warn(`Clé du proche non gardée : ${String(e)}`));
    return { ok: true, session: data.session };
  } catch (erreur) {
    return { ok: false, probleme: probleme(erreur) };
  }
}
