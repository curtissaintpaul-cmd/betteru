// Onglet Semaine (PRD, sections 8 et 10), d'après la maquette validée par Curtis le 22/12.
//
// On arrive sur la semaine en cours et on glisse vers les autres. Aujourd'hui en grand, ce qui vient en photo, le reste
// (cours, repos, jours passés) en une ligne. Garder le doigt sur un open gym le décolle : on le pose sur un jour en
// menthe, les autres disent pourquoi c'est non (règles de la préparation, regles/programme.ts). Le même choix existe
// sans geste, par le bouton « Déplacer » de la séance.
// Seuls les open gym ont un statut (fait, pas fait, manqué) : c'est ce que l'app propose et valide ; le contenu des
// cours et les courses ne sont pas suivis ici. « Manqué » est neutre, et une validation faite après coup le remplace.
// Un proche note ici les cours qu'il a réservés à la box (feuille /cours) ; il voit aussi ceux de
// son équipe, pour y aller ensemble (choix de Curtis, 18/12).
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runOnJS } from 'react-native-worklets';

import { decorDeCourse, decorDeSalle } from '../../apparence/affiches';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useBibliotheque } from '../../donnees/bibliotheque';
import { useEtat } from '../../donnees/etat';
import { useSeanceDuJour } from '../../donnees/forme';
import { useProgramme } from '../../donnees/programme';
import { coursDeLaSemaine, heureEnClair } from '../../regles/base';
import { compteARebours, joursAvant, objectifsAVenir, resumeSortie, semainePreparation, type ObjectifCourse } from '../../regles/course';
import {
  ajouterJours,
  compteOpenGym,
  deplacable,
  estDeBase,
  exercicesVisibles,
  jourEnClair,
  joursPossibles,
  lundiDe,
  seancesDuJour,
  semainesDuProgramme,
  statutSeance,
  type SeancePrevue,
  type SemaineProgramme,
  type ValidationVue,
} from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { cacherLaBarre, useRemontee } from '../../ui/BarreOnglets';
import { Carte } from '../../ui/Carte';
import { CarteJour, type Accueil, type JourVu } from '../../ui/CarteJour';
import { Chemin } from '../../ui/Chemin';
import { useMouvementReduit } from '../../ui/Defilement';
import { Fondu } from '../../ui/Fondu';
import { Icone } from '../../ui/Icone';
import { dire } from '../../ui/MotBref';
import { GLISSEMENT, RESSORT } from '../../ui/mouvement';
import { useTeinteDuHaut } from '../../ui/teinteDuHaut';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';
import { surAppareil } from '../../ui/appareil';

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS_COURTS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const GLISSE = Platform.OS === 'web' ? undefined : GLISSEMENT;

// « Lun. 30 »
function jourCourt(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number);
  return `${JOURS_COURTS[new Date(a, m - 1, j).getDay()]} ${j}`;
}

// « 21 au 27 », « 28 déc. au 3 »
function semaineCourte(lundi: string): string {
  const [, m1, j1] = lundi.split('-').map(Number);
  const [, m2, j2] = ajouterJours(lundi, 6).split('-').map(Number);
  return m1 === m2 ? `${j1} au ${j2}` : `${j1} ${MOIS_COURTS[m1 - 1]} au ${j2}`;
}

export default function OngletSemaine() {
  const marges = useSafeAreaInsets();
  useTeinteDuHaut();
  const { width: largeur } = useWindowDimensions();
  const { pret, moi, validations } = useEtat();
  const { exercices } = useBibliotheque();
  const { statut, programme, objectifs, actualiser, deplacer } = useProgramme();
  const [actualisation, setActualisation] = useState(false);
  const aujourdhui = jourLocal(new Date());
  const lundi = lundiDe(aujourdhui);

  const semaines = programme ? semainesDuProgramme(programme) : [];
  const indexCourant = Math.max(0, semaines.findIndex((s) => s.du === lundi));
  const [page, setPage] = useState<number | null>(null);
  const pageAffichee = page ?? indexCourant;
  const defilement = useRef<ScrollViewInstance>(null);
  const place = useRef(false);

  // La séance qu'on est en train de déplacer, si elle est toujours déplaçable.
  const [levee, setLevee] = useState<string | null>(null);
  const vues: ValidationVue[] = validations.map((v) => ({ seanceId: v.seanceId, faite: v.faite, date: v.date }));
  const portee = programme?.seances.find((s) => s.id === levee && deplacable(s, vues, aujourdhui));
  const enTri = portee !== undefined;
  useEffect(() => {
    cacherLaBarre(enTri);
    return () => cacherLaBarre(false);
  }, [enTri]);

  const allerA = (index: number) => {
    if (index < 0 || index >= semaines.length) return;
    if (index !== pageAffichee) Haptics.selectionAsync();
    setPage(index);
    defilement.current?.scrollTo({ x: index * largeur, animated: true });
  };
  useRemontee('semaine', () => allerA(indexCourant));

  const rafraichir = async () => {
    setActualisation(true);
    await actualiser();
    setActualisation(false);
  };

  const poser = async (jour: string) => {
    if (!portee) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await deplacer(portee.id, jour);
    setLevee(null);
    dire(`Séance posée ${jourEnClair(jour, aujourdhui).split(' ')[0].toLowerCase()}`);
  };

  if (!moi) return pret ? <Redirect href="/" /> : null;

  const affichee = semaines[pageAffichee];
  return (
    <GestureHandlerRootView style={styles.page}>
      <View style={[styles.entete, { paddingTop: marges.top + 8 }]}>
        <Text accessibilityRole="header" style={[styleTitre(enTri ? 34 : 40), { color: THEME.texte, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{enTri ? 'Pose-la où ?' : 'Semaine'}</Text>
        {enTri ? (
          <Touchable libelle="Laisser la séance à sa place" onPress={() => setLevee(null)}>
            <Verre rayon={22} style={[styles.pilule, { paddingHorizontal: 17 }]}>
              <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Laisser là</Text>
            </Verre>
          </Touchable>
        ) : affichee && (
          <Verre rayon={22} style={styles.pilule}>
            <Touchable libelle="Semaine d’avant" desactive={pageAffichee === 0} onPress={() => allerA(pageAffichee - 1)} style={[styles.fleche, pageAffichee === 0 && { opacity: 0.25 }]}>
              <View style={{ transform: [{ rotate: '180deg' }] }}><Icone nom="chevron-right" couleur={THEME.texte} taille={18} epaisseur={2.4} /></View>
            </Touchable>
            <Text style={[styleTexte(15, true), { color: THEME.texte }]} accessibilityLabel={`Du ${jourEnClair(affichee.du, null)} au ${jourEnClair(ajouterJours(affichee.du, 6), null)}`} accessibilityLiveRegion="polite">{semaineCourte(affichee.du)}</Text>
            <Touchable libelle="Semaine d’après" desactive={pageAffichee === semaines.length - 1} onPress={() => allerA(pageAffichee + 1)} style={[styles.fleche, pageAffichee === semaines.length - 1 && { opacity: 0.25 }]}>
              <Icone nom="chevron-right" couleur={THEME.texte} taille={18} epaisseur={2.4} />
            </Touchable>
          </Verre>
        )}
      </View>

      {!programme ? (
        <Carte style={styles.seule}>
          <Text style={[styleTexte(16), { color: THEME.texte }]}>
            {statut === 'chargement'
              ? 'Ouverture de la semaine…'
              : statut === 'indisponible'
                ? surAppareil('Le programme n’est pas encore sur cet iPhone. Il arrive à la première ouverture avec du réseau.')
                : 'Pas encore de programme. Il arrive avec la prochaine préparation du dimanche.'}
          </Text>
        </Carte>
      ) : (
        <ScrollView
          ref={defilement}
          horizontal
          pagingEnabled
          scrollEnabled={!enTri}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onLayout={() => {
            // Arrivée sur la semaine en cours (une seule fois).
            if (place.current) return;
            place.current = true;
            defilement.current?.scrollTo({ x: pageAffichee * largeur, animated: false });
          }}
          onScroll={(e) => {
            const index = Math.round(e.nativeEvent.contentOffset.x / largeur);
            if (place.current && index !== pageAffichee && index >= 0 && index < semaines.length) setPage(index);
          }}
        >
          {semaines.map((semaine) => (
            <ScrollView
              key={semaine.du}
              style={{ width: largeur }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: marges.bottom + 110 }}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} />}
            >
              <PageSemaine
                semaine={semaine}
                aujourdhui={aujourdhui}
                validations={vues}
                objectif={semaine.du === lundi ? objectifsAVenir(objectifs, aujourdhui)[0] : undefined}
                portee={portee && lundiDe(portee.jour) === semaine.du ? portee : undefined}
                jours={portee && lundiDe(portee.jour) === semaine.du ? joursPossibles(programme, portee.id, aujourdhui, exercices) : null}
                onLever={(id) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setLevee(id);
                }}
                onLaisser={() => setLevee(null)}
                onPoser={(jour) => void poser(jour)}
              />
              {semaine.du === semaines[indexCourant].du && (
                <Carte style={styles.carte}>
                  <Text style={[styleTitre(19), { color: THEME.texte }]}>Ce qui change</Text>
                  <Text style={[styleTexte(15), { color: THEME.texte, marginTop: 6 }]}>{programme.resume}</Text>
                  <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 8 }]}>
                    Préparé le {jourEnClair(programme.prepare_le.slice(0, 10), null)}, jusqu’au {jourEnClair(programme.au, null)}
                  </Text>
                </Carte>
              )}
            </ScrollView>
          ))}
        </ScrollView>
      )}
      {/* Les cartes s'effacent sous l'en-tête (la pilule, 44 de haut) au lieu d'être coupées net. */}
      <View pointerEvents="none" style={[styles.fondu, { top: marges.top + 8 + 44 }]}>
        <Fondu versLeHaut style={StyleSheet.absoluteFill} />
      </View>
    </GestureHandlerRootView>
  );
}

type PropsPage = {
  semaine: SemaineProgramme;
  aujourdhui: string;
  validations: readonly ValidationVue[];
  objectif?: ObjectifCourse;
  portee?: SeancePrevue; // la séance décollée, si elle est de cette semaine
  jours: ReturnType<typeof joursPossibles> | null;
  onLever: (id: string) => void;
  onLaisser: () => void;
  onPoser: (jour: string) => void;
};

function PageSemaine({ semaine, aujourdhui, validations, objectif, portee, jours, onLever, onLaisser, onPoser }: PropsPage) {
  const { moi } = useEtat();
  const bibliotheque = useBibliotheque();
  const { programme, coursDuGroupe } = useProgramme();
  const gymDuJour = programme && seancesDuJour(programme, aujourdhui).find((s) => s.nature === 'open-gym');
  const { seance: adaptee } = useSeanceDuJour(gymDuJour?.id); // la version qui tient compte de la forme, comme sur Aujourd'hui
  const liste = useRef<ComponentRef<typeof View>>(null);
  const cadres = useRef<Record<string, { y: number; h: number }>>({});
  const haut = useRef(0); // le haut de la liste sur l'écran, mesuré quand on décolle une séance
  const [vise, setVise] = useState<string | null>(null);
  if (!moi || !programme) return null;

  const enCours = semaine.du === lundiDe(aujourdhui);
  const passee = ajouterJours(semaine.du, 6) < aujourdhui;
  // Une semaine peut encore changer s'il reste une préparation du dimanche avant son lundi.
  const veille = ajouterJours(semaine.du, -1);
  const peutChanger = veille > aujourdhui || (veille === aujourdhui && programme.prepare_le.slice(0, 10) < aujourdhui);
  const { faits, prevus } = compteOpenGym(semaine, validations, aujourdhui, programme.id);
  const coursDesAutres = coursDeLaSemaine(coursDuGroupe, semaine.du);
  const deplacables = semaine.jours.some(({ seances }) => seances.some((s) => deplacable(s, validations, aujourdhui)));

  const connu = (numero: number) => !bibliotheque.prudent || bibliotheque.trouver(numero) !== undefined;
  const vueDe = (prevue: SeancePrevue, date: string): JourVu => {
    const passe = prevue.jour < aujourdhui;
    const base = { cle: prevue.id, date, titre: prevue.titre, efface: passe, grand: prevue.jour === aujourdhui && date !== 'Puis' };
    if (prevue.nature === 'cours') {
      const r = prevue.reserve;
      if (!r) return { ...base, titre: 'Cours coaché', detail: null, decor: null, icone: 'users' };
      return {
        ...base,
        detail: ['Réservé', heureEnClair(r.heure), r.chaque_semaine && 'chaque semaine'].filter(Boolean).join(' · '),
        decor: null,
        icone: 'calendar-week',
        onPress: passe ? undefined : () => router.push({ pathname: '/cours', params: { id: r.id, jour: prevue.jour, chaque: r.chaque_semaine ? '1' : '0', titre: prevue.titre, heure: r.heure } }),
      };
    }
    if (prevue.nature === 'course') {
      const resume = resumeSortie(prevue);
      const etat = statutSeance(prevue, validations, aujourdhui);
      return {
        ...base,
        detail: etat === 'pas-fait' ? 'Course · pas faite' : passe || resume === 'Course' ? 'Course' : `Course · ${resume}`,
        faite: etat === 'fait',
        decor: passe || date === 'Puis' ? null : decorDeCourse(moi.sport),
        icone: 'run',
        onPress: () => router.push(`/course/${prevue.id}`),
      };
    }
    const s = prevue.jour === aujourdhui && adaptee?.id === prevue.id ? adaptee : prevue;
    const etat = statutSeance(prevue, validations, aujourdhui);
    const nombre = s.blocs.reduce((n, b) => n + exercicesVisibles(b, bibliotheque.prudent, connu).visibles.length, 0);
    const deplacee = prevue.deplaceDe && `Déplacé de ${jourEnClair(prevue.deplaceDe, null).split(' ')[0]}`;
    return {
      ...base,
      detail: passe ? null : [etat === 'pas-fait' && 'Pas fait', s.duree_min && `${s.duree_min} min`, deplacee || (nombre > 0 && `${nombre} exercices`)].filter(Boolean).join(' · ') || null,
      decor: passe || date === 'Puis' ? null : decorDeSalle(moi.sport),
      faite: etat === 'fait',
      bout: etat === 'manque' ? 'Manqué' : passe && etat === 'pas-fait' ? 'Pas fait' : undefined,
      onPress: () => router.push(`/seance/${prevue.id}`),
    };
  };

  const jourSous = (y: number): string | null => {
    const j = jours?.find(({ jour, possible, actuel }) => {
      const c = cadres.current[jour];
      return possible && !actuel && c && y > haut.current + c.y - 14 && y < haut.current + c.y + c.h + 14;
    });
    return j?.jour ?? null;
  };
  const survoler = (y: number) => {
    const jour = jourSous(y);
    if (jour === vise) return;
    if (jour) Haptics.selectionAsync();
    setVise(jour);
  };
  // Lâchée ailleurs, elle revient à sa place mais reste décollée : on peut encore toucher un jour possible.
  const lacher = (y: number): boolean => {
    const jour = jourSous(y);
    setVise(null);
    if (jour) onPoser(jour);
    return jour !== null;
  };

  return (
    <>
      <View ref={liste} collapsable={false} style={styles.liste}>
        {semaine.jours.map(({ jour, seances }) => {
          const date = jour === aujourdhui ? 'Aujourd’hui' : jourCourt(jour);
          const vusSeances = seances.map((s, i) => vueDe(s, i ? 'Puis' : date));
          const vus: JourVu[] = [
            ...(vusSeances.length ? vusSeances : [{ cle: `repos-${jour}`, date, titre: 'Repos', detail: null, decor: null, efface: jour < aujourdhui }]),
            ...coursDesAutres
              .filter((c) => c.date === jour)
              .map((c, k): JourVu => ({ cle: `groupe-${k}`, date: '', titre: `${c.prenom || 'Ton équipe'} · ${c.type === 'Autre' ? 'cours' : c.type}`, detail: `À la box · ${heureEnClair(c.heure)}`, decor: null, icone: 'users', efface: jour < aujourdhui })),
          ];
          const choix = jours?.find((j) => j.jour === jour);
          const accueilDe = (v: JourVu, i: number): Accueil | undefined => {
            if (!choix || v.cle === portee?.id) return undefined;
            if (i > 0 || choix.actuel) return { possible: false, raison: null };
            return { possible: choix.possible, vise: vise === jour, raison: choix.raison };
          };
          return (
            <Animated.View
              key={jour}
              layout={GLISSE}
              style={{ gap: 8, zIndex: portee?.jour === jour ? 5 : 0 }}
              onLayout={(e) => {
                cadres.current[jour] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
              }}
            >
              {vus.map((v, i) => {
                const accueil = accueilDe(v, i);
                // La carte décollée reste un bouton : l'enlever sous le doigt ferait rater l'appui suivant.
                const toucher = !portee ? v.onPress : v.cle === portee.id ? onLaisser : accueil?.possible ? () => onPoser(jour) : undefined;
                const carte = <CarteJour key={v.cle} jour={{ ...v, onPress: toucher }} sexe={moi.sexe} accueil={accueil} />;
                const s = seances[i];
                if (!s || !deplacable(s, validations, aujourdhui)) return carte;
                return (
                  <Portable
                    key={v.cle}
                    levee={portee?.id === s.id}
                    onLever={() => {
                      liste.current?.measureInWindow((_x, y) => {
                        haut.current = y;
                      });
                      onLever(s.id);
                    }}
                    onSurvol={survoler}
                    onLacher={lacher}
                  >
                    {carte}
                  </Portable>
                );
              })}
            </Animated.View>
          );
        })}
      </View>

      {(peutChanger || (deplacables && !portee)) && (
        <Text style={[styleTexte(13), styles.aide]}>
          {[peutChanger && 'Peut encore changer à la prochaine préparation.', deplacables && (estDeBase(programme.id) ? 'Garde le doigt sur une séance de salle pour la changer de jour.' : 'Garde le doigt sur un open gym pour le changer de jour.')].filter(Boolean).join(' ')}
        </Text>
      )}
      <Suivi objectif={objectif} aujourdhui={aujourdhui} faits={faits} prevus={prevus} aVenir={!enCours && !passee} proche={estDeBase(programme.id)} />
      {estDeBase(programme.id) && !passee && (
        <Touchable libelle="J’ai réservé un cours" onPress={() => router.push({ pathname: '/cours', params: { semaine: semaine.du } })} style={styles.reserver}>
          <Icone nom="calendar-week" couleur={THEME.texte} taille={20} />
          <Text style={[styleTexte(16, true), { color: THEME.texte }]}>J’ai réservé un cours</Text>
        </Touchable>
      )}
    </>
  );
}

// Le doigt qui reste décolle la carte ; elle rapetisse dès qu'elle bouge, pour laisser voir où on la pose.
type PropsPortable = { levee: boolean; onLever: () => void; onSurvol: (y: number) => void; onLacher: (y: number) => boolean; children: ReactNode };

function Portable({ levee, onLever, onSurvol, onLacher, children }: PropsPortable) {
  const reduit = useMouvementReduit();
  const y = useSharedValue(0);
  const hauteur = useSharedValue(0);
  const prise = useSharedValue(0); // où le doigt tient la carte, depuis son milieu
  const soulevee = useSharedValue(0);
  const enMain = useSharedValue(0);

  useEffect(() => {
    soulevee.set(reduit ? (levee ? 1 : 0) : withSpring(levee ? 1 : 0, RESSORT.vif));
  }, [levee, reduit, soulevee]);

  const revenir = () => {
    y.set(withSpring(0, RESSORT.calme));
    enMain.set(withSpring(0, RESSORT.calme));
  };
  const lacher = (ou: number, bougee: boolean) => {
    if (!bougee || !onLacher(ou)) revenir();
  };
  const geste = Gesture.Pan()
    .activateAfterLongPress(350)
    .onStart((e) => {
      prise.set(e.y - hauteur.get() / 2);
      runOnJS(onLever)();
    })
    .onUpdate((e) => {
      y.set(e.translationY);
      if (enMain.get() === 0 && Math.abs(e.translationY) > 6) enMain.set(withSpring(1, { duration: 300, dampingRatio: 1 }));
      runOnJS(onSurvol)(e.absoluteY);
    })
    .onEnd((e) => runOnJS(lacher)(e.absoluteY, Math.abs(e.translationY) > 6))
    .onFinalize((_e, reussi) => {
      if (!reussi) runOnJS(revenir)();
    });

  const porte = useAnimatedStyle(() => {
    const echelle = 1 + 0.02 * soulevee.get() * (1 - enMain.get()) - 0.44 * enMain.get();
    return {
      transform: [
        { translateY: y.get() + prise.get() * (1 - echelle) * enMain.get() },
        { scale: echelle },
        { rotate: `${reduit ? 0 : -1.6 * soulevee.get() * (1 - enMain.get())}deg` },
      ],
    };
  });

  return (
    <GestureDetector gesture={geste}>
      <Animated.View onLayout={(e) => hauteur.set(e.nativeEvent.layout.height)} style={[styles.portable, levee && styles.levee, porte]}>{children}</Animated.View>
    </GestureDetector>
  );
}

// Où on en est : la prochaine course visée et sa préparation, sinon les open gym de la semaine (chez un proche, ses séances).
function Suivi({ objectif, aujourdhui, faits, prevus, aVenir, proche }: { objectif?: ObjectifCourse; aujourdhui: string; faits: number; prevus: number; aVenir: boolean; proche: boolean }) {
  const openGym = aVenir ? `${prevus} prévu${prevus > 1 ? 's' : ''}` : `${faits} sur ${prevus}`;
  if (!objectif) {
    if (prevus === 0) return null;
    return (
      <Carte style={styles.carte}>
        <View style={styles.rang}>
          <Text style={[styleTitre(19), { color: THEME.texte, flex: 1 }]}>{proche ? 'Tes séances' : 'Open gym'}</Text>
          <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{openGym}</Text>
        </View>
        {!aVenir && <Chemin total={prevus} faits={faits} libelle={`${faits} ${proche ? 'séances faites' : 'open gym faits'} sur ${prevus}`} />}
      </Carte>
    );
  }
  const jours = joursAvant(objectif, aujourdhui);
  const ou = semainePreparation(objectif, aujourdhui);
  return (
    <Touchable libelle={`Objectif : ${objectif.nom}, ${compteARebours(objectif, aujourdhui).toLowerCase()}. Ouvrir`} onPress={() => router.push(`/objectif/${objectif.id}`)}>
      <Carte style={styles.carte}>
        <View style={styles.rang}>
          <Text style={[styleTitre(19), { color: THEME.texte, flex: 1 }]}>{objectif.nom}</Text>
          <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{jours > 1 ? `${jours} jours` : compteARebours(objectif, aujourdhui)}</Text>
        </View>
        {ou && <Chemin total={ou.total} faits={ou.semaine - 1} part={ou.part} libelle={`Semaine ${ou.semaine} sur ${ou.total} de la préparation`} />}
        <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 10 }]}>
          {[ou && `Semaine ${ou.semaine} sur ${ou.total}`, prevus > 0 && `${proche ? 'séances' : 'open gym'} : ${openGym}`.replace(/^./, (c) => (ou ? c : c.toUpperCase()))].filter(Boolean).join(' · ')}
        </Text>
      </Carte>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 20, paddingRight: 16 },
  pilule: { height: 44, flexDirection: 'row', alignItems: 'center' },
  fleche: { width: 38, height: 44, alignItems: 'center', justifyContent: 'center' },
  fondu: { position: 'absolute', left: 0, right: 0, height: 14 },
  seule: { marginHorizontal: 16, marginTop: 14, padding: 20 },
  liste: { gap: 8 },
  aide: { color: THEME.texteDoux, marginTop: 14, marginHorizontal: 6 },
  carte: { marginTop: 14, padding: 18 },
  rang: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reserver: { marginTop: 14, height: 56, borderRadius: 28, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
  portable: { borderRadius: 26 },
  levee: { zIndex: 5, boxShadow: '0px 26px 50px rgba(12, 13, 16, 0.42)' },
});
