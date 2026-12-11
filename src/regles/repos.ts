// Le repos pendant la séance (#88, Curtis 11/12) : écrit entre chaque série et entre chaque
// exercice ; on touche la ligne pour lancer le décompte, rien ne part tout seul. Fonctions pures.

// « 60 s », « 90 secondes », « 2 min », « 1 min 30 », « 1 min 30 s », « 1'30 » → secondes.
// Un texte sans durée lisible (« le temps de souffler ») → null : on l'écrit, sans décompte.
export function secondesDeRepos(texte: string | null | undefined): number | null {
  const t = (texte ?? '').trim().toLowerCase();
  const m = t.match(/^(?:(\d{1,2})\s*(?:min|minutes?|'|’)\s*)?(?:(\d{1,3})\s*(?:s|sec|secondes?|"|”)?)?$/);
  if (!m || (!m[1] && !m[2])) return null;
  // Un nombre seul sans unité (« 60 ») est lu en secondes, sauf après des minutes (« 1 min 30 »).
  const total = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  return total >= 5 && total <= 600 ? total : null;
}

// « 1:05 », « 0:42 » : le temps qui reste, arrondi à la seconde du dessus.
export function enMinutes(secondes: number): string {
  const s = Math.max(0, Math.ceil(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
