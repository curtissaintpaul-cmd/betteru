// Barre d'onglets native d'iOS (verre liquide sur iOS 26).
// Un onglet n'apparaît que lorsqu'il fonctionne (PRD, P14) : Coach arrive en 1B, Semaine en marche 2…
import { NativeTabs } from 'expo-router/native-tabs';

import { THEME } from '../../apparence/themes';

export default function Onglets() {
  return (
    <NativeTabs tintColor={THEME.accent}>
      <NativeTabs.Trigger name="aujourdhui">
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="wb_sunny" />
        <NativeTabs.Trigger.Label>Aujourd’hui</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
