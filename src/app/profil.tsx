// Profil (PRD, section 10 : « Profil en rond en haut » ; refonte du 22/12, d'après la maquette validée), ouvert en
// touchant sa photo sur Aujourd'hui. En haut, toi en grand : la tenue se choisit en la faisant glisser, ou d'une vignette
// (gardée au casier, vue du groupe). Dessous, le rappel du matin (marche/arrêt, heure au quart d'heure, gardé sur cet
// iPhone), Strava, et le compte.
import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Decor } from '../apparence/affiches';
import { AVATARS, PORTRAITS, portraitParDefaut, tenueDe, type Portrait } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { encre, THEME, VERT } from '../apparence/themes';
import { useApparence, type Apparence } from '../donnees/apparence';
import { useEtat } from '../donnees/etat';
import { effacerReglage, lireReglage } from '../donnees/poche';
import { useProgramme } from '../donnees/programme';
import { useRappel } from '../donnees/rappel';
import { estDeBase, jourEnClair } from '../regles/programme';
import { decaler, heureEnClair, PAS_MINUTES, rappelsAPlanifier } from '../regles/rappel';
import { jourLocal } from '../regles/validation';
import { Carte } from '../ui/Carte';
import { Choix, type Option } from '../ui/Choix';
import { confirmer, prevenir } from '../ui/confirmer';
import { Fermer } from '../ui/Fermer';
import { Icone } from '../ui/Icone';
import { LienStrava } from '../ui/LienStrava';
import { SceneRelief, type Scene } from '../ui/SceneRelief';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';
import { surAppareil } from '../ui/appareil';

const TRAIT = encre(0.12);
const STRAVA_PRET = false; // à remettre à true quand la fonction Supabase « strava » sera en ligne : d'ici là, le bouton mène à une erreur
const LIEU: Record<string, string> = { salle: 'À la salle', piste: 'Sur la piste', trail: 'En trail', hyrox: 'En Hyrox' };
const ORDRE = Object.keys(LIEU);
const APPARENCES: readonly Option<Apparence>[] = [
  { valeur: 'auto', libelle: 'Auto' },
  { valeur: 'light', libelle: 'Clair' },
  { valeur: 'dark', libelle: 'Sombre' },
];

export default function PageProfil() {
  const marges = useSafeAreaInsets();
  const { width: w } = useWindowDimensions();
  const { compte, profil, moi, deuxProfils, choisirPortrait, quitter } = useEtat();
  const [choix, setChoix] = useState<Portrait | null | undefined>(undefined); // affiché tout de suite, avant la réponse du casier
  const { programme } = useProgramme();
  const { reglage, autorisation, changer } = useRappel();
  const [apparence, choisirApparence] = useApparence();

  const maintenant = new Date();
  const proche = estDeBase(programme?.id ?? '');
  const prochain = rappelsAPlanifier(programme, maintenant, { ...reglage, actif: true })[0];
  const etat = (() => {
    if (!reglage.actif) return `Les jours ${proche ? 'de séance' : 'd’open gym'}, avec la séance du jour`;
    if (autorisation === 'refusee') return 'Les notifications sont coupées pour Expo Go : Réglages de l’iPhone › Expo Go › Notifications.';
    if (autorisation === 'indisponible') return 'Les rappels arrivent sur l’iPhone (pas sur ce navigateur).';
    if (!prochain) return `${proche ? 'Aucune séance prévue' : 'Aucun open gym prévu'} dans les 14 prochains jours.`;
    return `Prochain : ${jourEnClair(jourLocal(prochain.date), jourLocal(maintenant)).toLowerCase()}, avec la séance du jour`;
  })();

  const ajuster = (pas: number) => {
    Haptics.selectionAsync();
    void changer(decaler(reglage, pas));
  };

  const ouvrirSeul = (page: Href) => {
    if (router.canDismiss()) router.dismissAll();
    router.push(page);
  };
  // Le parcours des proches, en essai sur le compte du duo : rien n'est envoyé ni gardé (voir bienvenue.tsx).
  const ouvrirAccueil = (mode: 'essai' | 'refaire') => ouvrirSeul(`/bienvenue?${mode}=1`);
  // Gênes, âge, taille et poids du parcours : gardés sur cet iPhone seulement, effaçables ici (promis à l'accueil).
  const [sante, setSante] = useState(false);
  const cleSante = compte ? `sante|${compte}` : null;
  useEffect(() => {
    if (cleSante) lireReglage(cleSante).then((s) => setSante(!!s)).catch(() => undefined);
  }, [cleSante]);
  const effacerSante = async () => {
    if (!cleSante || !(await confirmer('Effacer tes infos santé ?', surAppareil('Gênes, âge, taille et poids disparaissent de cet iPhone. Ton programme ne change pas.'), 'Effacer'))) return;
    await effacerReglage(cleSante);
    setSante(false);
  };
  const changerDeProfil = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };
  // Un téléphone = un compte. On revient par « J'ai déjà un compte », avec son prénom et son code ; un proche
  // qui n'a pas choisi le sien perd ce compte en partant.
  const seDeconnecter = async () => {
    if (!profil && !moi?.code && !(await confirmer('Quitter ce compte ?', 'Tu n’as pas encore de code perso : tu ne pourras pas revenir sur ce compte.', 'Quitter', 'Rester'))) return;
    await quitter();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: marges.bottom + 24 }}>
        {moi && (
          <Tenues
            largeur={w}
            prenom={moi.prenom}
            sexe={moi.sexe}
            dessine={profil ? AVATARS[profil] : null}
            depart={tenueDe(moi)}
            // Le duo garde son avatar dessiné par défaut (null) ; un proche a par défaut le portrait de son sport.
            actuel={choix !== undefined ? choix : (moi.portrait ?? (profil ? null : portraitParDefaut(moi.sport, moi.sexe)))}
            onChoisir={async (portrait) => {
              setChoix(portrait);
              try {
                await choisirPortrait(portrait);
              } catch {
                setChoix(undefined);
                prevenir('Portrait non changé', 'Le casier ne répond pas. Vérifie le réseau et réessaie.');
              }
            }}
          />
        )}

        <View style={styles.cartes}>
          <Carte style={styles.carte}>
            <View style={styles.reglage}>
              <View style={{ flex: 1 }}>
                <Text style={[styleTexte(16, true), { color: THEME.texte }]}>Rappel du matin</Text>
                <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{etat}</Text>
              </View>
              <Switch
                value={reglage.actif}
                onValueChange={(actif) => {
                  Haptics.selectionAsync();
                  void changer({ ...reglage, actif });
                }}
                trackColor={{ true: VERT, false: TRAIT }}
                accessibilityLabel="Rappel du matin"
              />
            </View>
            {reglage.actif && (
              <View style={styles.heure}>
                <Touchable libelle={`${PAS_MINUTES} minutes plus tôt`} onPress={() => ajuster(-PAS_MINUTES)} style={styles.pas}>
                  <Text style={[styleTitre(24), { color: THEME.texte }]}>−</Text>
                </Touchable>
                <Text style={[styleTitre(34), { color: THEME.texte, flex: 1, textAlign: 'center' }]} accessibilityLabel={`Rappel à ${heureEnClair(reglage)}`}>
                  {heureEnClair(reglage)}
                </Text>
                <Touchable libelle={`${PAS_MINUTES} minutes plus tard`} onPress={() => ajuster(PAS_MINUTES)} style={styles.pas}>
                  <Text style={[styleTitre(24), { color: THEME.texte }]}>+</Text>
                </Touchable>
              </View>
            )}
            {STRAVA_PRET && <LienStrava />}
          </Carte>

          <Carte style={[styles.carte, { paddingVertical: 16 }]}>
            <Text style={[styleTexte(16, true), { color: THEME.texte }]}>Apparence</Text>
            <Text style={[styleTexte(14), { color: THEME.texteDoux, marginBottom: 12 }]}>{surAppareil('Auto suit le réglage de ton iPhone')}</Text>
            <Choix
              question="Apparence"
              options={APPARENCES}
              valeur={apparence}
              onChoisir={(a) => {
                Haptics.selectionAsync();
                choisirApparence(a);
              }}
            />
          </Carte>

          <Carte style={styles.carte}>
            <Ligne texte="Signaler un bug ou une idée" onPress={() => router.push('/signaler')} />
            <Ligne texte="Revoir le tuto" onPress={() => ouvrirSeul('/tuto')} trait />
          </Carte>

          <Carte style={styles.carte}>
            {!profil && <Ligne texte={moi?.code ? 'Changer mon code perso' : 'Choisir mon code perso'} onPress={() => router.push('/code')} />}
            {profil !== 'Curtis' && <Ligne texte="Refaire mon parcours" onPress={() => ouvrirAccueil('refaire')} trait={!profil} />}
            {deuxProfils && <Ligne texte="Essayer l’accueil des proches" onPress={() => ouvrirAccueil('essai')} trait={profil !== 'Curtis'} />}
            {deuxProfils && <Ligne texte="Changer de profil" onPress={changerDeProfil} trait />}
            {sante && <Ligne texte="Effacer mes infos santé" onPress={() => void effacerSante()} trait sansFleche />}
            <Ligne texte="Se déconnecter" onPress={() => void seDeconnecter()} trait sansFleche />
          </Carte>
        </View>
      </ScrollView>
      <View style={styles.fermer}>
        <Fermer onPress={() => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'))} />
      </View>
    </View>
  );
}

type PropsTenues = {
  largeur: number;
  prenom: string;
  sexe: 'homme' | 'femme';
  dessine: ImageSourcePropType | null; // l'avatar dessiné du duo
  depart: Portrait;
  actuel: Portrait | null;
  onChoisir: (portrait: Portrait | null) => void;
};

// Toi en grand, une tenue par page, ton prénom derrière. Glisser choisit : la vignette entourée suit. On n'enregistre
// qu'une fois la page posée, pas à chaque tenue traversée.
function Tenues({ largeur, prenom, sexe, dessine, depart, actuel, onChoisir }: PropsTenues) {
  const tenues = (Object.keys(PORTRAITS) as Portrait[]).sort(
    (a, b) => Number(!a.endsWith(`-${sexe}`)) - Number(!b.endsWith(`-${sexe}`)) || ORDRE.indexOf(a.split('-')[0]) - ORDRE.indexOf(b.split('-')[0]),
  );
  const [vue, setVue] = useState(tenues.indexOf(depart));
  const attente = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const garder = (portrait: Portrait | null, delai: number) => {
    clearTimeout(attente.current);
    if (portrait !== actuel) attente.current = setTimeout(() => onChoisir(portrait), delai);
  };
  const lieu = (p: Portrait) => LIEU[p.split('-')[0]];
  const scenes: Scene[] = tenues.map((p) => {
    const [decor, s] = p.split('-') as [Decor, 'homme' | 'femme'];
    return { cle: p, decor, sexe: s, mot: prenom.toUpperCase(), libelle: `${prenom}, ${lieu(p).toLowerCase()}` };
  });
  return (
    <View>
      <View style={{ height: (520 * largeur) / 393 }}>
        <SceneRelief
          sexe={sexe}
          scenes={scenes}
          actif={vue}
          onActif={(i) => {
            setVue(i);
            garder(tenues[i], 700);
          }}
          panneau={() => null}
        />
        <View style={styles.lieu} pointerEvents="none">
          <Verre rayon={22} style={styles.puce}>
            <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{lieu(tenues[vue])}</Text>
          </Verre>
        </View>
      </View>
      <View style={styles.feuille}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rangee}>
          {dessine && <Vignette image={dessine} libelle="Ton avatar dessiné" choisi={actuel === null} onPress={() => garder(null, 0)} />}
          {tenues.map((p, i) => (
            <Vignette
              key={p}
              image={PORTRAITS[p]}
              libelle={`${lieu(p)}, ${p.endsWith('homme') ? 'homme' : 'femme'}`}
              choisi={actuel === p}
              onPress={() => {
                setVue(i);
                garder(p, 0);
              }}
            />
          ))}
        </ScrollView>
        <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 8, paddingHorizontal: 20 }]}>Ton portrait : ton équipe le voit.</Text>
      </View>
    </View>
  );
}

function Vignette({ image, libelle, choisi, onPress }: { image: ImageSourcePropType; libelle: string; choisi: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress} choisi={choisi} style={[styles.vignette, { borderColor: choisi ? THEME.accent : 'transparent' }]}>
      <Image source={image} style={styles.vignetteImage} />
    </Touchable>
  );
}

function Ligne({ texte, onPress, trait = false, sansFleche = false }: { texte: string; onPress: () => void; trait?: boolean; sansFleche?: boolean }) {
  return (
    <Touchable libelle={texte} onPress={onPress} style={[styles.reglage, trait && styles.trait]}>
      <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{texte}</Text>
      {!sansFleche && <Icone nom="chevron-right" couleur={THEME.texte} taille={20} />}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  fermer: { position: 'absolute', top: 16, right: 16 },
  lieu: { position: 'absolute', left: 16, top: 16 },
  puce: { height: 44, paddingHorizontal: 18, justifyContent: 'center' },
  feuille: { marginTop: -40, paddingTop: 18, borderTopLeftRadius: 40, borderTopRightRadius: 40, backgroundColor: THEME.fond },
  rangee: { gap: 8, paddingHorizontal: 16 },
  vignette: { width: 66, height: 66, borderRadius: 33, borderWidth: 2.5, padding: 3 },
  vignetteImage: { width: '100%', height: '100%', borderRadius: 28 },
  cartes: { paddingHorizontal: 16, paddingTop: 18, gap: 10 },
  carte: { paddingHorizontal: 18, paddingVertical: 4 },
  reglage: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 12 },
  trait: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: TRAIT },
  heure: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14 },
  pas: { width: 52, height: 48, borderRadius: 24, backgroundColor: THEME.fond, alignItems: 'center', justifyContent: 'center' },
});
