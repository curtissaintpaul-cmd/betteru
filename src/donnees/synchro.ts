// La file d'envoi : vide la poche de l'iPhone vers le casier dès qu'il y a du réseau.
//
// - Envoyer deux fois la même validation ne crée pas de doublon (« on conflict do nothing » sur
//   l'identifiant créé par l'iPhone) et n'écrase jamais ce qui est déjà au casier.
// - Sans réseau, on s'arrête net et on réessaiera plus tard : rien n'est perdu, tout reste dans la poche.
// - Le propriétaire est écrit en toutes lettres : si un autre profil s'est connecté entre-temps sur
//   cet iPhone, la base refuse l'envoi (elle n'accepte que le compte connecté) et la ligne attend
//   que son propriétaire revienne. Jamais une séance de l'un n'est rangée chez l'autre.
// - Au passage, on rapatrie ses propres séances déjà au casier (un autre iPhone, une réinstallation).
import { depuisLigneSeance, versLigneDuo, versLigneSeance, type LigneSeance } from '../regles/partage';
import type { FormeDuJour } from '../regles/forme';
import { cocherDeplacementEnvoye, cocherEncouragementEnvoye, cocherEnvoi, cocherFormeEnvoyee, fileDEnvoi, formesAEnvoyer, lireDeplacements, lireEncouragements, noterErreur, ranger } from './poche';
import { supabase } from './supabase';

export type Bilan = { envoyes: number; restants: number; horsLigne: boolean };

// Une erreur sans code de la base = la requête n'est jamais arrivée (pas de réseau, casier en pause).
function horsLigne(erreur: { code?: string; message: string }): boolean {
  return !erreur.code || /fetch|network/i.test(erreur.message);
}

let enCours: { proprietaire: string; promesse: Promise<Bilan> } | undefined;

// Une seule synchronisation à la fois : un deuxième appel pour le même compte reçoit la même
// réponse ; pour l'autre compte, il attend que la première soit finie.
export function synchroniser(proprietaire: string): Promise<Bilan> {
  if (enCours?.proprietaire === proprietaire) return enCours.promesse;
  const avant = enCours?.promesse.catch(() => undefined) ?? Promise.resolve();
  const promesse: Promise<Bilan> = avant
    .then(() => vider(proprietaire))
    .finally(() => {
      if (enCours?.promesse === promesse) enCours = undefined;
    });
  enCours = { proprietaire, promesse };
  return promesse;
}

// La forme du jour telle qu'elle part au casier (table privée « formes_du_jour »).
function versLigneForme(f: FormeDuJour, proprietaire: string) {
  return {
    id: f.id,
    proprietaire,
    jour: f.jour,
    energie: f.energie,
    fatigue: f.fatigue,
    recuperation: f.recuperation,
    gene: f.gene,
    zone: f.zone,
    temps_min: f.temps,
    notee_le: f.noteeLe,
  };
}

async function vider(proprietaire: string): Promise<Bilan> {
  // D'abord les formes du jour (privées, jamais dans la vitrine).
  for (const forme of await formesAEnvoyer(proprietaire)) {
    const { error } = await supabase
      .from('formes_du_jour')
      .upsert(versLigneForme(forme, proprietaire), { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      if (horsLigne(error)) return { envoyes: 0, restants: await compter(proprietaire), horsLigne: true };
      console.warn(`Forme du jour ${forme.id} refusée par le casier : ${error.message}`);
      continue;
    }
    await cocherFormeEnvoyee(forme.id);
  }

  // Puis les open gym déplacés (privés : l'autre profil ne voit jamais le programme).
  for (const d of await lireDeplacements(proprietaire, true)) {
    const { error } = await supabase
      .from('deplacements')
      .upsert({ id: d.id, proprietaire, seance_id: d.seanceId, vers: d.vers, note_le: d.noteLe }, { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      if (horsLigne(error)) return { envoyes: 0, restants: await compter(proprietaire), horsLigne: true };
      console.warn(`Déplacement ${d.id} refusé par le casier : ${error.message}`);
      continue;
    }
    await cocherDeplacementEnvoye(d.id);
  }

  // Les encouragements écrits sur cet iPhone (Duo). Seulement ceux signés par le compte connecté :
  // la base refuserait de toute façon un message au nom de l'autre.
  for (const e of await lireEncouragements(proprietaire, true)) {
    if (e.de !== proprietaire) continue;
    const { error } = await supabase
      .from('encouragements')
      .upsert({ id: e.id, de: proprietaire, pour: e.pour, texte: e.texte, envoye_le: e.envoyeLe }, { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      if (horsLigne(error)) return { envoyes: 0, restants: await compter(proprietaire), horsLigne: true };
      console.warn(`Encouragement ${e.id} refusé par le casier : ${error.message}`);
      continue;
    }
    await cocherEncouragementEnvoye(e.id);
  }

  const file = await fileDEnvoi(proprietaire);
  let envoyes = 0;

  for (const element of file) {
    if (!element.seanceEnvoyee) {
      const { error } = await supabase
        .from('seances_faites')
        .upsert({ ...versLigneSeance(element), proprietaire }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) {
        if (horsLigne(error)) return { envoyes, restants: await compter(proprietaire), horsLigne: true };
        await noterErreur(element.id, `séance : ${error.message}`);
        console.warn(`Séance ${element.id} refusée par le casier : ${error.message}`);
        continue; // la vitrine attend que la séance privée soit acceptée
      }
      await cocherEnvoi(element.id, 'seance');
    }
    if (!element.duoEnvoye) {
      const { error } = await supabase
        .from('duo')
        .upsert({ ...versLigneDuo(element), proprietaire }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) {
        if (horsLigne(error)) return { envoyes, restants: await compter(proprietaire), horsLigne: true };
        await noterErreur(element.id, `vitrine : ${error.message}`);
        console.warn(`Vitrine ${element.id} refusée par le casier : ${error.message}`);
        continue;
      }
      await cocherEnvoi(element.id, 'duo');
    }
    envoyes += 1;
  }

  const rapatriement = await rapatrier(proprietaire);
  return { envoyes, restants: await compter(proprietaire), horsLigne: !rapatriement };
}

// Ses propres séances des 60 derniers jours, au cas où cet iPhone ne les aurait pas.
// La base ne renvoie de toute façon que celles du compte connecté.
async function rapatrier(proprietaire: string): Promise<boolean> {
  const depuis = new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('seances_faites')
    .select('id, seance_id, jour, faite, raison, ressenti, bien_passee, problemes, notee_le, charges, duree_min, distance_km, notes')
    .eq('proprietaire', proprietaire) // si un autre profil est connecté : rien (la base le garantit aussi)
    .gte('jour', depuis);
  if (error) {
    if (!horsLigne(error)) console.warn(`Rapatriement impossible : ${error.message}`);
    return false;
  }
  for (const ligne of data as LigneSeance[]) await ranger(proprietaire, depuisLigneSeance(ligne), true);
  return true;
}

async function compter(proprietaire: string): Promise<number> {
  return (await fileDEnvoi(proprietaire)).length;
}
