// Les écrans de l'app tels que le petit téléphone du tuto les montre, avec une semaine et une équipe inventées. Aujourd'hui,
// la barre, les cartes et l'équipe en grand sont ceux de l'app ; le reste est redessiné ici avec les mêmes éléments, parce
// que la vraie page lit le programme ou le casier. Une page change dans l'app ? Regarder si son double d'ici doit suivre.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { PORTRAITS, type Portrait } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, MENTHE, SUR_MENTHE, THEME, VERT } from '../../apparence/themes';
import { direLaSeance } from '../../regles/base';
import { EXEMPLE, optionsDe, QUESTIONS, refusDe, type EtatTuto, type Geste, type JourTuto, type Tuto } from '../../regles/tuto';
import { CarteForme, CarteSeance, EcranFeuille, LigneSouci, PageAccueil, type JourScene } from '../Accueil';
import { BarreOnglets, cacherLaBarre, ONGLETS } from '../BarreOnglets';
import { Carte } from '../Carte';
import { CarteJour, type JourVu } from '../CarteJour';
import { Choix } from '../Choix';
import { useMouvementReduit } from '../Defilement';
import { EquipeEnGrand } from '../EquipeEnGrand';
import { Fermer } from '../Fermer';
import { Fondu } from '../Fondu';
import { Icone } from '../Icone';
import { Vignette } from '../Illustration';
import { Points } from '../Points';
import { Portable } from '../Portable';
import { FondPose, PoseGrande, posesDe, PosesDAvance, useBoucle, useLot } from '../PoseGrande';
import { SceneFixe } from '../SceneRelief';
import { Touchable } from '../Touchable';
import { Verre } from '../Verre';
import { Cible, Doigt, LARGEUR } from './repere';

export type Moi = { prenom: string; sexe: 'homme' | 'femme'; visage: ImageSourcePropType; tenue: Portrait };
export type PropsEcran = {
  e: EtatTuto;
  etape: number;
  attendu: Geste | null;
  montre: Geste | null;
  h: number; // hauteur du petit écran, en vrais points
  k: number; // sa réduction
  moi: Moi;
  faire: (geste: Geste, valeur?: string | number) => void;
  rate: () => void; // un bouton que le tuto n'attend pas
};

export const HAUT = 59; // l'îlot
const BAS = 34; // le trait d'accueil

// ───────────── Aujourd'hui ─────────────

const EXOS_DU_JOUR = [
  { cle: 'a', numero: 41, nom: 'Curl biceps' },
  { cle: 'b', numero: 14, nom: 'Soulevé de terre sur une jambe' },
  { cle: 'c', numero: 30, nom: 'Rowing buste penché' },
  { cle: 'd', numero: 28, nom: 'Soulevé de terre jambes tendues' },
];

function Journee({ e, attendu, moi, faire, rate }: PropsEcran) {
  const [defilement] = useState(() => new Animated.Value(0));
  const [actif, setActif] = useState(0);
  // Demain est vu : l'écran revient de lui-même à aujourd'hui, pour le geste suivant.
  useEffect(() => {
    if (actif === 0 || attendu === 'jour') return;
    const retour = setTimeout(() => setActif(0), 1100);
    return () => clearTimeout(retour);
  }, [actif, attendu]);
  const jours: JourScene[] = e.jours.map((j, i) => ({
    scene: { cle: String(i), decor: j.decor ?? (j.sorte === 'cours' ? 'salle' : 'repos'), mot: j.mot, libelle: j.titre },
    date: i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : `${j.nom} ${j.n}`,
    aujourdhui: i === 0,
    titre: j.titre,
    detail: j.detail ?? 'Rien à faire, c’est prévu',
    action: j.sorte === 'repos' ? null : { libelle: i === 0 ? 'Commencer' : j.sorte === 'course' ? 'Voir la course' : 'Voir la séance', commencer: i === 0, onPress: rate },
  }));
  return (
    <>
      <EcranFeuille
        defilement={defilement}
        onSuite={() => faire('monter')}
        accueil={
          <PageAccueil
            sexe={moi.sexe}
            jours={jours}
            actif={actif}
            onActif={(i) => {
              setActif(i);
              if (i > actif) faire('jour');
            }}
            imageProfil={moi.visage}
            onProfil={() => faire('profil')}
            forme={{ couleur: null, titre: 'Ta forme', onPress: rate }}
            autre={null}
          />
        }
      >
        <CarteForme forme={null} onPress={rate} />
        <CarteSeance titre={e.jours[0].titre} detail={e.jours[0].detail} faite={false} exercices={EXOS_DU_JOUR} onPress={rate} />
        <LigneSouci onPress={rate} />
      </EcranFeuille>
      <Barre onglet="aujourdhui" />
    </>
  );
}

const Barre = ({ onglet }: { onglet: string }) => <BarreOnglets state={{ index: ONGLETS.findIndex((o) => o.nom === onglet), routes: ONGLETS.map((o) => ({ key: o.nom, name: o.nom })) }} />;

// ───────────── La séance ─────────────

type Exo = { numero: number; nom: string; dose: string; unite: string };
const EXOS: (Exo & { facile?: Exo })[] = [
  { numero: 41, nom: 'Curl biceps', dose: '12', unite: 'répétitions' },
  { numero: 14, nom: 'Soulevé de terre sur une jambe', dose: '8', unite: 'par jambe', facile: { numero: 28, nom: 'Soulevé de terre jambes tendues', dose: '10', unite: 'répétitions' } },
  { numero: 30, nom: 'Rowing buste penché', dose: '10', unite: 'répétitions' },
];
const exoDe = (e: EtatTuto): Exo => (e.facile && EXOS[e.exo].facile) || EXOS[e.exo];

function Mouvement({ numero, haut, bas, h, sexe }: { numero: number; haut: number; bas: number; h: number; sexe: Moi['sexe'] }) {
  const poses = posesDe(useLot(sexe), numero);
  const opacites = useBoucle(poses.length, useMouvementReduit());
  const cadre = { haut, hauteur: h - bas - haut, largeur: LARGEUR, ecran: h };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <FondPose poses={poses} opacites={opacites} cadre={cadre} />
      <PoseGrande poses={poses} opacites={opacites} cadre={cadre} />
    </View>
  );
}

function RondVerre({ icone, libelle, onPress }: { icone: 'info-circle' | 'arrows-exchange' | 'chevron-down' | 'plus'; libelle: string; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress}>
      <Verre rayon={22} style={styles.rond}>
        <Icone nom={icone} couleur={THEME.texte} epaisseur={icone === 'plus' ? 2.2 : 1.8} />
      </Verre>
    </Touchable>
  );
}

function Seance({ e, h, moi, faire, rate }: PropsEcran) {
  const exo = exoDe(e);
  const { facile } = EXOS[e.exo];
  const lot = useLot(moi.sexe);
  const reduit = useMouvementReduit();
  const [montee] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (e.choix) Animated.timing(montee, { toValue: 1, duration: reduit ? 0 : 380, useNativeDriver: true }).start();
  }, [e.choix, montee, reduit]);
  return (
    <View style={styles.plein}>
      <Mouvement numero={exo.numero} haut={HAUT + 62} bas={exo.nom.length > 20 ? 246 : 214} h={h} sexe={moi.sexe} />
      {/* Les poses qui viennent sont déjà chargées : rien ne clignote */}
      <PosesDAvance poses={[14, 28].flatMap((n) => posesDe(lot, n))} />
      <View style={[styles.haut, { top: HAUT + 2 }]}>
        <Verre rayon={22} style={styles.puce}><Text style={[styleTexte(16, true), { color: THEME.texte }]}>Force · tour 1</Text></Verre>
        <RondVerre icone="chevron-down" libelle="Mettre en pause et sortir" onPress={rate} />
      </View>
      <View style={styles.segments}>
        {Array.from({ length: 8 }, (_, i) => <View key={i} style={[styles.segment, (i === 3 || i === 6) && { marginLeft: 6 }, { backgroundColor: i === e.exo ? '#FF6A2B' : i < e.exo ? THEME.texte : encre(0.16) }]} />)}
      </View>
      <View style={styles.colonne}>
        <Cible geste="info" rayon={22}><RondVerre icone="info-circle" libelle={`Comment faire : ${exo.nom}`} onPress={() => faire('info')} /></Cible>
        {facile && <Cible geste="autre" rayon={22}><RondVerre icone="arrows-exchange" libelle="Choisir une autre version" onPress={() => faire('autre')} /></Cible>}
      </View>
      <View style={styles.bas}>
        <Text style={[styleTitre(28), { color: THEME.texte }]}>{exo.nom}</Text>
        <View style={styles.dose}>
          <Text allowFontScaling={false} style={[styleTitre(92, true), { color: THEME.texte, lineHeight: undefined, marginBottom: -15 }]}>{exo.dose}</Text>
          <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{exo.unite}</Text>
        </View>
        <View style={styles.boutons}>
          <Cible geste="fait" rayon={32} style={{ flex: 1 }}>
            <Touchable libelle={`Fait : ${exo.nom}`} onPress={() => faire('fait')} style={styles.fait}>
              <Icone nom="check" couleur={THEME.surAccent} taille={24} epaisseur={2.4} />
              <Text style={[styleTexte(19, true), { color: THEME.surAccent }]}>Fait</Text>
            </Touchable>
          </Cible>
          <Touchable libelle="Passer" onPress={rate}>
            <Verre rayon={32} style={styles.passer}>
              <Vignette numero={EXOS[e.exo + 1].numero} nom="" largeur={52} hauteur={52} rayon={26} />
              <Text style={[styleTexte(14, true), { color: THEME.texte, flex: 1, textAlign: 'center' }]}>Passer</Text>
            </Verre>
          </Touchable>
        </View>
      </View>
      {e.choix && facile && (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, styles.voile, { opacity: montee }]} />
          <Animated.View style={[styles.versions, { transform: [{ translateY: montee.interpolate({ inputRange: [0, 1], outputRange: [360, 0] }) }] }]}>
            <Text style={[styleTitre(26), { color: THEME.texte }]}>Une autre version ?</Text>
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 4, marginBottom: 24 }]}>Pour le même temps.</Text>
            <Cible geste="facile" rayon={22}><Version titre="Plus facile" exo={facile} onPress={() => faire('facile')} /></Cible>
            <View style={{ height: 16 }} />
            <Version titre="Prévue" exo={EXOS[e.exo]} choisie onPress={rate} />
          </Animated.View>
        </>
      )}
    </View>
  );
}

function Version({ titre, exo, choisie = false, onPress }: { titre: string; exo: Exo; choisie?: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={`${titre} : ${exo.nom}`} choisi={choisie} onPress={onPress} style={styles.version}>
      <View style={{ flex: 1 }}>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]} numberOfLines={1}>{exo.nom}</Text>
        <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{titre} · {exo.dose} {exo.unite}</Text>
      </View>
      {choisie && <Icone nom="check" couleur={THEME.texte} epaisseur={2.4} />}
    </Touchable>
  );
}

const PAS = ['Haltères devant toi, genoux à peine pliés.', 'Pousse les fesses en arrière, le dos reste droit.', 'Remonte en serrant les fessiers.'];

function Fiche({ e, h, moi, rate }: PropsEcran) {
  const exo = exoDe(e);
  const [bas, setBas] = useState(260);
  return (
    <View style={styles.plein}>
      <Mouvement numero={exo.numero} haut={HAUT} bas={bas - 20} h={h} sexe={moi.sexe} />
      <View style={[styles.haut, { top: HAUT + 2, justifyContent: 'flex-end' }]}><Fermer onPress={rate} /></View>
      <View style={styles.fiche} onLayout={(ev) => setBas(ev.nativeEvent.layout.height)}>
        <Text style={[styleTitre(26), { color: THEME.texte, marginBottom: 16 }]}>{exo.nom}</Text>
        {PAS.map((t, i) => (
          <View key={t} style={styles.pas}>
            <View style={styles.numero}><Text style={[styleTexte(15, true), { color: THEME.surAccent }]}>{i + 1}</Text></View>
            <Text style={[styleTexte(16), { color: THEME.texte, flex: 1, paddingTop: 4 }]}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ───────────── La semaine et le cours réservé ─────────────

function vuDe(j: JourTuto, i: number): JourVu {
  const cours = j.sorte === 'cours';
  return { cle: String(i), date: i === 0 ? 'Aujourd’hui' : `${j.nom.slice(0, 3)}. ${j.n}`, titre: j.titre, detail: j.detail, decor: j.decor, grand: i === 0, icone: cours ? 'calendar-week' : undefined };
}

function Semaine({ e, montre, k, moi, faire, rate }: PropsEcran) {
  const { levee } = e;
  const liste = useRef<ComponentRef<typeof View>>(null);
  const haut = useRef(0); // le haut de la liste sur le vrai écran, mesuré quand on décolle la séance
  const [cadres, setCadres] = useState<Record<number, { y: number; h: number }>>({});
  const [vise, setVise] = useState<number | null>(null);
  const enTri = levee !== null;
  useEffect(() => {
    cacherLaBarre(enTri);
    return () => cacherLaBarre(false);
  }, [enTri]);
  const sous = (y: number): number | null => {
    const ici = (y - haut.current) / k;
    const i = e.jours.findIndex((j, n) => n !== levee && !refusDe(j) && cadres[n] && ici > cadres[n].y - 14 && ici < cadres[n].y + cadres[n].h + 14);
    return i < 0 ? null : i;
  };
  const milieu = (i: number) => HAUT_LISTE + (cadres[i] ? cadres[i].y + cadres[i].h / 2 : 0);
  const libre = e.jours.findIndex((j) => !refusDe(j));
  return (
    <View style={styles.plein}>
      <View style={styles.enteteSemaine}>
        <Text allowFontScaling={false} style={[styleTitre(34, true), { color: THEME.texte, flex: 1 }]} numberOfLines={1}>{enTri ? 'Pose-la où ?' : 'Semaine'}</Text>
        {!enTri && (
          <>
            <Verre rayon={22} style={[styles.puce, { paddingHorizontal: 11, gap: 9 }]}>
              <View style={{ transform: [{ rotate: '180deg' }] }}><Icone nom="chevron-right" couleur={THEME.texte} taille={18} epaisseur={2.4} /></View>
              <Text style={[styleTexte(15, true), { color: THEME.texte }]}>28 au 3</Text>
              <Icone nom="chevron-right" couleur={THEME.texte} taille={18} epaisseur={2.4} />
            </Verre>
            <Cible geste="reserver" rayon={22}><RondVerre icone="plus" libelle="Ajouter une séance" onPress={() => faire('reserver')} /></Cible>
          </>
        )}
      </View>
      <View ref={liste} collapsable={false} style={styles.liste}>
        {e.jours.map((j, i) => {
          const accueil = enTri && i !== levee ? { possible: !refusDe(j), vise: vise === i, raison: refusDe(j) } : undefined;
          const carte = <CarteJour jour={{ ...vuDe(j, i), onPress: accueil?.possible ? () => faire('poser', i) : rate }} sexe={moi.sexe} accueil={accueil} />;
          return (
            <View key={i} style={{ zIndex: levee === i ? 5 : 0 }} onLayout={(ev) => {
              const { y, height } = ev.nativeEvent.layout;
              setCadres((c) => ({ ...c, [i]: { y, h: height } }));
            }}>
              {i === 0 && j.sorte === 'gym' ? (
                <Portable
                  reduction={k}
                  levee={levee === i}
                  onLever={() => {
                    liste.current?.measureInWindow((_x, y) => {
                      haut.current = y;
                    });
                    faire('lever');
                  }}
                  onSurvol={(y) => setVise(sous(y))}
                  onLacher={(y) => {
                    const jour = sous(y);
                    setVise(null);
                    if (jour !== null) faire('poser', jour);
                    return jour !== null;
                  }}
                >
                  {carte}
                </Portable>
              ) : carte}
            </View>
          );
        })}
      </View>
      <Barre onglet="semaine" />
      {montre === 'lever' && <Doigt x={292} y={milieu(0) + 20} appui />}
      {montre === 'poser' && <Doigt x={LARGEUR / 2} y={milieu(0)} dy={milieu(libre) - milieu(0)} />}
    </View>
  );
}
const HAUT_LISTE = HAUT + 8 + 44 + 14;

function PhraseCours({ e, faire, rate }: PropsEcran) {
  const [type, jour, heure, chaque] = e.mots;
  const { debut, mot } = direLaSeance(type);
  const pret = [0, 1, 2, 3].every((n) => e.mots[n]);
  const dit = (t: string) => t.split(' ').map((m, i) => <Text key={i} allowFontScaling={false} style={[styleTitre(30, true), { color: THEME.texte }]}>{m}</Text>);
  const trou = (n: number, choisi: string | undefined, vide: string) => {
    const ici = e.ouvert === n && !pret;
    return (
      <View style={[styles.trou, { backgroundColor: ici ? THEME.accent : choisi ? MENTHE : encre(0.065) }]}>
        <Text allowFontScaling={false} numberOfLines={1} style={[styleTitre(30, true), { color: ici ? THEME.surAccent : choisi ? SUR_MENTHE : THEME.texteDoux }]}>{choisi ?? vide}</Text>
      </View>
    );
  };
  return (
    <Feuille>
      <View style={{ alignItems: 'flex-end' }}><Fermer onPress={rate} /></View>
      <View style={styles.phrase}>
        {dit(debut)}
        {trou(0, mot, 'quoi ?')}
        {trou(1, jour, 'quand ?')}
        <View style={styles.motEtPoint}>{dit('à')}{trou(2, heure, 'quelle heure ?')}{dit(',')}</View>
        <View style={styles.motEtPoint}>{trou(3, chaque?.toLowerCase(), 'une fois ?')}{dit('.')}</View>
      </View>
      <Text style={[styleTexte(16, true), { color: THEME.texte, marginBottom: 16 }]}>{QUESTIONS[e.ouvert]}</Text>
      <Cible geste="mot" rayon={22}>
        <View style={styles.options}>
          {optionsDe(e).map((t) => {
            const choisie = e.mots[e.ouvert] === t;
            return (
              <Touchable key={t} libelle={t} choisi={choisie} onPress={() => faire('mot', t)} style={[styles.pastille, choisie && { backgroundColor: THEME.accent }]}>
                <Text style={[styleTexte(15, true), { color: choisie ? THEME.surAccent : THEME.texte }]}>{t.charAt(0).toUpperCase() + t.slice(1)}</Text>
              </Touchable>
            );
          })}
        </View>
      </Cible>
      <Cible geste="ajouter" rayon={29} style={{ marginTop: 20 }}>
        <Touchable libelle="Ajouter la séance" onPress={() => faire('ajouter')} style={[styles.principal, !pret && { opacity: 0.35 }]}>
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Ajouter</Text>
        </Touchable>
      </Cible>
    </Feuille>
  );
}

// ───────────── L'équipe ─────────────

const EQUIPE: { prenom: string; tenue: Portrait; detail: string; faites: number[] }[] = [
  { prenom: 'Léa', tenue: 'hyrox-femme', detail: 'Haut du corps, il y a 1 h', faites: [0] },
  { prenom: 'Tom', tenue: 'piste-homme', detail: 'Course, ce matin', faites: [0, 1] },
  { prenom: 'Inès', tenue: 'piste-femme', detail: 'Course, hier', faites: [1] },
];
const [FAITES, BUT] = [9, 14];

function Equipe({ e, h, moi, faire, rate }: PropsEcran) {
  const pied = HAUT + Math.min(330, h - 372); // deux coéquipiers au-dessus de la barre, le troisième dessous
  const equipe = EQUIPE.map((m) => (m.tenue === moi.tenue ? { ...m, tenue: `salle-${moi.sexe}` as const } : m)); // jamais deux fois la même tenue
  return (
    <View style={styles.plein}>
      <EquipeEnGrand
        nom="Meute"
        plein={FAITES / BUT}
        haut={HAUT + 14}
        bas={pied}
        personnes={[{ id: 'moi', tenue: moi.tenue, libelle: 'Toi' }, ...equipe.map((m) => ({ id: m.prenom, tenue: m.tenue, libelle: m.prenom }))]}
      />
      <View style={[styles.equipe, { top: pied }]}>
        <View style={styles.but}>
          <Text style={[styleTitre(26), { color: THEME.texte }]}>{FAITES} séances sur {BUT}</Text>
          <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>4 jours</Text>
        </View>
        <View style={styles.jauge}>{Array.from({ length: BUT }, (_, i) => <View key={i} style={[styles.case, i < FAITES && { backgroundColor: VERT }]} />)}</View>
        <Carte style={styles.membres}>
          {equipe.map((m, i) => {
            const envoye = i === 0 && e.bravo;
            const bouton = (
              <Touchable libelle={envoye ? `Bravo envoyé à ${m.prenom}` : `Envoyer un bravo à ${m.prenom}`} onPress={i === 0 ? () => faire('bravo') : rate} style={[styles.bravo, envoye && { backgroundColor: MENTHE }]}>
                <Text style={[styleTexte(14, true), { color: envoye ? SUR_MENTHE : THEME.texte }]}>{envoye ? 'Envoyé' : 'Bravo'}</Text>
              </Touchable>
            );
            return (
              <View key={m.prenom} style={[styles.membre, i > 0 && styles.trait]}>
                <Image source={PORTRAITS[m.tenue]} style={styles.visage} />
                <View style={{ flex: 1 }}>
                  <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{m.prenom}</Text>
                  <Text style={[styleTexte(14), { color: THEME.texteDoux }]} numberOfLines={1}>{m.detail}</Text>
                  <Points jours={[0, 1, 2, 3, 4, 5, 6].map((n) => ({ date: String(n), aujourdhui: false, faite: m.faites.includes(n) }))} taille={9} />
                </View>
                {i === 0 ? <Cible geste="bravo" rayon={20}>{bouton}</Cible> : bouton}
              </View>
            );
          })}
        </Carte>
      </View>
      <Barre onglet="equipe" />
    </View>
  );
}

// ───────────── Le profil et le signalement ─────────────

// Une page qui monte : elle laisse voir, en haut, l'écran qu'elle recouvre.
function Feuille({ children, bord = 20 }: { children: ReactNode; bord?: number }) {
  return (
    <View style={styles.plein}>
      <View style={[StyleSheet.absoluteFill, styles.voile]} />
      <View style={[styles.feuille, { padding: bord, paddingBottom: bord && BAS }]}>{children}</View>
    </View>
  );
}

const ligne = (texte: string, fleche = true) => (
  <>
    <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{texte}</Text>
    {fleche && <Icone nom="chevron-right" couleur={THEME.texte} taille={20} />}
  </>
);

function Profil({ moi, h, faire, rate }: PropsEcran) {
  const photo = Math.min(400, h - 390);
  return (
    <Feuille bord={0}>
      <View style={{ height: photo, overflow: 'hidden' }}>
        <SceneFixe sexe={moi.sexe} scene={{ cle: 'moi', decor: 'salle', mot: moi.prenom.toUpperCase(), libelle: moi.prenom }} remonte={60} />
        <Fondu style={styles.fondu} />
      </View>
      <View style={[styles.haut, { top: 16, justifyContent: 'flex-end' }]}><Fermer onPress={rate} /></View>
      <View style={styles.cartes}>
        <Carte style={styles.carte}>
          <Cible geste="signaler" rayon={18} style={styles.large}>
            <Touchable libelle="Signaler un bug ou une idée" onPress={() => faire('signaler')} style={[styles.reglage, { paddingHorizontal: 12 }]}>{ligne('Signaler un bug ou une idée')}</Touchable>
          </Cible>
          <Touchable libelle="Revoir le tuto" onPress={rate} style={[styles.reglage, { marginTop: 8 }]}>{ligne('Revoir le tuto')}</Touchable>
        </Carte>
        <Carte style={styles.carte}>
          <Touchable libelle="Refaire mon parcours" onPress={rate} style={styles.reglage}>{ligne('Refaire mon parcours')}</Touchable>
          <Touchable libelle="Se déconnecter" onPress={rate} style={[styles.reglage, styles.trait]}>{ligne('Se déconnecter', false)}</Touchable>
        </Carte>
      </View>
    </Feuille>
  );
}

const GENRES = [{ valeur: 'bug', libelle: 'Un bug' }, { valeur: 'idee', libelle: 'Une idée' }] as const;

function Signaler({ faire, rate, onEcrit }: PropsEcran & { onEcrit: () => void }) {
  const reduit = useMouvementReduit();
  const [n, setN] = useState(reduit ? EXEMPLE.length : 0);
  const pret = n >= EXEMPLE.length;
  // Le message d'exemple s'écrit tout seul.
  useEffect(() => {
    if (pret) return onEcrit();
    const lettre = setTimeout(() => setN(n + 1), n ? 26 : 650);
    return () => clearTimeout(lettre);
  }, [n, pret, onEcrit]);
  return (
    <Feuille>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <Text allowFontScaling={false} style={[styleTitre(36, true), { color: THEME.texte, flex: 1 }]}>Qu’est-ce qui cloche ?</Text>
        <Fermer onPress={rate} />
      </View>
      <View style={{ marginTop: 18 }}><Choix question="Tu signales" options={GENRES} valeur="bug" onChoisir={rate} /></View>
      <Carte style={styles.message}><Text style={[styleTexte(17), { color: THEME.texte }]} accessibilityLabel={EXEMPLE}>{EXEMPLE.slice(0, n)}</Text></Carte>
      <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 10, marginBottom: 20 }]}>Lu par Curtis et par Claude, l’IA qui répare l’app. N’y mets rien sur ta santé.</Text>
      <Cible geste="envoyer" rayon={30}>
        <Touchable libelle="Envoyer" onPress={() => (pret ? faire('envoyer') : rate())} style={[styles.principal, { height: 60, borderRadius: 30 }, !pret && { opacity: 0.35 }]}>
          <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>Envoyer</Text>
        </Touchable>
      </Cible>
    </Feuille>
  );
}

// ───────────── L'écran demandé ─────────────

export function EcranTuto(props: PropsEcran & { onEcrit: () => void }) {
  switch (props.e.ecran) {
    case 'aujourdhui':
      return <Journee {...props} />;
    case 'encours':
      return <Seance {...props} />;
    case 'mouvement':
      return <Fiche {...props} />;
    case 'semaine':
      return <Semaine {...props} />;
    case 'cours':
      return <PhraseCours {...props} />;
    case 'equipe':
      return <Equipe {...props} />;
    case 'profil':
      return <Profil {...props} />;
    case 'signaler':
      return <Signaler {...props} />;
  }
}

const styles = StyleSheet.create({
  plein: { flex: 1, backgroundColor: THEME.fond },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  haut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  puce: { height: 44, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center' },
  segments: { position: 'absolute', left: 20, right: 20, top: HAUT + 60, flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  colonne: { position: 'absolute', right: 16, top: HAUT + 80, gap: 14 },
  bas: { position: 'absolute', left: 20, right: 20, bottom: BAS },
  dose: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 4 },
  boutons: { flexDirection: 'row', gap: 10, marginTop: 16, marginHorizontal: -4 },
  fait: { height: 64, borderRadius: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: THEME.accent },
  passer: { width: 122, height: 64, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center' },
  voile: { backgroundColor: 'rgba(12,13,16,0.35)' },
  versions: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 24, paddingBottom: BAS + 8, backgroundColor: THEME.fond },
  version: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 14, backgroundColor: THEME.carte },
  fiche: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 38, borderTopRightRadius: 38, paddingHorizontal: 20, paddingTop: 24, paddingBottom: BAS + 6, backgroundColor: THEME.fond },
  pas: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  numero: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent },
  enteteSemaine: { flexDirection: 'row', alignItems: 'center', gap: 10, height: HAUT + 8 + 44, paddingTop: HAUT + 8, paddingLeft: 20, paddingRight: 16, zIndex: 1 },
  liste: { gap: 8, marginTop: 14, marginHorizontal: 16 },
  phrase: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'flex-start', columnGap: 8, rowGap: 7, marginTop: 10 },
  motEtPoint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  trou: { borderRadius: 14, paddingHorizontal: 10, paddingVertical: 3 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pastille: { height: 44, borderRadius: 22, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
  principal: { height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent },
  equipe: { position: 'absolute', left: 16, right: 16 },
  but: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4 },
  jauge: { flexDirection: 'row', gap: 4, marginTop: 9 },
  case: { flex: 1, height: 12, borderRadius: 6, backgroundColor: encre(0.1) },
  membres: { paddingHorizontal: 16, paddingVertical: 4, marginTop: 16 },
  membre: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 11 },
  trait: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: encre(0.14) },
  visage: { width: 48, height: 48, borderRadius: 24 },
  bravo: { height: 40, paddingHorizontal: 15, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: encre(0.065) },
  feuille: { position: 'absolute', left: 0, right: 0, top: HAUT - 3, bottom: 0, borderTopLeftRadius: 36, borderTopRightRadius: 36, overflow: 'hidden', backgroundColor: THEME.fond },
  fondu: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 },
  cartes: { paddingHorizontal: 16, gap: 10 },
  carte: { paddingHorizontal: 18, paddingVertical: 4 },
  large: { marginHorizontal: -12 },
  reglage: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 12 },
  message: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 16, minHeight: 130 },
});

const FEUILLES: readonly string[] = ['cours', 'profil', 'signaler'];
// Les pages qui montent du bas ; les autres arrivent en fondu.
export const monte = (e: EtatTuto) => e.ecran === 'mouvement' || FEUILLES.includes(e.ecran);
// L'heure est blanche sur une photo ou sur l'écran assombri derrière une feuille, noire ailleurs.
export const heureSombre = ({ etat }: Tuto) => etat.ecran !== 'aujourdhui' && !FEUILLES.includes(etat.ecran);
