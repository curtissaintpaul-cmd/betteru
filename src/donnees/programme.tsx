// Le programme de 4 semaines sur l'iPhone (PRD, sections 3.1 et 13).
//
// - Il vient du casier commun, où la préparation hebdomadaire le range depuis le Mac. Chacun ne
//   reçoit que le sien (règle de la base).
// - Il est gardé dans la poche de l'iPhone, par profil : à la salle sans réseau, la séance du jour
//   s'ouvre quand même.
// - À la connexion et à chaque retour dans l'app, on relit au casier le dernier programme et ses
//   séances (envoyé en avance, il attend son lundi : la semaine en cours reste) ; la poche et l'écran ne changent que si quelque chose a changé.
// - Les open gym déplacés (écran Semaine) sont appliqués ici : tout le reste de l'app (Aujourd'hui,
//   forme du jour, rappel du matin) voit l'open gym à son nouveau jour, sans rien savoir du reste.
// - De même pour « On y va ensemble » : quand la séance à plusieurs a lieu aujourd'hui et que j'y
//   vais, l'open gym remplacé prend le contenu de ma séance commune (même identifiant, même jour).
// - Les objectifs de course (privés) sont relus en même temps et gardés dans la poche : la carte
//   d'objectif de l'onglet Semaine s'affiche aussi sans réseau. Sans objectif, rien ne s'affiche.
// - Le programme de base choisi à l'accueil (lot 0, table programme_choisi) passe devant le
//   programme préparé tant qu'il est plus récent : ses 4 semaines à venir sont fabriquées ici
//   (src/regles/base.ts) à partir de programme_de_base(), qui ne donne que la version du profil.
// - Les cours réservés et les séances ajoutées soi-même (table cours_reserves) y entrent ; les cours
//   du reste de l'équipe sont relus pour les montrer dans Semaine. En ligne seulement :
//   le programme refait est gardé dans la poche, la liste du groupe non.
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { avecSeancesAjoutees, debutDe, programmeDeBase, programmeDepuisLeDebut, varianteDe, type ChoixDeBase, type CoursReserve, type ProgrammeDeBase } from '../regles/base';
import { kettlebellEnEntier } from '../regles/bibliotheque';
import { objectifDuCasier, type ObjectifCourse } from '../regles/course';
import { appliquerEnsemble } from '../regles/ensemble';
import type { Niveau } from '../regles/modele';
import { appliquerDeplacements, deplacementValide, enchainer, programmeValide, type Deplacement, type Programme, type SeancePrevue } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { useEnsemble } from './ensemble';
import { useEtat } from './etat';
import { lireDeplacements, lireProgramme, lireReglage, rangerDeplacement, rangerProgramme, rangerReglage } from './poche';
import { supabase } from './supabase';
import { synchroniser } from './synchro';

export type EtatProgramme = {
  statut: 'chargement' | 'pret' | 'aucun' | 'indisponible'; // aucun = le casier n'en a pas encore
  programme: Programme | null; // déplacements appliqués
  recuLe: string | null;
  objectifs: ObjectifCourse[]; // mes courses visées, passées comprises (l'écran filtre)
  actualiser: () => Promise<boolean>;
  deplacer: (seanceId: string, vers: string) => Promise<void>;
  // Fin de l'accueil : jours 0 = lundi … 6 = dimanche ; objectif de l'accueil (Route : 5k, 10k…).
  // Coureurs : jourLong (0 = lundi, null = peu importe) et piste, tels que l'accueil les donne.
  choisirProgrammeDeBase: (choix: { cle: string; objectif?: string; niveau: Niveau; jours: number[]; jourLong?: number | null; piste?: boolean }) => Promise<void>;
  coursDuGroupe: CoursDuGroupe[];
  // Erreur levée si le casier refuse (pas de réseau…) : l'écran l'affiche.
  noterCours: (cours: { jour: string; heure: string; type: string; chaque_semaine: boolean }) => Promise<void>;
  // jour : la date touchée ; toutes : ce cours et les suivants (sinon cette semaine seulement).
  enleverCours: (cours: { id: string; chaque_semaine: boolean }, jour: string, toutes: boolean) => Promise<void>;
};

export type CoursDuGroupe = Omit<CoursReserve, 'id' | 'note_jour'> & { prenom: string };

const Contexte = createContext<EtatProgramme | null>(null);

type Gardee = { proprietaire: string; programme: Programme | null; recuLe: string };

async function seancesDe(programmeId: string): Promise<SeancePrevue[]> {
  const { data, error } = await supabase
    .from('seances_prevues')
    .select('id, jour, nature, titre, objectif, duree_min, difficulte, cle, blocs, sortie, bureau')
    .eq('programme', programmeId)
    .order('jour');
  if (error) throw new Error(error.message);
  return kettlebellEnEntier((data ?? []) as SeancePrevue[]);
}

async function dernierProgramme(): Promise<{ prepare_le: string; complet: () => Promise<Programme> } | null> {
  const { data, error } = await supabase.from('programmes').select('id, du, au, prepare_le, resume').order('prepare_le', { ascending: false }).limit(8);
  if (error) throw new Error(error.message);
  const entetes = (data ?? []) as Omit<Programme, 'seances'>[];
  if (!entetes.length) return null;
  const aujourdhui = jourLocal(new Date());
  const entier = async (p: Omit<Programme, 'seances'>): Promise<Programme> => ({ ...p, seances: await seancesDe(p.id) });
  const [dernier] = entetes;
  const enCours = dernier.du > aujourdhui ? entetes.find((p) => p.du <= aujourdhui) : undefined;
  return { prepare_le: dernier.prepare_le, complet: async () => (enCours ? enchainer(await entier(enCours), await entier(dernier), aujourdhui) : entier(dernier)) };
}

// Le programme de base choisi, s'il est plus récent que le programme préparé (`apres`).
async function mesCours(): Promise<CoursReserve[]> {
  const { data, error } = await supabase.from('cours_reserves').select('id, jour, heure, type, chaque_semaine, sauf, fin, note_le').limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []).map((l) => ({
    id: l.id as string, jour: l.jour as string, heure: (l.heure as string).slice(0, 5), type: l.type as string, chaque_semaine: l.chaque_semaine as boolean,
    sauf: (l.sauf as string[] | null) ?? [], fin: (l.fin as string | null) ?? null, note_jour: jourLocal(new Date(l.note_le as string)),
  }));
}

async function coursDuGroupe(): Promise<CoursDuGroupe[]> {
  const { data, error } = await supabase.rpc('cours_du_groupe');
  if (error) throw new Error(error.message);
  return ((data ?? []) as CoursDuGroupe[]).map((c) => ({ ...c, heure: c.heure.slice(0, 5), sauf: c.sauf ?? [] }));
}

// entier : depuis la semaine 1 (Progrès), sinon les 4 semaines à venir.
export async function programmeDeBaseChoisi(apres: string | null, entier = false): Promise<Programme | null> {
  const choix = await supabase.from('programme_choisi').select('cle, variante, niveau, jours, debut, choisi_le, jour_long, piste').maybeSingle();
  if (choix.error) throw new Error(choix.error.message);
  const c = choix.data as ChoixDeBase | null;
  if (!c || (apres && Date.parse(c.choisi_le) < Date.parse(apres))) return null;
  const { data, error } = await supabase.rpc('programme_de_base', { p_cle: c.cle, p_niveau: c.niveau });
  if (error) throw new Error(error.message);
  const fabriquer = entier ? programmeDepuisLeDebut : programmeDeBase;
  return data ? fabriquer(data as ProgrammeDeBase, { ...c, choisi_jour: jourLocal(new Date(c.choisi_le)) }, jourLocal(new Date()), await mesCours()) : null;
}

const cleObjectifs = (proprietaire: string) => `objectifs-course|${proprietaire}`;

async function mesObjectifs(): Promise<ObjectifCourse[]> {
  const { data, error } = await supabase.from('objectifs_course').select('id, nom, lieu, du, au, distance_km, but, depuis').order('du').limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((l) => objectifDuCasier(l)).filter((o): o is ObjectifCourse => o !== null);
}

function lireObjectifsGardes(texte: string | null): ObjectifCourse[] {
  if (!texte) return [];
  try {
    const brut = JSON.parse(texte) as unknown;
    return Array.isArray(brut) ? brut.map((o) => objectifDuCasier(o as Record<string, unknown>)).filter((o): o is ObjectifCourse => o !== null) : [];
  } catch {
    return [];
  }
}

// Ses propres déplacements déjà au casier (autre iPhone, réinstallation) : rapatriés dans la poche.
async function rapatrierDeplacements(proprietaire: string): Promise<void> {
  const { data, error } = await supabase.from('deplacements').select('id, seance_id, vers, note_le').order('note_le').limit(500);
  if (error) throw new Error(error.message);
  for (const l of data ?? []) {
    const d = { id: l.id as string, seanceId: l.seance_id as string, vers: l.vers as string, noteLe: l.note_le as string };
    if (deplacementValide(d)) await rangerDeplacement(proprietaire, d, true);
  }
}

function lireContenu(texte: string): Programme | null | undefined {
  try {
    const brut = JSON.parse(texte) as unknown;
    if (brut === null) return null; // « pas de programme » est aussi une réponse gardée
    return programmeValide(brut) ? brut : undefined;
  } catch {
    return undefined;
  }
}

export function ProgrammeProvider({ children }: { children: ReactNode }) {
  const { compte } = useEtat();
  const ensemble = useEnsemble();
  const [gardee, setGardee] = useState<Gardee | null>(null);
  const [cherche, setCherche] = useState<string | null>(null);
  const [deplacements, setDeplacements] = useState<{ proprietaire: string; liste: Deplacement[] } | null>(null);
  const [objectifs, setObjectifs] = useState<{ proprietaire: string; liste: ObjectifCourse[] } | null>(null);
  const [groupe, setGroupe] = useState<{ proprietaire: string; liste: CoursDuGroupe[] } | null>(null);
  const compteActuel = useRef(compte);
  const contenuGarde = useRef<{ proprietaire: string; contenu: string } | null>(null);
  const enCours = useRef(false);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  const rafraichir = useCallback(async (proprietaire: string): Promise<boolean> => {
    if (enCours.current) return false;
    enCours.current = true;
    try {
      const entete = await dernierProgramme();
      const base = await programmeDeBaseChoisi(entete?.prepare_le ?? null);
      // On relit toujours les séances (28 lignes au plus) : un programme corrigé en gardant le même
      // identifiant (difficultés ajoutées le 28/11, correction en cours de semaine) arrive aussi.
      const programme = base ?? (entete ? avecSeancesAjoutees(await entete.complet(), await mesCours()) : null);
      if (compteActuel.current !== proprietaire) return false; // changement de profil entre-temps
      const cours = await coursDuGroupe().catch((erreur: unknown) => (console.warn(`Cours de l'équipe non relus : ${String(erreur)}`), null));
      if (cours && compteActuel.current === proprietaire) setGroupe({ proprietaire, liste: cours });
      const contenu = JSON.stringify(programme);
      await rapatrierDeplacements(proprietaire).catch((erreur: unknown) => console.warn(`Déplacements non relus : ${String(erreur)}`));
      if (compteActuel.current === proprietaire) setDeplacements({ proprietaire, liste: await lireDeplacements(proprietaire) });
      try {
        const liste = await mesObjectifs();
        await rangerReglage(cleObjectifs(proprietaire), JSON.stringify(liste));
        if (compteActuel.current === proprietaire) setObjectifs({ proprietaire, liste });
      } catch (erreur) {
        console.warn(`Objectifs de course non relus : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      }
      if (contenuGarde.current?.proprietaire === proprietaire && contenuGarde.current.contenu === contenu) return true; // rien de neuf
      const maintenant = new Date().toISOString();
      await rangerProgramme(proprietaire, contenu, maintenant);
      contenuGarde.current = { proprietaire, contenu };
      setGardee({ proprietaire, programme, recuLe: maintenant });
      return true;
    } catch (erreur) {
      // Pas de réseau ou casier en pause : on garde la version de la poche.
      console.warn(`Programme non rafraîchi : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      return false;
    } finally {
      enCours.current = false;
    }
  }, []);

  useEffect(() => {
    if (!compte) return;
    let actif = true;
    (async () => {
      try {
        const liste = await lireDeplacements(compte);
        if (actif) setDeplacements({ proprietaire: compte, liste });
        const gardes = lireObjectifsGardes(await lireReglage(cleObjectifs(compte)));
        if (actif) setObjectifs({ proprietaire: compte, liste: gardes });
        const ligne = await lireProgramme(compte);
        const programme = ligne ? lireContenu(ligne.contenu) : undefined;
        if (actif && ligne && programme !== undefined) {
          contenuGarde.current = { proprietaire: compte, contenu: ligne.contenu };
          setGardee({ proprietaire: compte, programme, recuLe: ligne.recueLe });
        }
      } catch (erreur) {
        console.warn(`Programme de l'iPhone illisible : ${String(erreur)}`);
      }
      await rafraichir(compte);
      if (actif) setCherche(compte);
    })();
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') void rafraichir(compte);
    });
    return () => {
      actif = false;
      abonnement.remove();
    };
  }, [compte, rafraichir]);

  // Déplacer : rangé dans la poche d'abord (marche sans réseau), puis envoyé au casier.
  const deplacer = useCallback(
    async (seanceId: string, vers: string) => {
      if (!compte) return;
      const d: Deplacement = { id: Crypto.randomUUID(), seanceId, vers, noteLe: new Date().toISOString() };
      await rangerDeplacement(compte, d);
      setDeplacements((avant) => ({ proprietaire: compte, liste: [...(avant?.proprietaire === compte ? avant.liste : []), d] }));
      synchroniser(compte).catch((erreur: unknown) => console.warn(`Déplacement non envoyé : ${String(erreur)}`));
    },
    [compte],
  );

  // Commence cette semaine s'il y reste un jour d'entraînement : la séance du jour est là dès la fin de l'accueil.
  const choisirProgrammeDeBase = useCallback<EtatProgramme['choisirProgrammeDeBase']>(
    async ({ cle, objectif, niveau, jours, jourLong, piste }) => {
      if (!compte) throw new Error('Aucun compte connecté : le programme n’est pas enregistré.');
      const ligne = { proprietaire: compte, cle, variante: varianteDe(cle, objectif), niveau, jours, jour_long: jourLong ?? null, piste: piste ?? false, debut: debutDe(jours, jourLocal(new Date())), choisi_le: new Date().toISOString() };
      const { error } = await supabase.from('programme_choisi').upsert(ligne);
      if (error) throw new Error(error.message);
      await rafraichir(compte);
    },
    [compte, rafraichir],
  );

  // Après une note : si une relecture est déjà partie, elle est partie sans elle. On attend sa fin, puis on relit.
  const relire = useCallback(
    async (proprietaire: string) => {
      while (enCours.current) await new Promise((suite) => setTimeout(suite, 100));
      await rafraichir(proprietaire);
    },
    [rafraichir],
  );

  const noterCours = useCallback<EtatProgramme['noterCours']>(
    async (cours) => {
      if (!compte) throw new Error('Aucun compte connecté.');
      const { error } = await supabase.from('cours_reserves').insert({ id: Crypto.randomUUID(), ...cours, note_le: new Date().toISOString() });
      if (error) throw new Error(error.message);
      await relire(compte);
    },
    [compte, relire],
  );

  // Un cours unique s'efface ; un cours de chaque semaine s'arrête à ce jour, ou saute cette semaine.
  const enleverCours = useCallback<EtatProgramme['enleverCours']>(
    async (cours, jour, toutes) => {
      if (!compte) throw new Error('Aucun compte connecté.');
      let reponse;
      if (!cours.chaque_semaine) reponse = await supabase.from('cours_reserves').delete().eq('id', cours.id);
      else if (toutes) reponse = await supabase.from('cours_reserves').update({ fin: jour }).eq('id', cours.id);
      else {
        const lu = await supabase.from('cours_reserves').select('sauf').eq('id', cours.id).single();
        if (lu.error) throw new Error(lu.error.message);
        reponse = await supabase.from('cours_reserves').update({ sauf: [...((lu.data.sauf as string[] | null) ?? []), jour] }).eq('id', cours.id);
      }
      if (reponse.error) throw new Error(reponse.error.message);
      await relire(compte);
    },
    [compte, relire],
  );

  const valeur = useMemo<EtatProgramme>(() => {
    const aMoi = gardee && gardee.proprietaire === compte ? gardee : null;
    const mesDeplacements = deplacements?.proprietaire === compte ? deplacements.liste : [];
    return {
      statut: aMoi ? (aMoi.programme ? 'pret' : 'aucun') : cherche === compte ? 'indisponible' : 'chargement',
      programme: aMoi?.programme
        ? appliquerEnsemble(appliquerDeplacements(aMoi.programme, mesDeplacements), ensemble.etat, ensemble.aujourdhui)
        : null,
      recuLe: aMoi?.recuLe ?? null,
      objectifs: objectifs?.proprietaire === compte ? objectifs.liste : [],
      actualiser: () => (compte ? rafraichir(compte) : Promise.resolve(false)),
      deplacer,
      choisirProgrammeDeBase,
      coursDuGroupe: groupe?.proprietaire === compte ? groupe.liste : [],
      noterCours,
      enleverCours,
    };
  }, [gardee, compte, cherche, rafraichir, deplacements, deplacer, choisirProgrammeDeBase, noterCours, enleverCours, groupe, ensemble.etat, ensemble.aujourdhui, objectifs]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useProgramme(): EtatProgramme {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useProgramme doit être utilisé sous ProgrammeProvider');
  return valeur;
}
