// Snack d'ESSAI : vérifie que Snack sait faire tourner la navigation de BetterU
// (Expo Router, barre d'onglets native, zoom d'une carte, feuille qui monte du bas, Reanimated).
// Aucun code de BetterU, aucune photo, aucun prénom : uniquement des écrans de test neutres.
// Usage : node scripts/tester-navigation-snack.mjs   (après `npx expo login`)

import { Snack } from 'snack-sdk';

import { arreter, dependancesExactes, lireSessionExpo, televerser, verifierSnack, versionDuSdk } from './snack-commun.mjs';

const code = (texte) => ({ type: 'CODE', contents: texte.trim() + '\n' });

const files = {
  // Snack reconnaît une app Expo Router à cette ligne, et lit les écrans dans le dossier app/.
  'App.js': code(`import 'expo-router/entry';`),

  'app/_layout.tsx': code(`
import { Stack } from 'expo-router';

export default function Racine() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#8A8B8D' } }}>
      <Stack.Screen name="(onglets)" />
      <Stack.Screen name="detail" />
      <Stack.Screen name="feuille" options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true }} />
    </Stack>
  );
}
`),

  // Snack n'a pas la barre d'onglets native (essai du 27/11) : onglets « JavaScript » d'Expo Router,
  // avec une barre dessinée par nous en vrai verre liquide d'Apple (expo-glass-effect).
  'app/(onglets)/_layout.tsx': code(`
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

function BarreEnVerre({ state, navigation }: any) {
  const verre = isLiquidGlassAvailable();
  const Fond: any = verre ? GlassView : View;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 34, alignItems: 'center' }}>
      <Fond
        isInteractive
        style={{ flexDirection: 'row', borderRadius: 32, paddingHorizontal: 28, paddingVertical: 14, backgroundColor: verre ? undefined : 'rgba(255,255,255,0.8)' }}
      >
        {state.routes.map((route: any, index: number) => (
          <Pressable key={route.key} onPress={() => navigation.navigate(route.name)}>
            <Text style={{ fontSize: 15, fontWeight: state.index === index ? '800' : '500' }}>
              Test 1 · {verre ? 'verre liquide' : 'verre simple'}
            </Text>
          </Pressable>
        ))}
      </Fond>
    </View>
  );
}

export default function Onglets() {
  return (
    <Tabs tabBar={(props) => <BarreEnVerre {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="index" />
    </Tabs>
  );
}
`),

  'app/(onglets)/index.tsx': code(`
import { useFonts } from 'expo-font';
import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

export default function Accueil() {
  const [policeChargee] = useFonts({ 'Aileron-Heavy': require('../../assets/polices/Aileron-Heavy.otf') });
  return (
    <View style={{ flex: 1, padding: 24, paddingTop: 90, gap: 16 }}>
      <Animated.Text entering={FadeInDown.duration(400)} style={{ fontSize: 28, fontWeight: '800' }}>
        Test 1 : onglets OK
      </Animated.Text>
      <Link href="/detail" asChild>
        <Pressable>
          <Link.AppleZoom>
            <View collapsable={false} style={{ backgroundColor: '#fff', borderRadius: 24, padding: 24 }}>
              <Text style={{ fontSize: 20, fontWeight: '700' }}>Touche-moi (test 2 : zoom)</Text>
            </View>
          </Link.AppleZoom>
        </Pressable>
      </Link>
      <Link href="/feuille" asChild>
        <Pressable style={{ backgroundColor: '#0C0D10', borderRadius: 18, padding: 18 }}>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center' }}>Test 3 : feuille</Text>
        </Pressable>
      </Link>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#0C0D10" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M5 12l5 5l10 -10" />
        </Svg>
        <Text style={{ fontSize: 17 }}>Test 4 : coche dessinée</Text>
      </View>
      <Text style={{ fontSize: 30, fontFamily: policeChargee ? 'Aileron-Heavy' : undefined }}>
        {policeChargee ? 'Test 5 : Aileron OK' : 'Test 5 : police en attente…'}
      </Text>
    </View>
  );
}
`),

  'app/detail.tsx': code(`
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

export default function Detail() {
  return (
    <View style={{ flex: 1, padding: 24, paddingTop: 90, backgroundColor: '#EEF0F3' }}>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>Test 2 : zoom OK</Text>
      <Pressable onPress={() => router.back()} style={{ marginTop: 24 }}>
        <Text style={{ fontSize: 17 }}>Revenir</Text>
      </Pressable>
    </View>
  );
}
`),

  'app/feuille.tsx': code(`
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

export default function Feuille() {
  return (
    <View style={{ padding: 24, paddingBottom: 48 }}>
      <Text style={{ fontSize: 24, fontWeight: '800' }}>Test 3 : feuille OK</Text>
      <Pressable onPress={() => router.back()} style={{ marginTop: 20 }}>
        <Text style={{ fontSize: 17 }}>Fermer</Text>
      </Pressable>
    </View>
  );
}
`),
};

// Mêmes versions EXACTES que celles installées pour BetterU.
const dependencies = dependancesExactes([
  'expo-router',
  'expo-linking',
  'expo-constants',
  'react-native-screens',
  'react-native-safe-area-context',
  'react-native-reanimated',
  'react-native-worklets',
  'expo-glass-effect',
  'react-native-svg',
  'expo-font',
]);

// Boucle de contrôle AVANT de publier : tout ce que le Snack importe doit pouvoir être chargé par Expo Go.
console.log('Vérification de ce qu’Expo Go devra charger…');
const problemes = await verifierSnack({ ...files, 'assets/polices/Aileron-Heavy.otf': { type: 'ASSET', contents: '' } }, dependencies);
if (problemes.length) arreter(`Publication annulée :\n - ${problemes.join('\n - ')}`);
console.log('   ✓ tout est chargeable');

const snack = new Snack({
  name: 'BetterU essai navigation',
  sdkVersion: versionDuSdk(),
  files,
  dependencies,
  user: { sessionSecret: lireSessionExpo() },
});
// La police (libre, CC0) part comme fichier ; le code la retrouve à assets/polices/…
snack.updateFiles({ 'assets/polices/Aileron-Heavy.otf': await televerser(snack, 'assets/polices/Aileron-Heavy.otf') });

try {
  const { id, url } = await snack.saveAsync();
  console.log(`\n✅ Snack d'essai publié : https://snack.expo.dev/${id}`);
  console.log(`   Dans Expo Go : onglet Projects, ou ${url}\n`);
} catch (erreur) {
  arreter(`Snack a refusé la publication : ${erreur.message}`);
}
process.exit(0);
