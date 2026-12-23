// Lien avec Strava (étape 1) : ce que l'app dit en revenant de la page Strava. La fonction Supabase
// « strava » renvoie dans l'app avec ?strava=<résultat> (supabase/functions/strava/index.ts).
export const RETOURS_STRAVA: Record<string, string> = {
  ok: 'Strava est connecté.',
  refuse: 'Connexion annulée sur Strava.',
  portee: 'Laisse cochée la case des activités sur la page Strava : sans elle, BetterU ne voit pas tes courses.',
  deja: 'Ce compte Strava est déjà relié à un autre profil BetterU.',
  erreur: 'Strava n’a pas répondu. Réessaie dans un instant.',
};

export function messageRetourStrava(resultat: unknown): string | null {
  return typeof resultat === 'string' && Object.hasOwn(RETOURS_STRAVA, resultat) ? RETOURS_STRAVA[resultat] : null;
}
