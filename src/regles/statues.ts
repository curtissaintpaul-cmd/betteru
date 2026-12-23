// Les statues : les succès de l'Équipe (maquette validée le 23/12). Fonctions pures, testées.
//
// Une statue gagnée ne se perd jamais. Elles récompensent la régularité, l'écoute et l'entraide autant que la force ;
// aucune ne pousse à s'entraîner un jour de repos ou malgré une gêne.
export const STATUES = [
  { cle: 'premier-pas', nom: 'Premier pas', comment: 'Ta première séance', but: 1 },
  { cle: 'premiere-foulee', nom: 'Première foulée', comment: 'Ta première course', but: 1 },
  { cle: 'semaine-pleine', nom: 'Semaine pleine', comment: 'Tout ton programme en une semaine', but: 1 },
  { cle: 'plus-lourd', nom: 'Plus lourd', comment: 'Un poids jamais soulevé', but: 1 },
  { cle: 'leve-tot', nom: 'Lève-tôt', comment: 'Une séance finie avant 8 h', but: 1 },
  { cle: 'solide', nom: 'Solide', comment: '2 séances par semaine, 4 semaines d’affilée', but: 4 },
  { cle: 'cinquante', nom: 'Cinquante', comment: '50 séances', but: 50 },
  { cle: 'ecoute', nom: 'À l’écoute', comment: 'La version légère, un jour sans', but: 1 },
  { cle: 'dix-bornes', nom: 'Dix bornes', comment: '10 km d’une traite', but: 10 },
  { cle: 'au-sommet', nom: 'Au sommet', comment: '10 records', but: 10 },
  { cle: 'supporter', nom: 'Supporter', comment: '20 mots envoyés', but: 20 },
  { cle: 'centenaire', nom: 'Centenaire', comment: '100 séances', but: 100 },
] as const;

export type StatueRegle = (typeof STATUES)[number];
export type CleStatue = StatueRegle['cle'];
export const statueDe = (cle: string): StatueRegle | undefined => STATUES.find((s) => s.cle === cle);

type Note = { seanceId: string; date: string; faite: boolean; noteeLe: string; type?: string; distanceKm?: number };
export type Faits = {
  notes: readonly Note[]; // toutes mes séances notées
  prevues: readonly { id: string; jour: string }[]; // celles du programme en cours qui se notent dans l'app
  records: number; // fois où un poids a dépassé tous les précédents (regles/progres.ts)
  mots: number; // envoyés à l'équipe
  ecoute: boolean; // aujourd'hui, un jour sans, la séance allégée est faite
};

const SEMAINE = 7 * 86_400_000;
const lundiDe = (jour: string): number => {
  const d = Date.parse(`${jour}T00:00:00Z`);
  return d - ((new Date(d).getUTCDay() + 6) % 7) * 86_400_000;
};

// Où j'en suis de chacune, plafonné à ce qu'il faut.
export function avancees({ notes, prevues, records, mots, ecoute }: Faits): Record<CleStatue, number> {
  const derniere = new Map<string, Note>(); // une note refaite remplace la première
  for (const n of notes) if (n.noteeLe >= (derniere.get(n.seanceId)?.noteeLe ?? '')) derniere.set(n.seanceId, n);
  const faites = [...derniere.values()].filter((n) => n.faite);

  const parSemaine = new Map<number, number>();
  for (const n of faites) parSemaine.set(lundiDe(n.date), (parSemaine.get(lundiDe(n.date)) ?? 0) + 1);
  // La plus longue suite de semaines à 2 séances ou plus.
  let solide = 0;
  for (const lundi of parSemaine.keys()) {
    let n = 0;
    while ((parSemaine.get(lundi - n * SEMAINE) ?? 0) >= 2) n++;
    solide = Math.max(solide, n);
  }

  // Une semaine du programme où tout est fait ; une semaine à une seule séance ne compte pas.
  const semaines = new Map<number, { prevues: number; faites: number }>();
  for (const p of prevues) {
    const s = semaines.get(lundiDe(p.jour)) ?? { prevues: 0, faites: 0 };
    semaines.set(lundiDe(p.jour), { prevues: s.prevues + 1, faites: s.faites + (derniere.get(p.id)?.faite ? 1 : 0) });
  }

  const heure = (n: Note) => new Date(n.noteeLe).getHours();
  const n: Record<CleStatue, number> = {
    'premier-pas': faites.length,
    'premiere-foulee': faites.filter((s) => s.type === 'Course').length,
    'semaine-pleine': [...semaines.values()].filter((s) => s.prevues >= 2 && s.faites === s.prevues).length,
    'plus-lourd': records,
    'leve-tot': faites.filter((s) => heure(s) >= 4 && heure(s) < 8).length,
    solide,
    cinquante: faites.length,
    ecoute: ecoute ? 1 : 0,
    'dix-bornes': Math.floor(Math.max(0, ...faites.map((s) => (s.type === 'Course' ? (s.distanceKm ?? 0) : 0)))),
    'au-sommet': records,
    supporter: mots,
    centenaire: faites.length,
  };
  for (const s of STATUES) n[s.cle] = Math.min(n[s.cle], s.but);
  return n;
}

// Celles qui viennent d'être gagnées, la plus rare en dernier.
export function aGagner(n: Record<CleStatue, number>, gagnees: readonly { cle: string }[]): CleStatue[] {
  return STATUES.filter((s) => n[s.cle] >= s.but && !gagnees.some((g) => g.cle === s.cle)).map((s) => s.cle);
}

// Sous une statue pas encore gagnée : « 22 sur 50 », « 8 km déjà », ou comment la gagner.
export function resteEnClair(s: StatueRegle, n: number): string {
  if (n === 0) return s.comment;
  return s.cle === 'dix-bornes' ? `${n} km déjà` : `${n} sur ${s.but}`;
}
