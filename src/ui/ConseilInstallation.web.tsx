// Le tuto d'installation (demande de Curtis, 23/12) : chacun doit y arriver seul. Un faux téléphone, où l'on s'entraîne en
// touchant les vrais boutons dans l'ordre ; puis une flèche vers le vrai bouton du navigateur, avec la liste sous les yeux.
//
// Pourquoi avant d'entrer son code : l'iPhone range les données de Safari et celles de l'app installée dans deux tiroirs
// séparés. Un code entré dans Safari serait à retaper dans l'app.
import { useEffect, useState, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { styleTexte, styleTitre } from '../apparence/polices';
import { encre, MENTHE, SUR_MENTHE, THEME } from '../apparence/themes';
import { useMouvementReduit } from './Defilement';
import { cheminPour, CHOIX, CONSIGNES, GESTES, type Chemin, type Depart, type Geste } from './installation';
import { Touchable } from './Touchable';

const PETIT = 600; // un iPhone SE, barres de Safari comprises
const LOGO = require('../../assets/images/bienvenue/icone.webp');

// Android : Chrome propose lui-même l'installation. Il prévient très tôt, il faut donc écouter dès le chargement.
type Invitation = Event & { prompt: () => Promise<unknown> };
let invitation: Invitation | null = null;
const attentes = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  invitation = e as Invitation;
  attentes.forEach((prevenir) => prevenir());
});

// « Continuer dans Safari » vaut pour cet onglet, même si la page se recharge.
const CLE = 'conseil-installation-vu';
function dejaVu(): boolean {
  try {
    return sessionStorage.getItem(CLE) !== null;
  } catch {
    return false; // stockage refusé par le navigateur : on remontre le tuto, sans gravité
  }
}
function retenir() {
  try {
    sessionStorage.setItem(CLE, 'oui');
  } catch {
    // idem
  }
}

function chemin(): Chemin | null {
  const installee = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return installee || dejaVu() ? null : cheminPour(navigator.userAgent, navigator.maxTouchPoints > 1);
}

// Le logo de public/index.html, montré pendant le chargement. Chaque écran arrive dans un fichier à part, après
// l'app : le logo attend donc qu'il y ait vraiment quelque chose à voir dessous (10 s au plus).
function retirerLogo() {
  const logo = document.getElementById('demarrage');
  const app = document.getElementById('root');
  if (!logo || !app) return;
  const debut = Date.now();
  const guet = setInterval(() => {
    if (!app.textContent && !app.querySelector('img') && Date.now() - debut < 10_000) return;
    clearInterval(guet);
    logo.style.opacity = '0';
    setTimeout(() => logo.remove(), 400);
  }, 50);
}

export function ConseilInstallation() {
  const [ou, setOu] = useState(chemin);
  useEffect(retirerLogo, []);
  if (!ou) return null;
  const continuer = () => {
    retenir();
    setOu(null);
  };
  if (ou === 'android') return <Android onContinuer={continuer} />;
  if (ou === 'autre') return <AutreAppli onContinuer={continuer} />;
  return <Tuto ou={ou} onContinuer={continuer} />;
}

function Tuto({ ou: devine, onContinuer }: { ou: Depart; onContinuer: () => void }) {
  const [ou, setOu] = useState(devine);
  const [rang, setRang] = useState(0);
  const [vue, setVue] = useState<'exemple' | 'vrai' | 'choix'>('exemple');
  const montrer = (depart: Depart) => {
    setOu(depart);
    setRang(0);
    setVue('exemple');
  };
  if (vue === 'choix') return <Choix onChoisir={montrer} onContinuer={onContinuer} />;
  if (vue === 'vrai') return <PourDeVrai ou={ou} onRevoir={() => montrer(ou)} onAutre={() => setVue('choix')} onContinuer={onContinuer} />;
  const gestes = GESTES[ou];
  const geste = gestes[rang];
  const fini = geste === 'fini';
  return (
    <Page
      titre={fini ? 'Facile, non ?' : 'Mets BetterU sur ton écran d’accueil'}
      sous={fini ? 'Maintenant, refais-le pour de vrai. Tu entreras ton code dans l’app.' : 'Entraîne-toi d’abord sur ce petit iPhone.'}
      bas={
        <>
          {fini ? <Bouton titre="À moi, pour de vrai" onPress={() => setVue('vrai')} /> : <Bouton titre="Suivant" discret onPress={() => setRang(rang + 1)} />}
          <View style={styles.liens}>
            {rang === 0 && <Lien titre="Je ne vois pas ce bouton" onPress={() => setVue('choix')} />}
            <Lien titre="Continuer dans Safari" onPress={onContinuer} />
          </View>
        </>
      }
    >
      <View style={styles.points}>
        {gestes.slice(0, -1).map((g, i) => <View key={g} style={[styles.point, { backgroundColor: i < rang ? MENTHE : i === rang ? THEME.texte : encre(0.14) }]} />)}
      </View>
      <View style={styles.placeConsigne}><Text aria-live="polite" style={[styleTexte(17, true), styles.consigne]}>{CONSIGNES[geste]}</Text></View>
      <Telephone ou={ou} geste={geste} onTouche={() => setRang(Math.min(rang + 1, gestes.length - 1))} />
    </Page>
  );
}

// Le bouton annoncé n'est pas là (réglage de Safari, version pas encore connue) : on demande ce qui est à l'écran.
function Choix({ onChoisir, onContinuer }: { onChoisir: (depart: Depart) => void; onContinuer: () => void }) {
  return (
    <Page titre="Que vois-tu en bas de Safari ?" sous="Touche ce qui ressemble à ton écran." bas={<Lien titre="Continuer dans Safari" onPress={onContinuer} />}>
      <View style={styles.choix}>
        {CHOIX.map(({ depart, texte }) => (
          <Touchable key={depart} libelle={texte} onPress={() => onChoisir(depart)} style={styles.unChoix}>
            <View style={[styles.cible, { backgroundColor: MENTHE }]}>{SIGNES[depart]}</View>
            <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{texte}</Text>
          </Touchable>
        ))}
      </View>
    </Page>
  );
}

// Le faux téléphone. Seul le bon bouton porte un nom : les autres restent gris, pour ne pas chercher.
function Telephone({ ou, geste, onTouche }: { ou: Depart; geste: Geste; onTouche: () => void }) {
  const { height } = useWindowDimensions();
  const h = Math.max(262, Math.min(440, height - (height < PETIT ? 290 : 336)));
  const reduit = useMouvementReduit();
  const anime = (style: ViewStyle) => (reduit ? null : style);
  const feuille = geste === 'plus' || geste === 'liste';
  if (geste === 'fini') {
    return (
      <View style={[styles.telephone, styles.accueil, { height: h }]}>
        {Array.from({ length: 11 }, (_, i) => <View key={i} style={styles.case}><View style={styles.autreIcone} /><Barre l={26} fort /></View>)}
        <View style={styles.case}>
          <View style={anime(ANIME.tombe)}><Image source={LOGO} style={styles.logoPose} /></View>
          <Text style={[styleTexte(10, true), { color: '#fff', marginTop: 3 }]}>BetterU</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.telephone, { height: h }]}>
      <View style={styles.hautSafari}>
        {ou === 'haut' && <><View style={styles.adresse}><Text style={[styleTexte(11), { color: THEME.texteDoux }]}>betteru</Text></View><Cible actif={geste === 'haut'} libelle="Partager" onPress={onTouche} reduit={reduit}><Partager /></Cible></>}
      </View>
      <View style={styles.pageWeb}>
        <Image source={LOGO} style={{ width: 62, height: 62 }} />
        <Text style={[styleTitre(24), { color: THEME.texte, marginTop: 10 }]}>BetterU</Text>
      </View>
      {ou === 'traits' && (
        <View style={styles.basSafari}>
          <View style={styles.rond} />
          <View style={[styles.adresse, styles.adresseTraits]}>
            <Cible actif={geste === 'traits'} libelle="Les trois traits" onPress={onTouche} reduit={reduit}><Traits /></Cible>
            <Text style={[styleTexte(11), { color: THEME.texteDoux }]}>betteru</Text>
            <View style={styles.petitCarre} />
          </View>
          <View style={styles.rond} />
        </View>
      )}
      {ou === 'menu' && (
        <View style={styles.basSafari}>
          <View style={styles.rond} />
          <View style={styles.adresse}><Text style={[styleTexte(11), { color: THEME.texteDoux }]}>betteru</Text></View>
          <Cible actif={geste === 'menu'} libelle="Les trois points" onPress={onTouche} reduit={reduit}><Points /></Cible>
        </View>
      )}
      {ou === 'barre' && (
        <View style={styles.basSafari}>
          <Barre l={18} /><Barre l={18} />
          <Cible actif={geste === 'barre'} libelle="Partager" onPress={onTouche} reduit={reduit}><Partager /></Cible>
          <Barre l={18} /><Barre l={18} />
        </View>
      )}

      {geste === 'partager' && (
        <View style={[styles.menu, ou === 'traits' && styles.menuTraits, anime(ANIME.pousse)]}>
          <Rangee actif libelle="Partager" onPress={onTouche} reduit={reduit} icone={<Partager />} />
          <Rangee /><Rangee />
        </View>
      )}
      {feuille && (
        <View style={[styles.feuille, anime(ANIME.monte)]}>
          <View style={styles.enTete}><Image source={LOGO} style={{ width: 30, height: 30 }} /><Text style={[styleTexte(13, true), { color: THEME.texte }]}>BetterU</Text></View>
          {(ou === 'menu' || ou === 'traits') && (
            <View style={styles.ronds}>
              <View style={styles.rond} /><View style={styles.rond} /><View style={styles.rond} />
              <Cible actif={geste === 'plus'} libelle="En voir plus" onPress={onTouche} reduit={reduit}><Chevron /></Cible>
            </View>
          )}
          {geste === 'plus' && (
            <Text style={[styleTexte(11, true), styles.sousRond]}>En voir plus</Text>
          )}
          {geste === 'liste' && (
            <View style={anime(ANIME.monte)}>
              <Rangee />
              <Rangee actif libelle="Sur l’écran d’accueil" onPress={onTouche} reduit={reduit} icone={<PlusCarre />} />
              <Rangee />
            </View>
          )}
        </View>
      )}
      {geste === 'ajouter' && (
        <View style={[styles.feuille, styles.feuilleHaute, anime(ANIME.monte)]}>
          <View style={styles.enTeteAjout}>
            <View style={styles.rond} />
            <Cible actif libelle="Ajouter" onPress={onTouche} reduit={reduit} large><Text style={[styleTexte(14, true), { color: SUR_MENTHE }]}>Ajouter</Text></Cible>
          </View>
          <View style={styles.fiche}>
            <Image source={LOGO} style={{ width: 44, height: 44 }} />
            <View style={{ gap: 7 }}><Text style={[styleTexte(15, true), { color: THEME.texte }]}>BetterU</Text><Barre l={92} /></View>
          </View>
          <View style={[styles.fiche, styles.ficheApp]}>
            <Text style={[styleTexte(12, true), { color: THEME.texte }]}>Ouvrir comme app web</Text>
            <View style={styles.inter}><View style={styles.interRond} /></View>
          </View>
        </View>
      )}
    </View>
  );
}

// Le bouton à toucher : il clignote en menthe.
function Cible({ actif, libelle, onPress, reduit, large = false, children }: { actif: boolean; libelle: string; onPress: () => void; reduit: boolean; large?: boolean; children: ReactNode }) {
  const forme = [styles.cible, large && styles.cibleLarge, actif && { backgroundColor: MENTHE }];
  if (!actif) return <View style={forme}>{children}</View>;
  return (
    <View>
      {!reduit && <View pointerEvents="none" style={[styles.onde, large && styles.cibleLarge, ANIME.onde]} />}
      <Touchable libelle={`${libelle}, dans l’exemple`} onPress={onPress} style={forme}>{children}</Touchable>
    </View>
  );
}

function Rangee({ actif = false, libelle, icone, onPress, reduit = true }: { actif?: boolean; libelle?: string; icone?: ReactNode; onPress?: () => void; reduit?: boolean }) {
  if (!actif || !onPress || !libelle) return <View style={styles.rangee}><View style={styles.petitCarre} /><Barre l={104} /></View>;
  return (
    <Touchable libelle={`${libelle}, dans l’exemple`} onPress={onPress} style={[styles.rangee, styles.rangeeActive, !reduit && ANIME.bat]}>
      {icone}<Text style={[styleTexte(14, true), { color: SUR_MENTHE }]}>{libelle}</Text>
    </Touchable>
  );
}

// Là où la vraie consigne en dit plus que l'exemple.
const VRAIES: Partial<Record<Geste, string>> = {
  traits: 'Touche les trois traits, à gauche de l’adresse. Ou reste appuyé sur l’adresse.',
};

// La vraie page : la liste en haut (la feuille de l'iPhone couvre le bas) et une flèche vers le vrai bouton.
function PourDeVrai({ ou, onRevoir, onAutre, onContinuer }: { ou: Depart; onRevoir: () => void; onAutre: () => void; onContinuer: () => void }) {
  const { width } = useWindowDimensions();
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const fleche = (
    <View pointerEvents="none" style={[styles.fleche, ou === 'traits' && { alignSelf: 'flex-start', marginLeft: width * 0.285 - 27 }, ou === 'menu' && { alignSelf: 'flex-end', marginRight: 22 }, ou === 'haut' && { alignSelf: 'flex-end', marginRight: 14, transform: [{ rotate: '180deg' }] }]}>
      <View style={!reduit && ANIME.saute}><Svg width={54} height={54} viewBox="0 0 24 24" fill="none" stroke={SUR_MENTHE} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><Circle cx={12} cy={12} r={12} fill={MENTHE} stroke="none" /><Path d="M12 6v12M7 13l5 5 5-5" /></Svg></View>
    </View>
  );
  return (
    <View style={[styles.voile, { paddingTop: marges.top + 12, paddingBottom: marges.bottom + 10 }]}>
      {ou === 'haut' && fleche}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 10 }}>
        <Text accessibilityRole="header" style={[styleTitre(30), { color: THEME.texte }]}>À toi, pour de vrai</Text>
        <View style={{ gap: 12, marginTop: 18 }}>
          {[...GESTES[ou].slice(0, -1).map((g) => VRAIES[g] ?? CONSIGNES[g]), 'Ouvre BetterU avec sa nouvelle icône, et entre ton code là-bas.'].map((texte, i) => (
            <View key={texte} style={styles.ligne}>
              <View style={styles.numero}><Text style={[styleTexte(14, true), { color: THEME.surAccent }]}>{i + 1}</Text></View>
              <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{texte}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, marginTop: 8 }}>
          {ou !== 'haut' && <Lien titre="Je ne vois pas ce bouton" onPress={onAutre} />}
          <Lien titre="Revoir l’exemple" onPress={onRevoir} />
          <Lien titre="Continuer dans Safari" onPress={onContinuer} />
        </View>
      </ScrollView>
      {ou !== 'haut' && fleche}
    </View>
  );
}

function CopierLien({ discret = false }: { discret?: boolean }) {
  const [copie, setCopie] = useState(false);
  const copier = () => {
    void navigator.clipboard?.writeText(window.location.origin).then(() => setCopie(true)).catch(() => undefined);
  };
  return <Bouton titre={copie ? 'Lien copié' : 'Copier le lien'} discret={discret} onPress={copier} />;
}

function AutreAppli({ onContinuer }: { onContinuer: () => void }) {
  const cible = /Android/.test(navigator.userAgent) ? 'Chrome' : 'Safari';
  return (
    <Page
      titre={`Ouvre d’abord BetterU dans ${cible}`}
      sous="Ici, tu es dans le navigateur d’une autre app : il ne sait pas installer BetterU."
      bas={<><CopierLien /><Lien titre="Continuer ici" onPress={onContinuer} /></>}
    >
      <Image source={LOGO} style={styles.logoSeul} />
      <Text style={[styleTexte(16, true), styles.consigne]}>{`Copie le lien, ouvre ${cible}, colle-le dans la barre d’adresse. La suite t’attend là-bas.`}</Text>
    </Page>
  );
}

// Le navigateur de Samsung ne propose plus toujours l'installation : son menu est en bas, et Chrome reste le plus simple.
function Android({ onContinuer }: { onContinuer: () => void }) {
  const samsung = /SamsungBrowser/.test(navigator.userAgent);
  const aLaMain = samsung
    ? 'Copie le lien, ouvre Chrome et colle-le dans la barre d’adresse : un seul bouton installera BetterU.'
    : 'Touche le menu ⋮ en haut à droite, puis « Installer » ou « Ajouter à l’écran d’accueil ».';
  const [prete, setPrete] = useState(invitation !== null);
  useEffect(() => {
    const prevenir = () => setPrete(true);
    attentes.add(prevenir);
    return () => {
      attentes.delete(prevenir);
    };
  }, []);
  return (
    <Page
      titre="Mets BetterU sur ton écran d’accueil"
      sous="Tu entreras ton code dans l’app."
      bas={<>{prete && <Bouton titre="Installer BetterU" onPress={() => { void invitation?.prompt(); }} />}{!prete && samsung && <CopierLien />}<Lien titre="Continuer ici" onPress={onContinuer} /></>}
    >
      <Image source={LOGO} style={styles.logoSeul} />
      <Text style={[styleTexte(16, true), styles.consigne]}>{prete ? 'Un seul bouton à toucher, puis ouvre BetterU avec sa nouvelle icône.' : aLaMain}</Text>
    </Page>
  );
}

function Page({ titre, sous, bas, children }: { titre: string; sous: string; bas: ReactNode; children: ReactNode }) {
  const marges = useSafeAreaInsets();
  const petit = useWindowDimensions().height < PETIT;
  return (
    <View style={[styles.voile, { paddingTop: marges.top + 14, paddingBottom: marges.bottom + 6 }]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.milieu} showsVerticalScrollIndicator={false}>
        <Text accessibilityRole="header" style={[styleTitre(petit ? 22 : 27), styles.centre, { color: THEME.texte }]}>{titre}</Text>
        <Text style={[styleTexte(petit ? 14 : 15), styles.centre, { color: THEME.texteDoux, marginTop: petit ? 2 : 6 }]}>{sous}</Text>
        {children}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>{bas}</View>
    </View>
  );
}

const Bouton = ({ titre, discret = false, onPress }: { titre: string; discret?: boolean; onPress: () => void }) => (
  <Touchable libelle={titre} onPress={onPress} style={[styles.bouton, { backgroundColor: discret ? encre(0.08) : THEME.accent }]}>
    <Text style={[styleTexte(17, true), { color: discret ? THEME.texte : THEME.surAccent }]}>{titre}</Text>
  </Touchable>
);
const Lien = ({ titre, onPress }: { titre: string; onPress: () => void }) => (
  <Touchable libelle={titre} onPress={onPress} style={styles.lien}><Text style={[styleTexte(14, true), { color: THEME.texteDoux }]}>{titre}</Text></Touchable>
);

const Barre = ({ l, fort = false }: { l: number; fort?: boolean }) => <View style={{ width: l, height: 6, borderRadius: 3, backgroundColor: fort ? 'rgba(255,255,255,0.45)' : encre(0.14) }} />;
const TRAIT = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: SUR_MENTHE, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Partager = () => <Svg {...TRAIT}><Path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></Svg>;
const PlusCarre = () => <Svg {...TRAIT}><Rect x={4} y={4} width={16} height={16} rx={4} /><Path d="M12 9v6M9 12h6" /></Svg>;
const Chevron = () => <Svg {...TRAIT}><Path d="M6 9l6 6 6-6" /></Svg>;
const Traits = () => <Svg {...TRAIT}><Path d="M5 7h14M5 12h14M5 17h9" /></Svg>;
const Points = () => <Svg {...TRAIT} stroke="none" fill={SUR_MENTHE}><Circle cx={5} cy={12} r={2.2} /><Circle cx={12} cy={12} r={2.2} /><Circle cx={19} cy={12} r={2.2} /></Svg>;

const SIGNES: Record<Depart, ReactNode> = { traits: <Traits />, menu: <Points />, barre: <Partager />, haut: <Partager /> };

// Animations du navigateur (react-native-web), inconnues des types de React Native.
const mouvement = (images: Record<string, object>, duree: string, plus: object = {}): ViewStyle =>
  ({ animationKeyframes: images, animationDuration: duree, animationTimingFunction: 'ease-out', animationFillMode: 'both', ...plus }) as unknown as ViewStyle;
const SANS_FIN = { animationIterationCount: 'infinite' };
const ANIME = StyleSheet.create({
  onde: mouvement({ '0%': { transform: 'scale(1)', opacity: 0.7 }, '80%': { transform: 'scale(1.9)', opacity: 0 }, '100%': { transform: 'scale(1.9)', opacity: 0 } }, '1.5s', SANS_FIN),
  bat: mouvement({ '0%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.035)' }, '100%': { transform: 'scale(1)' } }, '1.2s', { ...SANS_FIN, animationTimingFunction: 'ease-in-out' }),
  saute: mouvement({ '0%': { transform: 'translateY(-10px)' }, '50%': { transform: 'translateY(4px)' }, '100%': { transform: 'translateY(-10px)' } }, '1.1s', { ...SANS_FIN, animationTimingFunction: 'ease-in-out' }),
  monte: mouvement({ '0%': { transform: 'translateY(60%)', opacity: 0 }, '100%': { transform: 'translateY(0)', opacity: 1 } }, '0.38s', { animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }),
  pousse: mouvement({ '0%': { transform: 'scale(0.6)', opacity: 0 }, '100%': { transform: 'scale(1)', opacity: 1 } }, '0.26s'),
  tombe: mouvement({ '0%': { transform: 'translateY(-220px) scale(1.7)', opacity: 0 }, '55%': { transform: 'translateY(0) scale(0.9)', opacity: 1 }, '75%': { transform: 'translateY(-10px) scale(1.04)' }, '100%': { transform: 'translateY(0) scale(1)', opacity: 1 } }, '0.9s'),
});

const styles = StyleSheet.create({
  voile: { ...StyleSheet.absoluteFill, backgroundColor: THEME.fond },
  milieu: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  centre: { textAlign: 'center', maxWidth: 340 },
  points: { flexDirection: 'row', gap: 6, marginTop: 10 },
  point: { width: 22, height: 5, borderRadius: 3 },
  placeConsigne: { height: 50, justifyContent: 'center', marginTop: 8, marginBottom: 8 }, // deux lignes : la page ne saute pas d'un geste à l'autre
  consigne: { color: THEME.texte, textAlign: 'center', maxWidth: 330 },
  bouton: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  lien: { height: 42, alignItems: 'center', justifyContent: 'center' },
  liens: { flexDirection: 'row', justifyContent: 'center', gap: 22 },
  choix: { alignSelf: 'stretch', gap: 10, marginTop: 22 },
  unChoix: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, backgroundColor: THEME.carte },
  logoSeul: { width: 112, height: 112, marginTop: 28, marginBottom: 14 },
  telephone: { width: 250, borderRadius: 38, borderWidth: 6, borderColor: '#0C0D10', backgroundColor: THEME.carte, overflow: 'hidden' },
  accueil: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', paddingTop: 26, paddingHorizontal: 9, rowGap: 16, backgroundColor: '#33415C' },
  case: { width: '25%', alignItems: 'center', gap: 5 },
  autreIcone: { width: 40, height: 40, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  logoPose: { width: 42, height: 42 },
  hautSafari: { minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingTop: 10 },
  pageWeb: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  basSafari: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 8 },
  adresse: { flex: 1, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: encre(0.07) },
  adresseTraits: { flexDirection: 'row', height: 40, borderRadius: 20, justifyContent: 'space-between', paddingRight: 12 },
  rond: { width: 36, height: 36, borderRadius: 18, backgroundColor: encre(0.07) },
  cible: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: encre(0.07) },
  cibleLarge: { width: 88, borderRadius: 20 },
  onde: { position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: MENTHE },
  menu: { position: 'absolute', right: 10, bottom: 62, width: 190, borderRadius: 22, padding: 6, backgroundColor: THEME.fond, boxShadow: '0px 12px 34px rgba(12,13,16,0.28)', transformOrigin: 'bottom right' },
  menuTraits: { right: 'auto', left: 46, transformOrigin: 'bottom left' },
  feuille: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 12, paddingBottom: 18, backgroundColor: THEME.fond, boxShadow: '0px -10px 34px rgba(12,13,16,0.22)' },
  feuilleHaute: { top: 34 },
  enTete: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 10 },
  enTeteAjout: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fiche: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 12, borderRadius: 18, backgroundColor: THEME.carte },
  sousRond: { alignSelf: 'flex-end', marginTop: -6, marginRight: -4, color: THEME.texte },
  ficheApp: { justifyContent: 'space-between', marginTop: 8, paddingVertical: 10 },
  inter: { width: 38, height: 22, borderRadius: 11, padding: 2, alignItems: 'flex-end', backgroundColor: '#34C759' },
  interRond: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  ronds: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, paddingBottom: 10 },
  rangee: { height: 42, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  rangeeActive: { backgroundColor: MENTHE },
  petitCarre: { width: 16, height: 16, borderRadius: 5, backgroundColor: encre(0.12) },
  ligne: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  numero: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent },
  fleche: { alignSelf: 'center' },
});
