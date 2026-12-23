// Règles de la fin de séance (PRD, section 7, « Après ») et du suivi de la semaine.
// Fonctions pures : aucune dépendance à l'affichage, faciles à tester.

export type Ressenti = 'facile' | 'moyen' | 'dur';
export type RaisonNonFaite = 'maladie' | 'autre'; // privée : jamais montrée à l'autre profil

// Ce qui n'a pas été quand la séance s'est mal passée (plusieurs choix possibles). Privé.
export type Probleme = 'trop-dur' | 'gene' | 'fatigue' | 'temps' | 'materiel' | 'autre';

// Les réponses proposées, les mêmes pour une séance et pour une course.
export const RESSENTIS: { valeur: Ressenti; libelle: string }[] = [
  { valeur: 'facile', libelle: 'Facile' },
  { valeur: 'moyen', libelle: 'Moyen' },
  { valeur: 'dur', libelle: 'Dur' },
];
export const PROBLEMES: { valeur: Probleme; libelle: string }[] = [
  { valeur: 'trop-dur', libelle: 'Trop dur' },
  { valeur: 'gene', libelle: 'Douleur ou gêne' },
  { valeur: 'fatigue', libelle: 'Trop fatigué' },
  { valeur: 'temps', libelle: 'Pas assez de temps' },
  { valeur: 'materiel', libelle: 'Matériel pris' },
  { valeur: 'autre', libelle: 'Autre chose' },
];
export const RAISONS: { valeur: RaisonNonFaite; libelle: string }[] = [
  { valeur: 'maladie', libelle: 'Malade' },
  { valeur: 'autre', libelle: 'Autre raison' },
];

export type Validation = {
  seanceId: string;
  date: string; // AAAA-MM-JJ, jour local
  faite: boolean;
  raison?: RaisonNonFaite; // seulement si pas faite
  ressenti?: Ressenti; // seulement si faite
  bienPassee?: boolean; // seulement si faite
  problemes?: readonly Probleme[]; // seulement si faite mais pas bien passée
};

export type Reponses = {
  faite?: boolean;
  raison?: RaisonNonFaite;
  ressenti?: Ressenti;
  bienPassee?: boolean;
  problemes?: readonly Probleme[];
};

// On peut valider quand toutes les questions utiles ont une réponse :
// - pas faite → pourquoi (rien d'autre : une séance non faite ne peut pas « bien se passer ») ;
// - faite → ressenti + bien passée ; si elle ne s'est pas bien passée → au moins un problème.
export function reponsesCompletes(r: Reponses): boolean {
  if (r.faite === undefined) return false;
  if (!r.faite) return r.raison !== undefined;
  if (r.ressenti === undefined || r.bienPassee === undefined) return false;
  return r.bienPassee || (r.problemes?.length ?? 0) > 0;
}

export function versValidation(seanceId: string, r: Reponses, maintenant: Date): Validation | undefined {
  if (!reponsesCompletes(r)) return undefined;
  const base = { seanceId, date: jourLocal(maintenant) };
  if (!r.faite) return { ...base, faite: false, raison: r.raison };
  return {
    ...base,
    faite: true,
    ressenti: r.ressenti,
    bienPassee: r.bienPassee,
    problemes: r.bienPassee ? undefined : r.problemes,
  };
}

// Coche ou décoche un problème dans la liste.
export function basculerProbleme(liste: readonly Probleme[] | undefined, probleme: Probleme): Probleme[] {
  const actuelle = liste ?? [];
  return actuelle.includes(probleme) ? actuelle.filter((p) => p !== probleme) : [...actuelle, probleme];
}

export function jourLocal(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  const jour = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mois}-${jour}`;
}

export type JourDeSemaine = { lettre: string; date: string; aujourdhui: boolean; faite: boolean };

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// Les 7 jours de la semaine en cours (lundi → dimanche), marqués « faite » seulement
// si une séance a réellement été validée comme faite ce jour-là.
export function semaineEnCours(maintenant: Date, validations: readonly Validation[]): JourDeSemaine[] {
  const decalageLundi = (maintenant.getDay() + 6) % 7;
  const aujourdhui = jourLocal(maintenant);
  return LETTRES.map((lettre, index) => {
    const jour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - decalageLundi + index);
    const date = jourLocal(jour);
    return {
      lettre,
      date,
      aujourdhui: date === aujourdhui,
      faite: validations.some((v) => v.faite && v.date === date),
    };
  });
}

export function seancesFaites(semaine: readonly JourDeSemaine[]): number {
  return semaine.filter((jour) => jour.faite).length;
}
