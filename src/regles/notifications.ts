// Les notifications (marche 3, choix de Curtis du 01/12) : fonctions pures, testées.
//
// La notification est envoyée par le casier (voir supabase/migrations/…_notifications_duo.sql).
// L'iPhone ne fait que deux choses : donner son adresse de notification au casier, et ouvrir le bon
// écran quand on touche la notification.

// Les seuls écrans qu'une notification peut ouvrir. Une notification vient de l'extérieur de l'app :
// on n'ouvre jamais une adresse qui n'est pas dans cette liste.
// Le casier écrit encore « /duo », l'adresse de l'Équipe avant le 23/12.
const ECRANS = { '/duo': '/equipe', '/equipe': '/equipe', '/aujourdhui': '/aujourdhui' } as const;
export type EcranDeNotification = (typeof ECRANS)[keyof typeof ECRANS];

export function ecranDeNotification(donnees: unknown): EcranDeNotification | null {
  if (typeof donnees !== 'object' || donnees === null) return null;
  const lien = (donnees as { lien?: unknown }).lien;
  return typeof lien === 'string' && Object.hasOwn(ECRANS, lien) ? ECRANS[lien as keyof typeof ECRANS] : null;
}

// Même forme que celle exigée par le casier : on n'envoie rien qu'il refuserait.
export function adresseValide(jeton: unknown): jeton is string {
  return typeof jeton === 'string' && /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$/.test(jeton);
}
