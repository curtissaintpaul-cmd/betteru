// Onglet Semaine (PRD, sections 8 et 10 ; choix de Curtis, 29/11).
//
// Remplace la feuille « Mes 4 semaines » : on arrive sur la semaine en cours et on glisse vers les
// autres semaines du programme. Jour par jour : open gym, cours coaché, course, repos.
// Pour un coureur, la prochaine course visée en carte « billet » en haut de la semaine en cours,
// les suivantes en une ligne (choix de Curtis, 01/12) ; une sortie s'ouvre en détail.
// Seuls les open gym ont un statut (prévu, aujourd'hui, fait, pas fait, manqué, déplacé) : c'est ce
// que l'app propose et valide ; le contenu des cours et les courses ne sont pas suivis ici.
// « Manqué » est neutre, sans reproche, et une validation faite après coup le remplace.
// Un proche note ici les cours qu'il a réservés à la box (feuille /cours) ; il voit aussi ceux des
// autres proches de son groupe, pour y aller ensemble (choix de Curtis, 18/12).
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useProgramme, type CoursDuGroupe } from '../../donnees/programme';
import { coursDeLaSemaine, heureEnClair } from '../../regles/base';
import { compteARebours, datesEnClair, distanceEnClair, objectifsAVenir, resumeSortie, type ObjectifCourse } from '../../regles/course';
import {
  ajouterJours,
  compteOpenGym,
  deplacable,
  jourEnClair,
  lundiDe,
  semainesDuProgramme,
  statutSeance,
  type SeancePrevue,
  type SemaineProgramme,
  type Statut,
  type ValidationVue,
} from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { FondFlou } from '../../ui/FondFlou';
import { CarteObjectif } from '../../ui/CarteObjectif';
import { Icone } from '../../ui/Icone';
import type { NomIcone } from '../../ui/icones-tabler';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS_COURTS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

// « 7 déc. »
function dateCourte(jour: string): string {
  const [, m, j] = jour.split('-').map(Number);
  return `${j} ${MOIS_COURTS[m - 1]}`;
}

// « Lun. 30 »
function jourCourt(jour: string): { nom: string; numero: string } {
  const [a, m, j] = jour.split('-').map(Number);
  return { nom: JOURS_COURTS[new Date(a, m - 1, j).getDay()], numero: String(j) };
}

// « lundi » (pour « Déplacé de lundi »)
function nomDuJour(jour: string): string {
  return jourEnClair(jour, null).split(' ')[0];
}

export default function OngletSemaine() {
  const marges = useSafeAreaInsets();
  const { width: largeur } = useWindowDimensions();
  const { pret, moi, validations } = useEtat();
  const { statut, programme, objectifs, actualiser, coursDuGroupe } = useProgramme();
  const [actualisation, setActualisation] = useState(false);
  const aujourdhui = jourLocal(new Date());
  const lundi = lundiDe(aujourdhui);

  const semaines = programme ? semainesDuProgramme(programme) : [];
  const indexCourant = Math.max(0, semaines.findIndex((s) => s.du === lundi));
  const [page, setPage] = useState<number | null>(null);
  const pageAffichee = page ?? indexCourant;
  const defilement = useRef<ComponentRef<typeof ScrollView>>(null);
  const place = useRef(false);

  const vues: ValidationVue[] = validations.map((v) => ({ seanceId: v.seanceId, faite: v.faite, date: v.date }));

  const allerA = (index: number) => {
    if (index !== pageAffichee) Haptics.selectionAsync();
    setPage(index);
    defilement.current?.scrollTo({ x: index * largeur, animated: true });
  };

  const rafraichir = async () => {
    setActualisation(true);
    await actualiser();
    setActualisation(false);
  };

  if (!moi) return pret ? <Redirect href="/" /> : null;

  return (
    <View style={styles.page}>
      <FondFlou />
      <View style={{ paddingTop: marges.top + 12, paddingHorizontal: 20 }}>
        <Text style={[styleTitre(34), { color: THEME.texte }]}>Semaine</Text>
        {semaines.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pastilles} style={{ marginHorizontal: -20 }}>
            {semaines.map((s, i) => {
              const active = i === pageAffichee;
              const libelle = s.du === lundi ? 'Cette semaine' : s.du < lundi ? `Du ${dateCourte(s.du)}` : dateCourte(s.du);
              return (
                <Touchable key={s.du} libelle={`Semaine du ${jourEnClair(s.du, null)}`} onPress={() => allerA(i)}>
                  <View style={[styles.pastille, active ? { backgroundColor: THEME.accent, borderColor: THEME.accent } : { borderColor: BORDURE }]}>
                    <Text style={[styleTexte(14, active), { color: active ? THEME.surAccent : THEME.texte }]}>{libelle}</Text>
                  </View>
                </Touchable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {!programme ? (
        <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
          <Verre theme={THEME} rayon={24} relief style={styles.carte}>
            <Text style={[styleTexte(16), { color: THEME.texte }]}>
              {statut === 'chargement'
                ? 'Ouverture de la semaine…'
                : statut === 'indisponible'
                  ? 'Le programme n’est pas encore sur cet iPhone. Il arrive à la première ouverture avec du réseau.'
                  : 'Pas encore de programme. Il arrive avec la prochaine préparation du dimanche.'}
            </Text>
          </Verre>
        </View>
      ) : (
        <ScrollView
          ref={defilement}
          horizontal
          pagingEnabled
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
              contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: marges.bottom + 110 }}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} />}
            >
              {semaine.du === semaines[indexCourant].du && <Objectifs liste={objectifsAVenir(objectifs, aujourdhui)} aujourdhui={aujourdhui} />}
              <PageSemaine
                semaine={semaine}
                lundi={lundi}
                aujourdhui={aujourdhui}
                validations={vues}
                prepareLe={programme.prepare_le.slice(0, 10)}
                groupe={coursDuGroupe}
                proche={moi.proche}
              />
              {semaine.du === semaines[indexCourant].du && (
                <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16 }]}>
                  <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginBottom: 6 }]}>Ce qui change</Text>
                  <Text style={[styleTexte(16), { color: THEME.texte }]}>{programme.resume}</Text>
                  <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 8 }]}>
                    Préparé le {jourEnClair(programme.prepare_le.slice(0, 10), null)} · jusqu’au {jourEnClair(programme.au, null)}
                  </Text>
                </Verre>
              )}
            </ScrollView>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

// La prochaine course en billet, les suivantes en une ligne chacune. Rien pour qui n'en a pas.
function Objectifs({ liste, aujourdhui }: { liste: readonly ObjectifCourse[]; aujourdhui: string }) {
  if (liste.length === 0) return null;
  const [prochaine, ...suivantes] = liste;
  return (
    <View style={{ marginBottom: 16 }}>
      <CarteObjectif objectif={prochaine} aujourdhui={aujourdhui} />
      {suivantes.length > 0 && (
        <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 12, paddingVertical: 6 }]}>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginTop: 8, marginBottom: 2 }]}>Ensuite</Text>
          {suivantes.map((o, i) => (
            <Touchable key={o.id} libelle={`Ouvrir l’objectif ${o.nom}`} onPress={() => router.push(`/objectif/${o.id}`)}>
              <View style={[styles.ligneSeance, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }]}>
                <Icone nom="flag" couleur={THEME.texteDoux} taille={20} />
                <View style={{ flex: 1 }}>
                  <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{o.nom}</Text>
                  <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>
                    {[datesEnClair(o), o.distance_km ? distanceEnClair(o.distance_km) : 'distance à préciser'].join(' · ')}
                  </Text>
                </View>
                <Text style={[styleTexte(13, true), { color: THEME.texteDoux }]}>{compteARebours(o, aujourdhui)}</Text>
                <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={16} />
              </View>
            </Touchable>
          ))}
        </Verre>
      )}
    </View>
  );
}

type PropsPage = {
  semaine: SemaineProgramme; lundi: string; aujourdhui: string; validations: readonly ValidationVue[]; prepareLe: string;
  groupe: readonly CoursDuGroupe[]; proche: boolean;
};

function PageSemaine({ semaine, lundi, aujourdhui, validations, prepareLe, groupe, proche }: PropsPage) {
  const enCours = semaine.du === lundi;
  const passee = semaine.du < lundi;
  // Une semaine peut encore changer s'il reste une préparation du dimanche avant son lundi.
  const veille = ajouterJours(semaine.du, -1);
  const peutChanger = veille > aujourdhui || (veille === aujourdhui && prepareLe < aujourdhui);
  const { faits, prevus } = compteOpenGym(semaine, validations, aujourdhui);
  const dimanche = semaine.jours[6].jour;
  const coursDesAutres = coursDeLaSemaine(groupe, semaine.du);

  return (
    <>
      <Text style={[styleTexte(15), { color: THEME.texteDoux }]}>
        Du {jourEnClair(semaine.du, null)} au {jourEnClair(dimanche, null)}
      </Text>
      {peutChanger && (
        <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>Peut encore changer à la prochaine préparation.</Text>
      )}

      {/* Suivi simple : « Open gym : 1 sur 2 » */}
      <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 14 }]}>
        <View style={styles.ligne}>
          <View style={{ flex: 1 }}>
            <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>Open gym</Text>
            <Text style={[styleTitre(26), { color: THEME.texte, marginTop: 4 }]} accessibilityLabel={`${faits} sur ${prevus} open gym`}>
              {passee || enCours ? `${faits} sur ${prevus}` : `${prevus} prévus`}
            </Text>
          </View>
          <View style={styles.ronds}>
            {Array.from({ length: prevus }, (_, i) => (
              <View key={i} style={[styles.rond, i < faits ? { backgroundColor: THEME.accent, borderColor: THEME.accent } : { borderColor: BORDURE }]}>
                {i < faits && <Icone nom="check" couleur={THEME.surAccent} taille={16} epaisseur={2.4} />}
              </View>
            ))}
          </View>
        </View>
        <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 8 }]}>
          {passee ? 'Seulement ce que tu as validé dans l’app.' : enCours ? 'Seulement ce que tu as validé dans l’app. Un open gym fait sans l’app se valide encore après coup.' : 'Ta forme du jour adaptera chaque séance le jour venu.'}
        </Text>
      </Verre>

      <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16, paddingVertical: 6 }]}>
        {semaine.jours.map(({ jour, seances }, i) => {
          const { nom, numero } = jourCourt(jour);
          const estAujourdhui = jour === aujourdhui;
          return (
            <View key={jour} style={[styles.jour, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: BORDURE }]}>
              <View style={styles.date}>
                <Text style={[styleTexte(13, estAujourdhui), { color: estAujourdhui ? THEME.texte : THEME.texteDoux }]}>{nom}</Text>
                <View style={[styles.numero, estAujourdhui && { backgroundColor: THEME.accent }]}>
                  <Text style={[styleTexte(16, true), { color: estAujourdhui ? THEME.surAccent : jour < aujourdhui ? THEME.texteDoux : THEME.texte }]}>{numero}</Text>
                </View>
              </View>
              <View style={{ flex: 1 }}>
                {seances.length === 0 ? (
                  <Ligne icone="moon" titre="Repos" passe={jour < aujourdhui} />
                ) : (
                  seances.map((s) => <LigneSeance key={s.id} seance={s} aujourdhui={aujourdhui} validations={validations} />)
                )}
                {coursDesAutres
                  .filter((c) => c.date === jour)
                  .map((c, k) => (
                    <Ligne key={k} icone="users" titre={`${c.prenom || 'Ton groupe'} · ${c.type === 'Autre' ? 'cours' : c.type}`} detail={`À la box · ${heureEnClair(c.heure)}`} passe={jour < aujourdhui} />
                  ))}
              </View>
            </View>
          );
        })}
      </Verre>

      {proche && !passee && (
        <Touchable libelle="J’ai réservé un cours" onPress={() => router.push({ pathname: '/cours', params: { semaine: semaine.du } })}>
          <View style={[styles.bouton, styles.reserver, { borderColor: BORDURE }]}>
            <Icone nom="calendar-week" couleur={THEME.texte} taille={18} />
            <Text style={[styleTexte(16, true), { color: THEME.texte }]}>J’ai réservé un cours</Text>
          </View>
        </Touchable>
      )}
    </>
  );
}

type PropsSeance = { seance: SeancePrevue; aujourdhui: string; validations: readonly ValidationVue[] };

function LigneSeance({ seance, aujourdhui, validations }: PropsSeance) {
  const passe = seance.jour < aujourdhui;
  if (seance.nature === 'cours') {
    const r = seance.reserve;
    if (!r) return <Ligne icone="users" titre="Cours coaché" passe={passe} />;
    const detail = ['Cours réservé', heureEnClair(r.heure), r.chaque_semaine ? 'chaque semaine' : null].filter(Boolean).join(' · ');
    const ligne = <Ligne icone="calendar-week" titre={seance.titre} detail={detail} passe={passe} fort />;
    if (passe) return ligne;
    return (
      <Touchable
        libelle={`Modifier le cours ${seance.titre}`}
        onPress={() =>
          router.push({ pathname: '/cours', params: { id: r.id, jour: seance.jour, chaque: r.chaque_semaine ? '1' : '0', titre: seance.titre, heure: r.heure } })
        }
      >
        {ligne}
      </Touchable>
    );
  }
  if (seance.nature === 'course') {
    return (
      <Touchable libelle={`Ouvrir la sortie ${seance.titre}`} onPress={() => router.push(`/course/${seance.id}`)}>
        <Ligne icone="run" titre={seance.titre} detail={seance.sortie ? `Course · ${resumeSortie(seance)}` : 'Course'} passe={passe} fort />
      </Touchable>
    );
  }

  const statut = statutSeance(seance, validations, aujourdhui);
  const detail = ['Open gym', seance.duree_min ? `${seance.duree_min} min` : null, seance.difficulte ?? null].filter(Boolean).join(' · ');
  const peutDeplacer = deplacable(seance, validations, aujourdhui);
  return (
    <View>
      <Touchable libelle={`Ouvrir ${seance.titre}`} onPress={() => router.push(`/seance/${seance.id}`)}>
        <Ligne
          icone="barbell"
          titre={seance.titre}
          detail={detail}
          note={seance.deplaceDe ? `Déplacé de ${nomDuJour(seance.deplaceDe)}` : undefined}
          passe={statut === 'manque'}
          fort
        />
      </Touchable>
      {(STATUTS[statut] || peutDeplacer) && (
        <View style={styles.actions}>
          <Etiquette statut={statut} />
          <View style={{ flex: 1 }} />
          {peutDeplacer && (
          <Touchable libelle={`Déplacer ${seance.titre}`} onPress={() => router.push({ pathname: '/deplacer', params: { id: seance.id } })}>
            <View style={[styles.bouton, { borderColor: BORDURE }]}>
              <Icone nom="arrows-exchange" couleur={THEME.texte} taille={16} />
              <Text style={[styleTexte(14, true), { color: THEME.texte }]}>Déplacer</Text>
            </View>
          </Touchable>
          )}
        </View>
      )}
    </View>
  );
}

const STATUTS: Record<Statut, { texte: string; plein: boolean } | null> = {
  prevu: null,
  aujourdhui: { texte: 'Aujourd’hui', plein: false },
  fait: { texte: 'Fait', plein: true },
  'pas-fait': { texte: 'Pas fait', plein: false },
  manque: { texte: 'Manqué', plein: false },
};

function Etiquette({ statut }: { statut: Statut }) {
  const etiquette = STATUTS[statut];
  if (!etiquette) return null;
  const bord = etiquette.plein ? THEME.accent : statut === 'aujourdhui' ? THEME.accent : BORDURE;
  return (
    <View style={[styles.etiquette, { borderColor: bord, opacity: statut === 'manque' ? 0.7 : 1 }, etiquette.plein && { backgroundColor: THEME.accent }]}>
      {etiquette.plein && <Icone nom="check" couleur={THEME.surAccent} taille={13} epaisseur={2.4} />}
      <Text style={[styleTexte(12, true), { color: etiquette.plein ? THEME.surAccent : statut === 'aujourdhui' ? THEME.texte : THEME.texteDoux }]}>{etiquette.texte}</Text>
    </View>
  );
}

type PropsLigne = { icone: NomIcone; titre: string; detail?: string; note?: string; passe: boolean; fort?: boolean };

function Ligne({ icone, titre, detail, note, passe, fort = false }: PropsLigne) {
  return (
    <View style={[styles.ligneSeance, { opacity: passe ? 0.55 : 1 }]}>
      <Icone nom={icone} couleur={fort ? THEME.texte : THEME.texteDoux} taille={20} />
      <View style={{ flex: 1 }}>
        <Text style={[styleTexte(16, fort), { color: THEME.texte }]}>{titre}</Text>
        {detail ? <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>{detail}</Text> : null}
        {note ? <Text style={[styleTexte(13, true), { color: THEME.texte, marginTop: 2 }]}>{note}</Text> : null}
      </View>
    </View>
  );
}

const BORDURE = 'rgba(12,13,16,0.14)';

const styles = StyleSheet.create({
  page: { flex: 1 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  pastilles: { gap: 8, paddingHorizontal: 20, paddingTop: 14 },
  pastille: { height: 36, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  carte: { padding: 20 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ronds: { flexDirection: 'row', gap: 6 },
  rond: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  jour: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  date: { width: 44, alignItems: 'center', paddingTop: 8, gap: 2 },
  numero: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  ligneSeance: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  etiquette: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingLeft: 32, paddingBottom: 10, minHeight: 36 },
  reserver: { marginTop: 16, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.6)' },
  bouton: { flexDirection: 'row', gap: 6, height: 36, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
});
