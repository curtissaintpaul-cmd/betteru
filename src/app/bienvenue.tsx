// Parcours d'accueil d'un proche (onboarding V4, validé par Curtis le 09/12), porté du prototype
// betteru-maquettes/proto-onboarding. Un seul écran piloté par la liste des étapes
// (src/regles/onboarding.ts) : ouverture, invitation, ce que voit le groupe, plan, les questions
// devant la statue, consentement santé, point de départ, pacte signé au doigt, éveil.
//
// Trois modes :
// - le vrai parcours d'un proche (pas de session, ou un proche qui n'a pas fini) : le code
//   d'invitation crée son compte, et « Entrer dans l’app » enregistre ses réponses (santé et pacte sur
//   le téléphone, le reste au casier) et choisit son programme de base ;
// - « Refaire mon parcours », depuis Profil (/bienvenue?refaire=1) : le même, sur un compte qui existe ;
// - l'essai, ouvert depuis Profil (/bienvenue?essai=1) sur le compte de Curtis ou Malaurie : rien
//   n'est envoyé ni gardé (garde-fou peutEnregistrer, testé).
// Les réponses en cours sont gardées sur le téléphone jusqu'à la fin : fermer l'app, un appel ou un
// écran reconstruit ne font pas recommencer le parcours.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import ReAnimated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, SvgXml } from 'react-native-svg';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useToujoursClair } from '../donnees/apparence';
import { useBibliotheque } from '../donnees/bibliotheque';
import { useEtat } from '../donnees/etat';
import { prenomLibre } from '../donnees/comptes';
import { effacerBrouillon, lireBrouillon, lireReglage, rangerBrouillon, rangerReglage } from '../donnees/poche';
import { useProgramme } from '../donnees/programme';
import { supabase } from '../donnees/supabase';
import type { Niveau } from '../regles/modele';
import {
  aide, basculerGene, changerDeSport, choisir, ECRANS, flux, hauteurLumiere, intitule, JOURS, joursValides, lead, mesureDe, NIVEAUX, OBJECTIFS,
  pacteParDefaut, peutEnregistrer, pourcent, pourLeCasier, pourLeTelephone, PROGRAMMES, REC_ZONE, reperes, reponse, reponsesVides, SPORTS, texteJours, valeurDepart,
  vraiesGenes, ZONES, type CleRecord, type Etape, type Reponses, type Sexe, type Sport,
} from '../regles/onboarding';
import { Empreinte } from '../ui/bienvenue/Empreinte';
import { Regle } from '../ui/bienvenue/Regle';
import { cleAvatar, DuoFigures, Fantome, FILMS, ICONE_APP, MENTHE, monter, Scene, Statue, useMouvementReduit } from '../ui/bienvenue/Statue';
import { arrivee } from '../ui/mouvement';
import { useTeinteDuHaut } from '../ui/teinteDuHaut';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';
import { surAppareil } from '../ui/appareil';
import { useRetourAndroid } from '../ui/retourAndroid';

const MARQUE = 'BetterU';
const HOTE = 'Curtis';
const ENCRE = '#0C0D10';
const DOUX = 'rgba(12,13,16,0.56)';
const VERT = '#12B865';

// Icônes Tabler (MIT), reprises telles quelles du prototype.
const I = {
  coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  croix: '<path d="M7 7l10 10M17 7L7 17"/>',
  gauche: '<path d="M15 6l-6 6 6 6"/>',
  cadenas: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  tel: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
  oeil: '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 9 6 9 6a16 16 0 01-2.9 3.4M6.1 7.9C4.1 9.4 3 12 3 12s4 6 9 6c1.3 0 2.6-.4 3.7-1"/>',
  ticket: '<path d="M15 5v2M15 11v2M15 17v2"/><path d="M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2"/>',
  groupe: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0-3-3.85"/>',
  etoiles: '<path d="M16 18a2 2 0 0 1 2 2 2 2 0 0 1 2-2 2 2 0 0 1-2-2 2 2 0 0 1-2 2zm0-12a2 2 0 0 1 2 2 2 2 0 0 1 2-2 2 2 0 0 1-2-2 2 2 0 0 1-2 2zM9 18a6 6 0 0 1 6-6 6 6 0 0 1-6-6 6 6 0 0 1-6 6 6 6 0 0 1 6 6z"/>',
  bouclier: '<path d="M12 3a12 12 0 0 0 8.5 3A12 12 0 0 1 12 21 12 12 0 0 1 3.5 6 12 12 0 0 0 12 3"/><circle cx="12" cy="11" r="1"/><path d="M12 12v2.5"/>',
  drapeau: '<path d="M5 5a5 5 0 0 1 7 0 5 5 0 0 0 7 0v9a5 5 0 0 1-7 0 5 5 0 0 0-7 0V5z"/><path d="M5 21v-7"/>',
  muscu: '<path d="M2 12h1"/><path d="M6 8h-2a1 1 0 0 0 -1 1v6a1 1 0 0 0 1 1h2"/><path d="M6 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1"/><path d="M9 12h6"/><path d="M15 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1"/><path d="M18 8h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2"/><path d="M22 12h-1"/>',
  route: '<path d="M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 17l5 1l.75 -1.5"/><path d="M15 21v-4l-4 -3l1 -6"/><path d="M7 12v-3l5 -1l3 3l3 1"/>',
  trail: '<path d="M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612"/><path d="M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2"/>',
  hybride: '<path d="M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11"/>',
};
function Ico({ d, taille = 22, couleur = ENCRE, epaisseur = 2 }: { d: string; taille?: number; couleur?: string; epaisseur?: number }) {
  const xml = `<svg viewBox="0 0 24 24" fill="none" stroke="${couleur}" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  return <SvgXml xml={xml} width={taille} height={taille} />;
}

export default function Bienvenue() {
  const marges = useSafeAreaInsets();
  const reduit = useMouvementReduit();
  const { essai, refaire } = useLocalSearchParams<{ essai?: string; refaire?: string }>();
  useToujoursClair();
  const { profil, moi, compte, rejoindre, finirAccueil } = useEtat();
  const [pos, setPos] = useState(refaire === '1' ? 1 : 0); // sans l'ouverture pour qui la connaît
  const [r, setR] = useState<Reponses>(() => ({ ...reponsesVides(), prenom: refaire === '1' ? moi?.prenom : undefined }));
  const [signe, setSigne] = useState(false);
  const { choisirProgrammeDeBase, actualiser } = useProgramme();
  const bibliotheque = useBibliotheque();
  const enregistre = peutEnregistrer({ essai: essai === '1', duo: profil !== null, refaire: refaire === '1' });
  const [envoi, setEnvoi] = useState<{ enCours: boolean; erreur?: string }>({ enCours: false });
  const [h] = useState(() => new Animated.Value(0)); // hauteur de la couleur sur la statue
  const [pc] = useState(() => new Animated.Value(0)); // jauge
  const f = flux(r);
  const e: Etape = f[Math.min(pos, f.length - 1)];
  const bas = Math.max(22, marges.bottom);
  useTeinteDuHaut();

  const maj = (champ: Partial<Reponses>) => setR((avant) => ({ ...avant, ...champ }));
  const suivant = () => setPos((p) => p + 1);
  const retour = () => setPos((p) => Math.max(0, p - 1));
  useRetourAndroid(pos > 1 && e !== 'eveil', pos, retour); // au tout début et à la fin, il garde son rôle normal

  useEffect(() => {
    const cible = e === 'eveil' ? 100 : e === 'apparition' ? 0 : hauteurLumiere(r, pos);
    monter(h, cible, reduit ? 0 : 1300);
    Animated.timing(pc, { toValue: pourcent(r, pos), duration: reduit ? 0 : 700, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: true }).start();
    // Seulement quand l'étape change (une réponse en cours ne fait pas bouger la statue).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos]);

  // Le parcours en cours, repris là où il en était. On ne range qu'une fois l'ancien relu.
  const brouillon = enregistre && compte ? `accueil|${compte}` : null;
  const [relu, setRelu] = useState(false);
  useEffect(() => {
    if (!brouillon) return;
    let actif = true;
    lireBrouillon(brouillon)
      .then((texte) => {
        if (!actif || !texte) return;
        const garde = JSON.parse(texte) as { e: Etape; r: Reponses };
        const rang = flux(garde.r).indexOf(garde.e);
        if (rang < 0) return;
        setR(garde.r);
        setPos(rang);
      })
      .catch((erreur: unknown) => console.warn(`Parcours en cours illisible : ${String(erreur)}`))
      .finally(() => actif && setRelu(true));
    return () => {
      actif = false;
    };
  }, [brouillon]);
  useEffect(() => {
    if (brouillon && relu && pos > 1) rangerBrouillon(brouillon, JSON.stringify({ e, r })).catch(() => undefined);
  }, [brouillon, relu, pos, e, r]);

  // L'ouverture passe seule après 2,3 s (ou au toucher).
  useEffect(() => {
    if (e !== 'ouverture') return;
    const t = setTimeout(suivant, 2300);
    return () => clearTimeout(t);
  }, [e]);

  // `tete` (la jauge et la scène) reste hors de la clé de l'écran : d'une question à l'autre, la
  // statue n'est pas reconstruite (sinon elle clignote et rate la montée de la couleur).
  const page = (contenu: ReactNode, sansHaut = true, tete?: ReactNode) => (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.page, sansHaut && { paddingTop: marges.top }]}>
      {tete}
      <View key={e} style={tete ? null : styles.ecran}>{contenu}</View>
    </KeyboardAvoidingView>
  );
  const haut = <Haut pc={pc} onRetour={retour} haut={Math.max(14, marges.top)} />;

  // Fin du parcours. En essai : retour au Profil, rien n'est gardé. Pour un proche : santé et pacte
  // sur le téléphone, le reste au casier, puis son programme de base ; une erreur s'affiche en clair.
  const entrer = async () => {
    if (!enregistre) {
      if (router.canGoBack()) router.back();
      else router.replace('/aujourdhui');
      return;
    }
    setEnvoi({ enCours: true });
    try {
      if (!compte) throw new Error('aucun compte connecté');
      const tel = pourLeTelephone(r, new Date().toISOString());
      if (tel.sante) await rangerReglage(`sante|${compte}`, JSON.stringify(tel.sante));
      if (tel.pacte) await rangerReglage(`pacte|${compte}`, JSON.stringify(tel.pacte));
      // Le programme d'abord : si l'app est coupée entre les deux, l'accueil reprend au lieu de finir sans programme.
      await choisirProgrammeDeBase({ cle: choisir(r), objectif: r.objectif, niveau: r.niveau as Niveau, jours: r.jours, jourLong: r.jourLong, piste: r.piste });
      const { error } = await supabase.rpc('terminer_accueil', pourLeCasier(r));
      if (error) throw new Error(error.message);
      await actualiser(); // la prudence vient d'être donnée au casier : elle change les séances
      if (brouillon) await effacerBrouillon(brouillon).catch(() => undefined);
      await finirAccueil(r.prenom ?? '', r.sexe === 'f' ? 'femme' : 'homme', r.sport);
      void bibliotheque.actualiser(); // et les fiches permises
      // La première fois sur cet iPhone, le tuto ; il reste ensuite dans le profil.
      router.replace((await lireReglage(`tuto|${compte}`).catch(() => null)) ? '/semaine' : '/tuto');
    } catch (erreur) {
      const detail = erreur instanceof Error ? erreur.message : String(erreur);
      setEnvoi({ enCours: false, erreur: `Ton programme n’est pas enregistré (${detail}). Vérifie ton réseau et touche encore « Entrer dans l’app ».` });
    }
  };

  // ——— Écrans d'information ———
  if (e === 'ouverture') {
    return page(
      <Touchable libelle={`${MARQUE}, toucher pour commencer`} onPress={suivant} style={styles.ouverture}>
        <ReAnimated.Image entering={arrivee(0)} source={ICONE_APP} style={styles.iconeApp} />
        <ReAnimated.Text entering={arrivee(7)} style={[styleTitre(44), { color: ENCRE, lineHeight: 46 }]}>{MARQUE}</ReAnimated.Text>
        <ReAnimated.Text entering={arrivee(12)} style={[styleTexte(15), { color: DOUX }]}>L’entraînement entre proches.</ReAnimated.Text>
      </Touchable>,
    );
  }

  if (e === 'bienvenue') {
    return page(
      <>
        <Scene style={{ marginTop: 24 }}><DuoFigures fantome={false} /></Scene>
        <ReAnimated.View entering={arrivee(4)} style={styles.question}>
          <Text style={styles.titre}>Ton programme, à ton niveau.</Text>
          <Text style={styles.sous}>Quelques questions, trois minutes, et {MARQUE} te prépare douze semaines d’entraînement.</Text>
        </ReAnimated.View>
        <Bas bas={bas} style={{ paddingTop: 22 }}>
          <Bouton titre="Commencer" onPress={suivant} />
          {enregistre && !compte && <Lien titre="J’ai déjà un compte" onPress={() => router.replace('/?connexion=1')} />}
          {refaire === '1' && <Lien titre="Garder mon programme" onPress={() => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'))} />}
        </Bas>
      </>,
    );
  }

  if (e === 'invitation') {
    return page(<Invitation r={r} bas={bas} essai={!enregistre} inscrit={enregistre && !!compte} rejoindre={rejoindre} onFini={(code) => { maj({ invitation: code }); suivant(); }} />);
  }

  if (e === 'groupe') {
    return page(
      <>
        <Milieu>
          <Entete icone={I.groupe} titre="Ce que ton équipe verra" sous={`L’équipe de ${HOTE}. Pour s’encourager, pas pour se comparer.`} />
          <Carte rang={1} style={styles.liste}>
            <Ligne ico={<Pastille ok />} titre="Ils voient" sous="Ton portrait, tes séances faites (le jour et le type), tes statues, tes cours réservés." />
            <Ligne ico={<Pastille ok={false} />} titre="Jamais" sous="Tes gênes, ton âge, ta taille, ton poids, tes charges, tes temps, tes notes, ton pacte, ni une séance manquée." separe />
          </Carte>
        </Milieu>
        <Bas bas={bas}><Bouton titre="D’accord" onPress={suivant} /></Bas>
      </>,
    );
  }

  if (e === 'plan') {
    const etapes = [['Fais connaissance', 'Ton sport, ton niveau, tes jours.'], ['Donne tes repères', 'Quelques chiffres. Une estimation suffit.'], ['Signe ton pacte', 'Une promesse à toi-même. Personne d’autre ne la voit.'], ['Réveille ton avatar', 'Il prend vie, avec tes douze semaines prêtes.']];
    return page(
      <>
        <Milieu>
          <Entete icone={I.etoiles} titre="Construisons ta version" sous="Quatre étapes, environ trois minutes." />
          <Carte rang={1} style={styles.liste}>
            {etapes.map(([t, s], i) => (
              <View key={t} style={styles.frise}>
                {i < etapes.length - 1 && <View style={styles.friseTrait} />}
                <View style={[styles.friseRond, i === 0 && styles.friseRondPremier]}>
                  <Text style={[styleTexte(14, true), { color: i === 0 ? ENCRE : '#fff', lineHeight: 18 }]}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1, marginTop: 3 }}>
                  <Text style={styles.ligneTitre}>{t}</Text>
                  <Text style={styles.ligneSous}>{s}</Text>
                </View>
              </View>
            ))}
          </Carte>
        </Milieu>
        <Bas bas={bas}><Bouton titre="C’est parti" onPress={suivant} /></Bas>
      </>,
    );
  }

  if (e === 'apparition') {
    return page(
      <>
        <ReAnimated.View entering={arrivee(8)} style={styles.question}>
          <Text style={styles.titre}>Te voilà, {r.prenom}.</Text>
          <Text style={styles.sous}>Pour l’instant, une statue. Chaque réponse lui rend un peu de vie.</Text>
        </ReAnimated.View>
        <Bas bas={bas} style={{ paddingTop: 22 }}><Bouton titre="Continuer" onPress={suivant} /></Bas>
      </>,
      false,
      <>{haut}<Scene><Statue cle={cleAvatar(r)} h={h} apparait /></Scene></>,
    );
  }

  if (e === 'consentement') {
    return page(
      <>
        {haut}
        <Milieu>
          <Entete icone={I.bouclier} titre="Tes infos santé restent sur ce téléphone" sous="Gênes, âge, taille et poids servent seulement à adapter tes séances." />
          <Carte rang={1} style={styles.liste}>
            <Ligne ico={<Ico d={I.tel} />} titre={surAppareil('Gardées sur cet iPhone')} sous="Seul un oui ou non « une gêne » part, pour te donner des exercices plus doux." />
            <Ligne ico={<Ico d={I.oeil} />} titre="Invisibles pour ton équipe" sous="Ni la personne qui t’a invité." separe />
            <Ligne ico={<Ico d={I.cadenas} />} titre="Effaçables à tout moment" sous="Dans Profil." separe />
          </Carte>
          <Carte rang={2} style={styles.accord}>
            <Text style={[styleTexte(15, true), { flex: 1, color: ENCRE }]}>J’accepte que {MARQUE} utilise ces infos pour adapter mes séances.</Text>
            <Switch
              value={!!r.consent}
              onValueChange={(v) => { Haptics.selectionAsync(); maj({ consent: v }); }}
              trackColor={{ true: ENCRE, false: 'rgba(12,13,16,0.14)' }}
              accessibilityLabel="J’accepte l’usage de mes infos santé"
            />
          </Carte>
        </Milieu>
        <Bas bas={bas}>
          <Bouton titre="Continuer" onPress={suivant} desactive={!r.consent} />
          <Lien titre="Passer ces questions" onPress={() => {
            setR((a) => ({ ...a, consent: false, genes: [], mesures: { ...a.mesures, age: undefined, taille: undefined, poids: undefined } }));
            suivant();
          }} />
        </Bas>
      </>,
      false,
    );
  }

  if (e === 'analyse') return page(<Analyse r={r} bas={bas} reduit={reduit} onSuite={suivant} />);

  if (e === 'pacte') {
    return page(
      <Pacte r={r} signe={signe} bas={bas} onTexte={(pacte) => maj({ pacte })} onSigne={(pacte) => { maj({ pacte }); setSigne(true); }} onSuite={suivant} />,
    );
  }

  if (e === 'eveil') return page(<Eveil r={r} h={h} reduit={reduit} haut={Math.max(24, marges.top)} bas={bas} envoi={envoi} onVoir={entrer} />, false);

  // ——— Les questions, devant la statue ———
  const qs = f.filter((x) => !(ECRANS as readonly string[]).includes(x));
  const precedente = qs[qs.indexOf(e) - 1];
  const texteBulle = precedente ? reponse(r, precedente) : '';
  const avecStatue = f.indexOf('apparition') < pos;
  const mesure = mesureDe(e);
  let figure: ReactNode;
  if (avecStatue) figure = <Statue cle={cleAvatar(r)} h={h} cible={mesure?.type === 'rec' ? REC_ZONE[mesure.cle as CleRecord] : null} />;
  else if (!r.sexe || e === 'sexe') figure = <DuoFigures fantome />;
  else figure = <Fantome femme={r.sexe === 'f'} />;
  const tete = <>{haut}<Scene bulle={texteBulle ? <Bulle texte={texteBulle} /> : undefined}>{figure}</Scene></>;

  const choix = (items: { v: string; titre: string; sous?: string; icone?: string }[], choisi: (v: string) => void) => (
    <View style={{ gap: 8 }}>
      {items.map((it, i) => (
        <ReAnimated.View key={it.v} entering={arrivee(i)}>
          <Touchable libelle={it.titre} onPress={() => choisi(it.v)} style={[styles.carte, styles.choix]}>
            {it.icone && <View style={styles.pastilleSport}><Ico d={it.icone} /></View>}
            <View style={{ flex: 1 }}>
              <Text style={styles.ligneTitre}>{it.titre}</Text>
              {it.sous && <Text style={[styleTexte(13), { color: DOUX }]}>{it.sous}</Text>}
            </View>
          </Touchable>
        </ReAnimated.View>
      ))}
    </View>
  );

  let saisie: ReactNode = null;
  let boutons: ReactNode = null;
  if (e === 'prenom') {
    return page(<Prenom r={r} bas={bas} libre={enregistre && !profil ? prenomLibre : undefined} onFini={(prenom) => { setR((a) => ({ ...a, prenom, pacte: undefined })); suivant(); }} />, false, <>{haut}<Scene>{figure}</Scene></>);
  } else if (e === 'sexe') {
    saisie = choix([{ v: 'h', titre: 'Homme' }, { v: 'f', titre: 'Femme' }, { v: 'n', titre: 'Je préfère ne pas dire' }], (v) => { maj({ sexe: v as Sexe }); suivant(); });
  } else if (e === 'sport') {
    saisie = choix(SPORTS.map((s) => ({ v: s.v, titre: s.t, sous: s.s, icone: I[s.v] })), (v) => {
      setR((a) => changerDeSport(a, v as Sport));
      suivant();
    });
  } else if (e === 'objectif' && r.sport) {
    saisie = choix(OBJECTIFS[r.sport].map(([v, t]) => ({ v, titre: t })), (v) => { maj({ objectif: v }); suivant(); });
  } else if (e === 'niveau') {
    saisie = choix(NIVEAUX.map(([v, t, s]) => ({ v, titre: t, sous: s })), (v) => { maj({ niveau: v }); suivant(); });
  } else if (e === 'jours') {
    saisie = (
      <View>
        <View style={styles.semaine}>
          {JOURS.map((j, k) => {
            const pris = r.jours.includes(k);
            return (
              <Touchable key={j} libelle={`${j}${pris ? ', choisi' : ''}`} onPress={() => setR((a) => ({ ...a, pacte: undefined, jours: pris ? a.jours.filter((x) => x !== k) : [...a.jours, k], jourLong: pris && a.jourLong === k ? undefined : a.jourLong }))} style={[styles.carte, styles.jour, pris && styles.pris]}>
                <Text style={[styleTexte(15, true), { color: pris ? '#fff' : ENCRE }]}>{j[0]}</Text>
              </Touchable>
            );
          })}
        </View>
        <Text style={styles.compte}>{texteJours(r.jours.length)}</Text>
      </View>
    );
    boutons = <Bouton titre="Continuer" onPress={suivant} desactive={!joursValides(r.jours.length)} />;
  } else if (e === 'jourLong') {
    const jours = [...r.jours].sort((a, b) => a - b).map((k) => ({ v: String(k), titre: JOURS[k] }));
    saisie = choix([...jours, { v: 'aucun', titre: 'Peu importe' }], (v) => { maj({ jourLong: v === 'aucun' ? null : Number(v) }); suivant(); });
  } else if (e === 'piste') {
    saisie = choix([{ v: 'oui', titre: 'Oui' }, { v: 'non', titre: 'Non', sous: 'Ta séance rapide se fera sur route, en temps' }], (v) => { maj({ piste: v === 'oui' }); suivant(); });
  } else if (e === 'genes') {
    saisie = (
      <View style={styles.chips}>
        {['Aucune', ...ZONES].map((z) => {
          const pris = r.genes.includes(z);
          return (
            <Touchable key={z} libelle={`${z === 'Aucune' ? 'Aucune gêne' : z}${pris ? ', choisi' : ''}`} onPress={() => maj({ genes: basculerGene(r.genes, z) })} style={[styles.carte, styles.chip, pris && styles.pris]}>
              <Text style={[styleTexte(15, true), { color: pris ? '#fff' : ENCRE }]}>{z === 'Aucune' ? 'Aucune gêne' : z}</Text>
            </Touchable>
          );
        })}
      </View>
    );
    boutons = <Bouton titre="Continuer" onPress={suivant} desactive={!r.genes.length} />;
  } else if (mesure) {
    return page(
      <>
        <QuestionTexte r={r} e={e} />
        <Mesurer key={e} depart={valeurDepart(r, mesure.cle, mesure.d)} d={mesure.d} sansReponse={mesure.type === 'rec'} bas={bas}
          onFini={(v) => { setR((a) => ({ ...a, mesures: { ...a.mesures, [mesure.cle]: v } })); suivant(); }} />
      </>,
      false,
      tete,
    );
  }

  return page(
    <>
      <QuestionTexte r={r} e={e} />
      <View style={styles.saisie}>{saisie}</View>
      <Bas bas={bas}>{boutons}</Bas>
    </>,
    false,
    tete,
  );
}

// ——— Morceaux d'écran ———

function Haut({ pc, onRetour, haut }: { pc: Animated.Value; onRetour: () => void; haut: number }) {
  const [largeur, setLargeur] = useState(0);
  const [texte, setTexte] = useState(0);
  useEffect(() => {
    const id = pc.addListener(({ value }) => setTexte(Math.round(value)));
    return () => pc.removeListener(id);
  }, [pc]);
  return (
    <View style={[styles.haut, { paddingTop: haut }]}>
      <Verre rayon={22} style={styles.retour}>
        <Touchable libelle="Revenir à la question précédente" onPress={onRetour} style={styles.retourZone}><Ico d={I.gauche} taille={20} epaisseur={2.4} /></Touchable>
      </Verre>
      <Verre rayon={22} style={{ flex: 1, height: 44 }}>
        <View style={styles.avance} accessible accessibilityRole="progressbar" accessibilityLabel="Ta version se construit" accessibilityValue={{ min: 0, max: 100, now: texte }}>
          <Text style={[styleTexte(13, true), { color: ENCRE }]}>Ta version se construit</Text>
          <Text style={[styleTexte(13, true), { color: ENCRE, fontVariant: ['tabular-nums'] }]}>{texte} %</Text>
          <View style={styles.piste} onLayout={(ev) => setLargeur(ev.nativeEvent.layout.width)}>
            <Animated.View style={{ width: largeur, height: 4, transformOrigin: 'left', transform: [{ scaleX: pc.interpolate({ inputRange: [0, 100], outputRange: [0.0001, 1] }) }] }}>
              <Degrade />
            </Animated.View>
          </View>
        </View>
      </Verre>
    </View>
  );
}

// Dégradé vert → menthe, en aplat sur ce qui prend vie (jauge, repères).
function Degrade() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="vie" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={VERT} />
          <Stop offset="1" stopColor={MENTHE} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" rx={2} fill="url(#vie)" />
    </Svg>
  );
}

function Bulle({ texte }: { texte: string }) {
  return (
    <ReAnimated.View key={texte} entering={arrivee(0)} style={styles.bulleCadre} pointerEvents="none">
      <Verre rayon={20} style={styles.bulle}>
        <View style={[styles.ok, { width: 22, height: 22 }]}><Ico d={I.coche} taille={13} epaisseur={3.2} /></View>
        <Text numberOfLines={1} style={[styleTexte(14, true), { color: ENCRE, lineHeight: 17, flexShrink: 1 }]} accessibilityLabel={`Ta réponse précédente : ${texte}`}>{texte}</Text>
      </Verre>
    </ReAnimated.View>
  );
}

function QuestionTexte({ r, e }: { r: Reponses; e: Etape }) {
  const l = lead(r, e), a = aide(e);
  return (
    <ReAnimated.View entering={arrivee(0)} style={styles.question}>
      {!!l && <Text style={[styleTexte(15, true), { color: DOUX, marginBottom: 4 }]}>{l}</Text>}
      <Text style={styles.q} accessibilityRole="header">{intitule(r, e)}</Text>
      {!!a && <Text style={[styleTexte(14), { color: DOUX, marginTop: 6, textAlign: 'center' }]}>{a}</Text>}
    </ReAnimated.View>
  );
}

function Prenom({ r, bas, libre, onFini }: { r: Reponses; bas: number; libre?: (p: string) => Promise<boolean>; onFini: (p: string) => void }) {
  const [saisie, setSaisie] = useState(r.prenom ?? '');
  const [envoi, setEnvoi] = useState<{ enCours: boolean; pris?: string }>({ enCours: false });
  const valider = async () => {
    const brut = saisie.trim();
    if (!brut || envoi.enCours) return;
    const p = brut[0].toUpperCase() + brut.slice(1);
    setEnvoi({ enCours: true });
    if (!libre || (await libre(p))) return onFini(p);
    setEnvoi({ enCours: false, pris: p });
  };
  return (
    <>
      <QuestionTexte r={r} e="prenom" />
      <View style={styles.saisie}>
        <TextInput
          style={[styles.carte, styles.champ]}
          value={saisie}
          onChangeText={(t) => { setSaisie(t); setEnvoi({ enCours: false }); }}
          placeholder="Ton prénom"
          placeholderTextColor="rgba(12,13,16,0.32)"
          autoComplete="given-name"
          textContentType="givenName"
          autoFocus
          maxLength={30}
          returnKeyType="done"
          onSubmitEditing={valider}
          accessibilityLabel="Ton prénom"
        />
      </View>
      <View style={[styles.bas, { paddingBottom: bas }]}><Bouton titre={envoi.enCours ? 'Un instant…' : 'Continuer'} onPress={valider} desactive={!saisie.trim() || envoi.enCours} />
        {envoi.pris && <Text style={[styles.note, { color: '#C2410C' }]} accessibilityLiveRegion="polite">Il y a déjà {envoi.pris} dans l’app. Ajoute la première lettre de ton nom.</Text>}
      </View>
    </>
  );
}

function Mesurer({ d, depart, sansReponse, bas, onFini }: { d: Parameters<typeof Regle>[0]['d']; depart: number; sansReponse: boolean; bas: number; onFini: (v: number | null) => void }) {
  const valeur = useRef(depart);
  return (
    <>
      <View style={styles.saisie}><Regle d={d} depart={depart} onChange={(v) => { valeur.current = v; }} /></View>
      <View style={[styles.bas, { paddingBottom: bas }]}>
        <Bouton titre="Continuer" onPress={() => onFini(valeur.current)} />
        {sansReponse && <Lien titre="Je ne sais pas" onPress={() => onFini(null)} />}
      </View>
    </>
  );
}

type Rejoindre = (code: string) => Promise<{ ok: true } | { ok: false; probleme: string }>;
const REFUS: Record<string, string> = {
  'invitation-refusee': 'Ce code ne marche pas. Vérifie-le, ou demande un nouveau code à la personne qui t’a invité.',
  reseau: 'Pas de réseau. Réessaie dans un instant.',
  'trop-d-essais': 'Trop d’essais. Attends quelques minutes avant de réessayer.',
};

function Invitation({ r, bas, essai, inscrit, rejoindre, onFini }: { r: Reponses; bas: number; essai: boolean; inscrit: boolean; rejoindre: Rejoindre; onFini: (code: string) => void }) {
  const [code, setCode] = useState(r.invitation ?? '');
  const [envoi, setEnvoi] = useState<{ enCours: boolean; erreur?: string }>({ enCours: false });
  const ok = code.length === 6 && !envoi.enCours;
  const valider = async () => {
    if (essai || inscrit) return onFini(code);
    setEnvoi({ enCours: true });
    const res = await rejoindre(code);
    if (res.ok) onFini(code);
    else setEnvoi({ enCours: false, erreur: REFUS[res.probleme] ?? 'Ça n’a pas marché. Réessaie dans un instant.' });
  };
  // Retour sur cet écran après l'inscription (ou accueil repris plus tard) : le code a déjà servi.
  if (inscrit) {
    return (
      <>
        <Milieu><Entete icone={I.ticket} titre="Tu es dans l’équipe" sous={`Tu fais partie de l’équipe de ${HOTE}.`} /></Milieu>
        <View style={[styles.bas, { paddingBottom: bas }]}><Bouton titre="Continuer" onPress={() => onFini(code)} /></View>
      </>
    );
  }
  return (
    <>
      <Milieu gap={14}>
        <Entete icone={I.ticket} titre="Ton code d’invitation" sous="La personne qui t’a invité te l’a donné. Il te fait entrer dans son équipe." />
        <ReAnimated.View entering={arrivee(1)} style={styles.cases}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[styles.carte, styles.case, i === code.length && styles.caseIci]}>
              <Text style={[styleTexte(24, true), styles.lettre]}>{code[i] ?? ''}</Text>
            </View>
          ))}
          <TextInput
            style={styles.codeCache}
            value={code}
            onChangeText={(t) => { setCode(t.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()); setEnvoi({ enCours: false }); }}
            autoFocus
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={6}
            caretHidden
            accessibilityLabel="Code d’invitation, 6 caractères"
          />
        </ReAnimated.View>
        <View style={[styles.carte, styles.groupe, !ok && { opacity: 0 }]}>
          <View style={{ flexDirection: 'row' }}>
            <View style={[styles.rond, { backgroundColor: '#3B4250' }]}><Text style={styles.rondTexte}>{HOTE[0]}</Text></View>
            <View style={[styles.rond, { backgroundColor: '#FF8A3D', marginLeft: -9 }]}><Text style={styles.rondTexte}>M</Text></View>
          </View>
          <View>
            <Text style={styles.ligneTitre}>L’équipe de {HOTE}</Text>
            <Text style={styles.ligneSous}>Tu rejoins son équipe</Text>
          </View>
        </View>
      </Milieu>
      <View style={[styles.bas, { paddingBottom: bas }]}>
        <Bouton titre={envoi.enCours ? 'Un instant…' : 'Rejoindre l’équipe'} onPress={valider} desactive={!ok} />
        {envoi.erreur ? <Text style={[styles.note, { color: '#C2410C' }]} accessibilityLiveRegion="polite">{envoi.erreur}</Text>
          : essai ? <Text style={styles.note}>Essai : n’importe quel code de 6 caractères marche, rien n’est envoyé.</Text> : null}
      </View>
    </>
  );
}

function Analyse({ r, bas, reduit, onSuite }: { r: Reponses; bas: number; reduit: boolean; onSuite: () => void }) {
  const [vus, setVus] = useState(0);
  const [prete, setPrete] = useState(false);
  const [fin] = useState(() => new Animated.Value(0));
  const [barres] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const rep = reperes(r);
  const lignes = [
    `${reponse(r, 'sport')}, ${reponse(r, 'niveau').toLowerCase()}`,
    `${r.jours.length} séances par semaine`,
    r.consent ? (vraiesGenes(r).length ? `On ménage : ${vraiesGenes(r).join(', ').toLowerCase()}` : 'Aucune gêne à ménager') : 'Infos santé non données',
    `Programme : ${PROGRAMMES[choisir(r)]}`,
  ];
  useEffect(() => {
    const ts = lignes.map((_, i) => setTimeout(() => setVus(i + 1), reduit ? 0 : 700 + i * 600));
    ts.push(setTimeout(() => {
      setPrete(true);
      Animated.timing(fin, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    }, reduit ? 0 : 3200));
    barres.forEach((b, i) => Animated.timing(b, { toValue: 1, duration: reduit ? 0 : 1100, delay: reduit ? 0 : 400 + i * 250, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: true }).start());
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <Milieu gap={16}>
        <ReAnimated.View entering={arrivee(0)}>
          <Text style={[styleTexte(14, true), { color: DOUX, textAlign: 'center', marginBottom: 6 }]}>{prete ? 'Prête.' : 'On assemble ta version…'}</Text>
          <Text style={styles.titre}>Ton point de départ, {r.prenom}</Text>
        </ReAnimated.View>
        <Carte rang={1} style={styles.reperes}>
          <Text style={[styleTexte(17, true), { color: ENCRE, textAlign: 'center', lineHeight: 23 }]}>{rep.phrase}</Text>
          {rep.items.map((it, i) => (
            <View key={it.nom} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={[styleTexte(15, true), { color: ENCRE }]}>{it.nom}</Text>
                <Text style={[styleTexte(13, true), { color: DOUX }]}>{it.mot}</Text>
              </View>
              <View style={styles.barreFond}>
                <Animated.View style={{ width: `${it.v * 100}%`, height: 8, transformOrigin: 'left', transform: [{ scaleX: barres[i].interpolate({ inputRange: [0, 1], outputRange: [0.0001, 1] }) }] }}>
                  <Degrade />
                </Animated.View>
              </View>
            </View>
          ))}
          <Text style={[styleTexte(13), { color: DOUX, textAlign: 'center' }]}>Estimé à partir de tes réponses. Ça se précise avec tes séances.</Text>
        </Carte>
        <Carte rang={2} style={styles.liste}>
          {lignes.map((l, i) => (
            <View key={l} style={{ opacity: i < vus ? 1 : 0 }}>
              <Ligne ico={<Pastille ok />} titre={l} separe={i > 0} />
            </View>
          ))}
        </Carte>
      </Milieu>
      <Animated.View style={[styles.bas, { paddingBottom: bas, opacity: fin, transform: [{ translateY: fin.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]} pointerEvents={prete ? 'auto' : 'none'}>
        <Bouton titre="Continuer" onPress={onSuite} />
      </Animated.View>
    </>
  );
}

function Pacte({ r, signe, bas, onTexte, onSigne, onSuite }: { r: Reponses; signe: boolean; bas: number; onTexte: (t: string) => void; onSigne: (t: string) => void; onSuite: () => void }) {
  const texte = r.pacte ?? pacteParDefaut(r, new Date());
  const [hauteur, setHauteur] = useState(90); // la phrase grandit avec son texte (le web ne le fait pas seul)
  const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <>
      <Milieu>
        <Entete icone={I.drapeau} titre="Ton pacte" sous={signe ? 'Signé. Il t’attend dans Profil, les jours où ça coince.' : 'Écrit à partir de tes réponses. Change ce que tu veux : c’est le tien.'} />
        <Carte rang={1} style={styles.contrat}>
          <Text style={[styleTexte(13), { color: DOUX, textAlign: 'center', marginBottom: 10 }]}>{signe ? 'Promesse' : 'Touche le texte pour le modifier'}</Text>
          <TextInput
            style={[styles.phrase, { height: hauteur }]}
            onContentSizeChange={(ev) => setHauteur(Math.max(30, Math.ceil(ev.nativeEvent.contentSize.height)))}
            value={texte}
            onChangeText={onTexte}
            multiline
            editable={!signe}
            maxLength={160}
            scrollEnabled={false}
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            accessibilityLabel="Ton pacte"
          />
          <View style={styles.pied}>
            <Text style={[styleTexte(13, true), { color: DOUX }]}>{r.prenom}</Text>
            <Text style={[styleTexte(13, true), { color: DOUX }]}>{signe ? `Signé le ${date}` : 'Pas encore signé'}</Text>
          </View>
        </Carte>
        <ReAnimated.View entering={arrivee(2)} style={styles.prive}>
          <Ico d={I.cadenas} taille={18} couleur={DOUX} />
          <Text style={[styleTexte(14), { color: DOUX }]}>Rien que pour toi. Personne d’autre ne le voit.</Text>
        </ReAnimated.View>
      </Milieu>
      <ReAnimated.View entering={arrivee(3)}>
        <Empreinte signe={signe} desactive={!texte.trim()} onSigne={() => onSigne(texte.trim())} onLeve={() => setTimeout(onSuite, 520)} />
      </ReAnimated.View>
      <View style={[styles.bas, { paddingBottom: bas }, !signe && { opacity: 0 }]} pointerEvents={signe ? 'auto' : 'none'}>
        <Bouton titre="Continuer" onPress={onSuite} />
      </View>
    </>
  );
}

function Eveil({ r, h, reduit, haut, bas, envoi, onVoir }: { r: Reponses; h: Animated.Value; reduit: boolean; haut: number; bas: number; envoi: { enCours: boolean; erreur?: string }; onVoir: () => void }) {
  const cle = cleAvatar(r);
  const avecFilm = r.sexe !== 'n' && !!FILMS[cle] && !reduit;
  const [reveil, setReveil] = useState(false);
  const [filmLa, setFilmLa] = useState(avecFilm);
  const [film] = useState(() => new Animated.Value(0)); // opacité du film, par-dessus la statue
  const [apres] = useState(() => new Animated.Value(0));
  const [basVu] = useState(() => new Animated.Value(0));
  const filmVu = useRef(false);
  const fini = useRef(false);
  const montrer = (v: Animated.Value) => Animated.timing(v, { toValue: 1, duration: reduit ? 0 : 650, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: true }).start();
  const vibrer = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

  // L'éveil en code : la statue grise reprend sa couleur, éclat menthe, puis le texte.
  const eveilCode = () => {
    setReveil(true);
    vibrer();
    setTimeout(() => { montrer(apres); montrer(basVu); }, reduit ? 0 : 700);
  };
  // Le film est prêt : il couvre la statue, qui s'éveille dessous sans être vue.
  const filmPret = () => {
    filmVu.current = true;
    Animated.timing(film, { toValue: 1, duration: 250, useNativeDriver: true }).start(() => setReveil(true));
  };
  // Fin du film (ou film jamais prêt) : il s'efface sur la statue éveillée.
  const finFilm = () => {
    if (fini.current) return;
    fini.current = true;
    if (!filmVu.current) { setFilmLa(false); eveilCode(); return; }
    Animated.timing(film, { toValue: 0, duration: 700, useNativeDriver: true }).start(() => setFilmLa(false));
    montrer(apres);
    montrer(basVu);
  };

  useEffect(() => {
    if (avecFilm) return;
    const t = setTimeout(eveilCode, reduit ? 0 : 1450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const puces = [PROGRAMMES[choisir(r)], '12 semaines', `${r.jours.length} séances par semaine`];
  return (
    <>
      <Scene style={{ marginTop: haut }}>
        <Statue cle={cle} h={h} reveil={reveil} />
      </Scene>
      {filmLa && FILMS[cle] && <Film source={FILMS[cle] as number} haut={haut} opacite={film} onPret={filmPret} onMilieu={() => { vibrer(); montrer(apres); }} onFin={finFilm} />}
      <Animated.View style={[styles.texteEveil, { opacity: apres, transform: [{ translateY: apres.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
        <Text style={styles.titre}>C’est parti, {r.prenom}.</Text>
        <View style={styles.puces}>
          {puces.map((p) => <View key={p} style={[styles.carte, styles.puce]}><Text style={[styleTexte(13, true), { color: ENCRE }]}>{p}</Text></View>)}
        </View>
      </Animated.View>
      <Animated.View style={[styles.bas, { paddingTop: 22, paddingBottom: bas, opacity: basVu }]}>
        <Bouton titre={envoi.enCours ? 'On prépare ta semaine…' : 'Entrer dans l’app'} onPress={onVoir} desactive={envoi.enCours} />
        {envoi.erreur && <Text style={[styles.note, { color: '#C2410C' }]} accessibilityLiveRegion="polite">{envoi.erreur}</Text>}
      </Animated.View>
    </>
  );
}

// Le film d'éveil (Veo), tourné sur l'ancien fond pastel : on n'en garde que le centre, les bords se
// fondent dans le gris du fond. Il ne joue qu'une fois chargé ; pas prêt en 2,5 s, on s'en passe.
function Film({ source, haut, opacite, onPret, onMilieu, onFin }: { source: number; haut: number; opacite: Animated.Value; onPret: () => void; onMilieu: () => void; onFin: () => void }) {
  const lecteur = useVideoPlayer(source, (p) => { p.loop = false; });
  useEffect(() => {
    let parti = false;
    let milieu: ReturnType<typeof setTimeout> | undefined;
    let secours: ReturnType<typeof setTimeout> | undefined;
    const attente = setTimeout(() => { if (!parti) onFin(); }, 2500);
    const partir = () => {
      if (parti) return;
      parti = true;
      clearTimeout(attente);
      lecteur.play();
      onPret();
      milieu = setTimeout(onMilieu, 2600);
      secours = setTimeout(onFin, 6500);
    };
    if (lecteur.status === 'readyToPlay') partir();
    const etat = lecteur.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') partir();
      if (status === 'error') onFin();
    });
    const fin = lecteur.addListener('playToEnd', onFin);
    return () => { etat.remove(); fin.remove(); clearTimeout(attente); clearTimeout(milieu); clearTimeout(secours); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecteur]);
  return (
    <Animated.View pointerEvents="none" style={[styles.film, { top: haut, opacity: opacite }]}>
      <VideoView player={lecteur} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
      {/* Fondu posé par-dessus (pas de pochoir : identique sur iPhone et sur le web) */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="film" cx="0.5" cy="0.5" rx="0.34" ry="0.46" gradientUnits="objectBoundingBox">
            <Stop offset="0.55" stopColor={THEME.fond} stopOpacity="0" />
            <Stop offset="1" stopColor={THEME.fond} stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#film)" />
      </Svg>
    </Animated.View>
  );
}

function Bas({ children, style, bas }: { children: ReactNode; style?: object; bas: number }) {
  return <View style={[styles.bas, { paddingBottom: bas }, style]}>{children}</View>;
}

function Milieu({ children, gap = 24 }: { children: ReactNode; gap?: number }) {
  // Dans Safari, les barres du navigateur prennent de la hauteur : le contenu défile au lieu de passer sous le bouton du
  // bas (il cachait l'interrupteur de l'accord santé, vu le 23/12).
  if (Platform.OS === 'web') {
    return <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.milieu, styles.milieuDefile, { gap }]} showsVerticalScrollIndicator={false}>{children}</ScrollView>;
  }
  return <View style={[styles.milieu, { gap }]}>{children}</View>;
}

function Entete({ icone, titre, sous }: { icone: string; titre: string; sous: string }) {
  return (
    <ReAnimated.View entering={arrivee(0)} style={{ alignItems: 'center' }}>
      <View style={styles.medaille}><Ico d={icone} taille={30} couleur={MENTHE} epaisseur={1.8} /></View>
      <Text style={styles.titre} accessibilityRole="header">{titre}</Text>
      <Text style={styles.sous}>{sous}</Text>
    </ReAnimated.View>
  );
}

function Carte({ children, rang, style }: { children: ReactNode; rang: number; style?: object }) {
  return <ReAnimated.View entering={arrivee(rang)} style={[styles.carte, style]}>{children}</ReAnimated.View>;
}

function Ligne({ ico, titre, sous, separe = false }: { ico: ReactNode; titre: string; sous?: string; separe?: boolean }) {
  return (
    <View style={styles.ligne}>
      {separe && <View style={styles.separateur} />}
      <View style={styles.ligneIco}>{ico}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.ligneTitre}>{titre}</Text>
        {sous && <Text style={styles.ligneSous}>{sous}</Text>}
      </View>
    </View>
  );
}

function Pastille({ ok }: { ok: boolean }) {
  return ok
    ? <View style={styles.ok}><Ico d={I.coche} taille={14} epaisseur={3.2} /></View>
    : <View style={styles.non}><Ico d={I.croix} taille={13} couleur={DOUX} epaisseur={3} /></View>;
}

function Bouton({ titre, onPress, desactive = false }: { titre: string; onPress: () => void; desactive?: boolean }) {
  return (
    <Touchable libelle={titre} onPress={onPress} desactive={desactive} style={[styles.bouton, desactive && styles.boutonEteint]}>
      <Text style={[styleTexte(17, true), { color: '#fff' }]}>{titre}</Text>
    </Touchable>
  );
}

function Lien({ titre, onPress }: { titre: string; onPress: () => void }) {
  return (
    <Touchable libelle={titre} onPress={onPress} style={styles.lien}>
      <Text style={[styleTexte(15, true), { color: DOUX }]}>{titre}</Text>
    </Touchable>
  );
}

const OMBRE = '0px 0px 0px 0.5px rgba(12,13,16,0.05), 0px 1px 2px rgba(20,30,60,0.05), 0px 12px 28px -16px rgba(20,30,60,0.28)';
const NOIR = { backgroundColor: '#16181E', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.18), 0px 12px 24px -12px rgba(12,13,16,0.55)' };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  ecran: { flex: 1 },
  titre: { ...styleTitre(32), lineHeight: 34, color: ENCRE, textAlign: 'center' },
  sous: { ...styleTexte(15), color: DOUX, textAlign: 'center', maxWidth: 330, alignSelf: 'center', marginTop: 8 },
  q: { ...styleTitre(28), lineHeight: 30, color: ENCRE, textAlign: 'center' },
  carte: { backgroundColor: '#fff', borderRadius: 24, boxShadow: OMBRE },
  bouton: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', ...NOIR },
  boutonEteint: { opacity: 0.22, boxShadow: 'none' },
  lien: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  bas: { paddingTop: 10, paddingHorizontal: 20, gap: 4 },
  note: { ...styleTexte(12), color: DOUX, textAlign: 'center', paddingTop: 4 },
  milieu: { flex: 1, justifyContent: 'center', paddingTop: 28, paddingHorizontal: 20, paddingBottom: 12 },
  milieuDefile: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto' },
  medaille: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 18, ...NOIR, boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.18), 0px 14px 26px -12px rgba(12,13,16,0.55)' },
  liste: { paddingVertical: 4 },
  ligne: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18 },
  separateur: { position: 'absolute', top: 0, right: 0, left: 56, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(12,13,16,0.12)' },
  ligneIco: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  ligneTitre: { ...styleTexte(16, true), lineHeight: 21, color: ENCRE },
  ligneSous: { ...styleTexte(14), lineHeight: 20, color: DOUX, marginTop: 1 },
  ok: { width: 24, height: 24, borderRadius: 12, backgroundColor: MENTHE, alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0px 0px 0px 1px rgba(12,13,16,0.12)' },
  non: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#EEF0F3', alignItems: 'center', justifyContent: 'center' },
  ouverture: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  iconeApp: { width: 120, height: 119, marginBottom: 6 },
  question: { paddingTop: 14, paddingHorizontal: 20, alignItems: 'center' },
  saisie: { paddingTop: 18, paddingHorizontal: 20 },
  champ: { height: 58, paddingHorizontal: 20, ...styleTexte(18, true), color: ENCRE, textAlign: 'center' },
  choix: { minHeight: 58, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pastilleSport: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF0F3', alignItems: 'center', justifyContent: 'center' },
  semaine: { flexDirection: 'row', gap: 6 },
  jour: { flex: 1, aspectRatio: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  pris: { ...NOIR, boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.18)' },
  compte: { ...styleTexte(14, true), color: DOUX, textAlign: 'center', marginTop: 12, minHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  haut: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 4, zIndex: 3 },
  retour: { width: 44, height: 44 },
  retourZone: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avance: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 6 },
  piste: { position: 'absolute', left: 16, right: 16, bottom: 8, height: 4, borderRadius: 2, backgroundColor: 'rgba(12,13,16,0.08)', overflow: 'hidden' },
  bulleCadre: { position: 'absolute', top: 8, left: 20, right: 20, alignItems: 'center', zIndex: 2 },
  bulle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 7, paddingRight: 14, maxWidth: '100%' },
  cases: { flexDirection: 'row', gap: 8 },
  case: { flex: 1, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  lettre: { alignSelf: 'stretch', textAlign: 'center', color: ENCRE, lineHeight: 30 }, // toute la case : à sa juste largeur, l'iPhone efface un « I »
  caseIci: { boxShadow: `inset 0px 0px 0px 2px ${ENCRE}, ${OMBRE}` },
  codeCache: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.011, color: 'transparent', fontSize: 16 },
  groupe: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 18 },
  rond: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#fff' },
  rondTexte: { ...styleTexte(14, true), lineHeight: 18, color: '#fff' },
  frise: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', paddingVertical: 14, paddingHorizontal: 18 },
  friseTrait: { position: 'absolute', left: 31, top: 46, bottom: -14, width: 2, backgroundColor: 'rgba(12,13,16,0.1)' },
  friseRond: { width: 28, height: 28, borderRadius: 14, backgroundColor: ENCRE, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  friseRondPremier: { backgroundColor: MENTHE, boxShadow: 'inset 0px 0px 0px 1px rgba(12,13,16,0.14)' },
  accord: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18 },
  reperes: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 16, gap: 14 },
  barreFond: { height: 8, borderRadius: 4, backgroundColor: 'rgba(12,13,16,0.07)', overflow: 'hidden' },
  contrat: { padding: 20 },
  phrase: { ...styleTitre(26), lineHeight: 30, letterSpacing: -0.52, color: ENCRE, textAlign: 'center', padding: 0 },
  pied: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(12,13,16,0.16)' },
  prive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  film: { position: 'absolute', left: 0, width: '100%', aspectRatio: 9 / 16, zIndex: 3 },
  texteEveil: { paddingTop: 6, paddingHorizontal: 20, alignItems: 'center' },
  puces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 },
  puce: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18 },
});

