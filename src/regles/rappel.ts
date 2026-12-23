// Rappel du matin (PRD, section 10). Fonctions pures, testées.
//
// Une notification programmée sur l'iPhone, les jours d'open gym seulement (choix de Curtis,
// 28/11 ; chez un proche, les jours de course aussi), à l'heure choisie (7 h 30 par défaut). Elle dit
// la séance du jour et invite à noter sa forme (elle n'adapte que l'open gym). Les rappels sont recalculés à chaque ouverture de l'app : un programme changé, une heure
// changée ou un rappel coupé est pris en compte aussitôt. Rien les jours de repos, ni après la fin
// du programme : l'app n'invente pas de séance.
import type { Programme } from './programme';

export type ReglageRappel = { actif: boolean; heure: number; minute: number };

export const RAPPEL_PAR_DEFAUT: ReglageRappel = { actif: true, heure: 7, minute: 30 };
export const PAS_MINUTES = 15;
// iOS garde au plus 64 notifications programmées par app : 14 jours suffisent largement, l'app les
// recalcule à chaque ouverture.
export const HORIZON_JOURS = 14;

export type Rappel = { date: Date; titre: string; corps: string; seanceId: string };

const FORMAT_JOUR = /^(\d{4})-(\d{2})-(\d{2})$/;

// La date locale « AAAA-MM-JJ à HH:MM » (heure de l'iPhone).
export function momentLocal(jour: string, r: Pick<ReglageRappel, 'heure' | 'minute'>): Date | null {
  const m = jour.match(FORMAT_JOUR);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), r.heure, r.minute, 0, 0);
}

export function rappelsAPlanifier(programme: Programme | null, maintenant: Date, reglage: ReglageRappel): Rappel[] {
  if (!programme || !reglage.actif) return [];
  const limite = new Date(maintenant.getTime() + HORIZON_JOURS * 24 * 3600 * 1000);
  return programme.seances
    .filter((s) => s.nature === 'open-gym' || (s.nature === 'course' && programme.id.startsWith('base-'))) // recopié de seanceSuivie (les règles ne s'importent que des types)
    .map((s) => ({ s, date: momentLocal(s.jour, reglage) }))
    .filter((x): x is { s: (typeof programme.seances)[number]; date: Date } => x.date !== null && x.date > maintenant && x.date <= limite)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map(({ s, date }) => ({
      date,
      seanceId: s.id,
      titre: `Aujourd’hui : ${s.titre}`,
      corps: [s.duree_min ? `${s.duree_min} min` : null, s.nature === 'open-gym' ? 'Note ta forme du jour pour adapter la séance.' : 'Le détail est dans l’app.'].filter(Boolean).join(' · '),
    }));
}

// « 7 h 30 », « 12 h » ; −/+ par quart d'heure, de 5 h à 22 h.
export function heureEnClair(r: Pick<ReglageRappel, 'heure' | 'minute'>): string {
  return r.minute === 0 ? `${r.heure} h` : `${r.heure} h ${String(r.minute).padStart(2, '0')}`;
}

export function decaler(r: ReglageRappel, pas: number): ReglageRappel {
  const total = Math.min(22 * 60, Math.max(5 * 60, r.heure * 60 + r.minute + pas));
  return { ...r, heure: Math.floor(total / 60), minute: total % 60 };
}

export function reglageValide(v: unknown): v is ReglageRappel {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Partial<ReglageRappel>;
  return (
    typeof r.actif === 'boolean' &&
    Number.isInteger(r.heure) && (r.heure as number) >= 0 && (r.heure as number) <= 23 &&
    Number.isInteger(r.minute) && (r.minute as number) >= 0 && (r.minute as number) <= 59
  );
}
