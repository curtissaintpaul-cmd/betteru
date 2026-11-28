// Le rappel du matin sur l'iPhone (PRD, section 10) : des notifications programmées localement,
// les jours d'open gym, à l'heure choisie. Elles passent par Expo Go (pas de serveur, rien
// d'envoyé ailleurs) et sont recalculées à chaque ouverture de l'app, à chaque programme reçu et à
// chaque changement de réglage : on efface tout ce qui était prévu, puis on reprogramme.
//
// L'autorisation est demandée une seule fois, la première fois qu'il y a un rappel à programmer.
// Refusée : rien n'est programmé, et la feuille Profil explique où la rétablir. Sur le web (banc
// d'essai), il n'y a pas de notification : seul le réglage existe.
import * as Notifications from 'expo-notifications';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { RAPPEL_PAR_DEFAUT, rappelsAPlanifier, reglageValide, type ReglageRappel } from '../regles/rappel';
import { useEtat } from './etat';
import { lireReglage, rangerReglage } from './poche';
import { useProgramme } from './programme';

export type Autorisation = 'inconnue' | 'accordee' | 'refusee' | 'indisponible';

type EtatRappel = {
  reglage: ReglageRappel;
  autorisation: Autorisation;
  prevus: number; // rappels programmés sur cet iPhone
  changer: (r: ReglageRappel) => Promise<void>;
};

const Contexte = createContext<EtatRappel | null>(null);
const NOTIFICATIONS = Platform.OS !== 'web';
let file: Promise<void> = Promise.resolve();

if (NOTIFICATIONS) {
  // App ouverte au moment du rappel : il s'affiche quand même, en bannière, sans son.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

async function autorisation(demander: boolean): Promise<Autorisation> {
  if (!NOTIFICATIONS) return 'indisponible';
  const actuelle = await Notifications.getPermissionsAsync();
  if (actuelle.granted) return 'accordee';
  if (!demander || actuelle.canAskAgain === false) return actuelle.canAskAgain === false ? 'refusee' : 'inconnue';
  const reponse = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
  return reponse.granted ? 'accordee' : 'refusee';
}

export function RappelProvider({ children }: { children: ReactNode }) {
  const { compte } = useEtat();
  const { programme } = useProgramme();
  const [gardee, setGardee] = useState<{ compte: string; reglage: ReglageRappel } | null>(null);
  const [etat, setEtat] = useState<{ autorisation: Autorisation; prevus: number }>({ autorisation: NOTIFICATIONS ? 'inconnue' : 'indisponible', prevus: 0 });
  const [ouverture, setOuverture] = useState(0); // change à chaque retour dans l'app

  useEffect(() => {
    if (!compte) return;
    let actif = true;
    lireReglage(`rappel|${compte}`)
      .then((texte) => {
        let reglage = RAPPEL_PAR_DEFAUT;
        try {
          const lu = texte ? (JSON.parse(texte) as unknown) : null;
          if (reglageValide(lu)) reglage = lu;
        } catch {
          // réglage illisible : celui par défaut
        }
        if (actif) setGardee({ compte, reglage });
      })
      .catch((erreur: unknown) => console.warn(`Réglage du rappel illisible : ${String(erreur)}`));
    return () => {
      actif = false;
    };
  }, [compte]);

  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (e) => {
      if (e === 'active') setOuverture((n) => n + 1);
    });
    return () => abonnement.remove();
  }, []);

  const reglage = gardee && gardee.compte === compte ? gardee.reglage : null;

  // Reprogrammer : tout effacer, puis les rappels des 14 prochains jours.
  useEffect(() => {
    if (!compte || !reglage || !NOTIFICATIONS) return;
    let actif = true;
    // Une reprogrammation à la fois : sinon deux passages se croisent (effacer pendant que l'autre programme).
    file = file.then(async () => {
      const rappels = rappelsAPlanifier(programme, new Date(), reglage);
      const permis = await autorisation(rappels.length > 0);
      await Notifications.cancelAllScheduledNotificationsAsync();
      let prevus = 0;
      if (permis === 'accordee') {
        for (const r of rappels) {
          await Notifications.scheduleNotificationAsync({
            content: { title: r.titre, body: r.corps, data: { seanceId: r.seanceId } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date },
          });
          prevus += 1;
        }
      }
      if (actif) setEtat({ autorisation: permis, prevus });
    }).catch((erreur: unknown) => console.warn(`Rappel du matin non programmé : ${String(erreur)}`));
    return () => {
      actif = false;
    };
  }, [compte, reglage, programme, ouverture]);

  const changer = useCallback(
    async (r: ReglageRappel) => {
      if (!compte) return;
      setGardee({ compte, reglage: r });
      await rangerReglage(`rappel|${compte}`, JSON.stringify(r));
    },
    [compte],
  );

  const valeur = useMemo<EtatRappel>(
    () => ({ reglage: reglage ?? RAPPEL_PAR_DEFAUT, autorisation: etat.autorisation, prevus: etat.prevus, changer }),
    [reglage, etat, changer],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useRappel(): EtatRappel {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useRappel() hors de RappelProvider');
  return valeur;
}
