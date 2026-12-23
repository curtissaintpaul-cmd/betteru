// Code personnel : savoir si un profil a déjà son code, le créer, l'utiliser.
// Le code n'est jamais gardé par l'app : il part au casier, qui ne garde qu'une empreinte.
import { isAuthApiError, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';

import type { Profil } from '../apparence/images';
import { adresseCachee, adresseProche, estProfil, profilDuPrenom } from '../regles/code';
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

// « J'ai déjà un compte » : son prénom et son code, sur un nouvel iPhone. Curtis et Malaurie ont une
// adresse fixe ; pour un proche, le casier la donne à partir du prénom s'il a choisi un code. Prénom
// inconnu ou code faux : la même réponse, pour ne pas dire qui a un compte.
export async function retrouverCompte(prenom: string, code: string): Promise<ResultatEntree> {
  const duo = profilDuPrenom(prenom);
  if (duo) return entrerCode(duo, code);
  try {
    const { data: adresse, error } = await supabase.rpc('adresse_du_prenom', { p_prenom: prenom });
    if (error) return { ok: false, probleme: probleme(new Error(error.message)) };
    if (typeof adresse !== 'string') return { ok: false, probleme: 'code-incorrect' };
    const { data, error: refus } = await supabase.auth.signInWithPassword({ email: adresse, password: code });
    if (refus) return { ok: false, probleme: probleme(refus) };
    return { ok: true, session: data.session };
  } catch (erreur) {
    return { ok: false, probleme: probleme(erreur) };
  }
}

// Un proche choisit (ou change) son code dans Profil : il remplace la clé inventée par son iPhone.
export async function choisirCodePerso(code: string): Promise<{ ok: true } | { ok: false; probleme: ProblemeEntree }> {
  try {
    const { error } = await supabase.auth.updateUser({ password: code });
    // « same_password » : le code était déjà passé, seule la suite avait échoué.
    if (error && !(isAuthApiError(error) && error.code === 'same_password')) return { ok: false, probleme: probleme(error) };
    const { error: refus } = await supabase.rpc('code_choisi');
    if (refus) return { ok: false, probleme: probleme(new Error(refus.message)) };
    return { ok: true };
  } catch (erreur) {
    return { ok: false, probleme: probleme(erreur) };
  }
}

// Le prénom sert à retrouver son compte : une seule personne par prénom. Sans réseau on laisse passer,
// la base le redira à la fin de l'accueil.
export async function prenomLibre(prenom: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('prenom_libre', { p_prenom: prenom });
  return error ? true : data !== false;
}

// Un proche entre avec le code d'invitation du groupe (choix de Curtis : le code suffit). Son iPhone
// invente une adresse et une clé secrète, gardée dans la poche tant qu'il n'a pas choisi son code perso.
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
