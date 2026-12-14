// Les notifications du Duo sur l'iPhone (marche 3, retour de Curtis du 01/12 : « sans notif, on
// l'oublie vite »). C'est le casier qui envoie (supabase/migrations/…_notifications_duo.sql) ; ici :
//
//   1. donner au casier l'adresse de notification de CET iPhone, pour le profil connecté
//      (à chaque connexion, et à chaque retour dans l'app tant que ça n'a pas marché) ;
//   2. toucher une notification ouvre l'onglet Duo ;
//   3. une notification reçue app ouverte relit le Duo tout de suite (sans attendre la relecture).
//
// L'adresse vient d'Expo et demande l'identifiant du projet Expo (app.json › extra.eas.projectId).
// Sans lui, ou sans autorisation, ou sur le web (banc d'essai) : rien, l'app marche comme avant.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { adresseValide, ecranDeNotification } from '../regles/notifications';
import { useDuo } from './duo';
import { useEnsemble } from './ensemble';
import { useEtat } from './etat';
import { supabase } from './supabase';

const NOTIFICATIONS = Platform.OS !== 'web';
let derniereOuverte: string | null = null; // une notification touchée n'ouvre le Duo qu'une fois

function identifiantDuProjet(): string | null {
  const eas: unknown = Constants.expoConfig?.extra?.eas;
  const id = typeof eas === 'object' && eas !== null ? (eas as { projectId?: unknown }).projectId : undefined;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

async function inscrireAdresse(): Promise<boolean> {
  const projet = identifiantDuProjet();
  if (!projet) {
    console.warn('Notifications du Duo : identifiant du projet Expo absent de app.json, adresse non inscrite.');
    return true; // inutile de réessayer avant le prochain lancement
  }
  let permis = await Notifications.getPermissionsAsync();
  if (!permis.granted && permis.canAskAgain) {
    permis = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
  }
  if (!permis.granted) return true; // refusé : la feuille Profil explique où le rétablir
  const { data: jeton } = await Notifications.getExpoPushTokenAsync({ projectId: projet });
  if (!adresseValide(jeton)) throw new Error('adresse de notification inattendue');
  const { error } = await supabase.rpc('enregistrer_adresse_notification', { jeton });
  if (error) throw new Error(error.message);
  return true;
}

function ouvrir(reponse: Notifications.NotificationResponse | null): void {
  if (!reponse || reponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const id = reponse.notification.request.identifier;
  if (id === derniereOuverte) return;
  derniereOuverte = id;
  const ecran = ecranDeNotification(reponse.notification.request.content.data);
  if (ecran) router.navigate(ecran);
}

// À placer sous la barre d'onglets : il faut être connecté, et le Duo chargé.
export function useNotificationsDuo(): void {
  const { compte, profil } = useEtat();
  const { actualiser: actualiserDuo } = useDuo();
  const { actualiser: actualiserEnsemble } = useEnsemble();
  const actualiser = useCallback(async () => {
    await Promise.all([actualiserDuo(), actualiserEnsemble()]);
  }, [actualiserDuo, actualiserEnsemble]);
  const inscrit = useRef<string | null>(null); // profil dont l'adresse est inscrite
  const relire = useRef(actualiser); // la dernière version, sans réabonner les écoutes à chaque rendu
  useEffect(() => {
    relire.current = actualiser;
  }, [actualiser]);

  useEffect(() => {
    if (!compte || !profil || !NOTIFICATIONS) return; // le Duo seulement : un proche n'en a pas encore
    let actif = true;
    const essayer = () => {
      if (inscrit.current === compte) return;
      inscrireAdresse()
        .then((fini) => {
          if (fini && actif) inscrit.current = compte;
        })
        .catch((erreur: unknown) => console.warn(`Adresse de notification non inscrite (nouvel essai au retour dans l'app) : ${String(erreur)}`));
    };
    essayer();
    const abonnement = AppState.addEventListener('change', (e) => {
      if (e === 'active') essayer();
    });
    return () => {
      actif = false;
      abonnement.remove();
    };
  }, [compte, profil]);

  useEffect(() => {
    if (!NOTIFICATIONS) return;
    // App fermée : la notification touchée l'a lancée ; app en arrière-plan : elle arrive par l'écoute.
    Notifications.getLastNotificationResponseAsync()
      .then(ouvrir)
      .catch((erreur: unknown) => console.warn(`Notification touchée illisible : ${String(erreur)}`));
    const touchee = Notifications.addNotificationResponseReceivedListener(ouvrir);
    const recue = Notifications.addNotificationReceivedListener((n) => {
      if (ecranDeNotification(n.request.content.data)) void relire.current();
    });
    return () => {
      touchee.remove();
      recue.remove();
    };
  }, []);
}
