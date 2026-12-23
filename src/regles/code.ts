// Règles du code personnel (PRD, section 10 : « code personnel une seule fois »).
// Chacun choisit le sien au premier toucher sur son avatar ; ensuite l'iPhone se souvient.
// Fonctions pures : aucune dépendance à l'affichage ni au réseau.
//
// Derrière chaque profil, le casier connaît une adresse inventée (jamais une vraie adresse) :
// le code sert de mot de passe pour cette adresse. Le domaine « .invalid » est réservé : il
// n'existe pas et ne reçoit jamais de mail.
import type { Profil } from '../apparence/images';

export const LONGUEUR_MIN = 6;
export const LONGUEUR_MAX = 20;

const DOMAINE = 'betteru.invalid';
const PROFILS: readonly Profil[] = ['Curtis', 'Malaurie'];

// Garde seulement les chiffres tapés (un copier-coller peut amener des espaces).
export function nettoyerSaisie(texte: string): string {
  return texte.replace(/\D/g, '').slice(0, LONGUEUR_MAX);
}

export function codeValide(code: string): boolean {
  return /^\d+$/.test(code) && code.length >= LONGUEUR_MIN && code.length <= LONGUEUR_MAX;
}

export function adresseCachee(profil: Profil): string {
  return `${profil.toLowerCase()}@${DOMAINE}`;
}

// Un proche : adresse inventée à partir d'un identifiant tiré au hasard sur son iPhone.
export function adresseProche(identifiant: string): string {
  return `${identifiant.toLowerCase()}@${DOMAINE}`;
}

export function profilDeAdresse(adresse: string | undefined | null): Profil | undefined {
  if (!adresse) return undefined;
  return PROFILS.find((profil) => adresseCachee(profil) === adresse.toLowerCase());
}

// « curtis », « Malaurie  »… : le duo, reconnu au prénom tapé pour retrouver son compte.
export function profilDuPrenom(prenom: string): Profil | undefined {
  return PROFILS.find((profil) => profil.toLowerCase() === prenom.trim().toLowerCase());
}

export function estProfil(texte: string): texte is Profil {
  return (PROFILS as readonly string[]).includes(texte);
}
