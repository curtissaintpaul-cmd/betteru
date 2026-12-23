// Dans l'app iPhone, iOS garde les onglets quittés en mémoire : rien à régler. Pour un navigateur, voir onglets.web.tsx.
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

export const REGLAGE_ONGLETS: Pick<ComponentProps<typeof Tabs>, 'detachInactiveScreens' | 'screenLayout'> = {};
export const useOngletsPrets = (): boolean => false;
