// Le détail d'une sortie de course (PRD, marche 4 ; refonte du 22/12), ouvert depuis Semaine ou Aujourd'hui. Il montre
// ce que la préparation a écrit, sans rien inventer : la distance en grand derrière l'avatar, le mot du coach, et une
// barre par bloc (longue comme le temps qu'il prend, haute si on force) ; la toucher donne son allure en min/km, sa zone
// et ses pulsations. Une fois courue, elle se note (course/noter) et la page montre ce qu'on a écrit. Privé : seul le
// coureur voit son plan et ses notes.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decorDeCourse } from '../../apparence/affiches';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, MENTHE, THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useProgramme } from '../../donnees/programme';
import { heureEnClair } from '../../regles/base';
import { allureAuKm, barresDeSortie, compteARebours, distanceEnClair, motDeSortie, objectifsAVenir, rythmeEnClair, tempsEnClair, type BlocSortie } from '../../regles/course';
import { jourEnClair } from '../../regles/programme';
import type { Enregistrement } from '../../regles/partage';
import { jourLocal, PROBLEMES, RESSENTIS } from '../../regles/validation';
import { Fermer } from '../../ui/Fermer';
import { Icone } from '../../ui/Icone';
import { SceneFixe } from '../../ui/SceneRelief';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

export default function EcranCourse() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const marges = useSafeAreaInsets();
  const { height: h } = useWindowDimensions();
  const { moi, validations } = useEtat();
  const { programme, objectifs } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  const seance = programme?.seances.find((s) => s.id === id && s.nature === 'course');
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/semaine'));

  if (!seance || !moi) {
    return (
      <View style={[styles.page, styles.introuvable]}>
        <Text style={[styleTexte(16), { color: THEME.texte, flex: 1 }]}>Cette sortie n’est plus dans ton programme.</Text>
        <Fermer onPress={fermer} />
      </View>
    );
  }

  const sortie = seance.sortie ?? null;
  const ajoutee = seance.reserve; // par la personne elle-même : elle peut l'enlever
  const jour = jourEnClair(seance.jour, aujourdhui);
  const prochaine = objectifsAVenir(objectifs, seance.jour)[0];
  const notee = validations.findLast((v) => v.seanceId === seance.id);
  return (
    <View style={styles.page}>
      <SceneFixe sexe={moi.sexe} scene={{ cle: seance.id, decor: decorDeCourse(moi.sport), mot: notee?.faite ? 'FAIT' : motDeSortie(seance), libelle: `Ton avatar, en course : ${seance.titre}` }} remonte={0} />
      <View style={styles.haut} pointerEvents="box-none">
        <Verre rayon={22} style={styles.pilule}>
          <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{jour.charAt(0).toUpperCase() + jour.slice(1)}</Text>
        </Verre>
        <Fermer onPress={fermer} />
      </View>

      <Verre rayon={36} panneau style={[styles.panneau, { bottom: Math.max(marges.bottom, 14), maxHeight: h * 0.62 }]}>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.dedans}>
          <Text accessibilityRole="header" style={[styleTitre(34), { color: THEME.texte }]} numberOfLines={3}>{seance.titre}</Text>
          {notee && <Notee notee={notee} />}
          {seance.cle && !notee && <Text style={[styleTexte(15, true), styles.phrase]}>Séance clé : jambes fraîches la veille.</Text>}
          {sortie?.rythme && <Text style={[styleTexte(15, true), styles.phrase]}>{rythmeEnClair(sortie.rythme)}</Text>}
          {sortie?.mot && !notee && <Text style={[styleTexte(15), styles.phrase]}>« {sortie.mot} »</Text>}
          {!sortie && !notee && (
            <Text style={[styleTexte(15), styles.phrase]}>
              {ajoutee ? `Tu l’as ajoutée, à ${heureEnClair(ajoutee.heure)}${ajoutee.chaque_semaine ? ', chaque semaine' : ''}.` : 'Le détail de cette sortie arrive avec la prochaine préparation du dimanche.'}
            </Text>
          )}
          {sortie && sortie.blocs.length > 0 && <Blocs blocs={sortie.blocs} />}
          {prochaine && !notee && (
            <View style={styles.objectif} accessible accessibilityLabel={`Objectif : ${prochaine.nom}, ${compteARebours(prochaine, aujourdhui).toLowerCase()}`}>
              <Icone nom="flag" couleur={THEME.texte} taille={16} />
              <Text style={[styleTexte(14), { color: THEME.texte, flex: 1 }]}>{prochaine.nom}, {compteARebours(prochaine, aujourdhui).toLowerCase()}</Text>
            </View>
          )}
          {!notee && (
            <Touchable libelle="Noter cette course" onPress={() => router.push({ pathname: '/course/noter', params: { id: seance.id } })} style={styles.bouton}>
              <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>{seance.jour > aujourdhui ? 'Déjà courue ? Noter' : 'Noter ma course'}</Text>
            </Touchable>
          )}
          {ajoutee && !notee && seance.jour >= aujourdhui && (
            <Touchable
              libelle="Enlever cette course"
              onPress={() => router.replace({ pathname: '/cours', params: { id: ajoutee.id, jour: seance.jour, chaque: ajoutee.chaque_semaine ? '1' : '0', titre: seance.titre, heure: ajoutee.heure } })}
              style={styles.enlever}
            >
              <Text style={[styleTexte(15, true), { color: THEME.texte, opacity: 0.78 }]}>Enlever</Text>
            </Touchable>
          )}
        </ScrollView>
      </Verre>
    </View>
  );
}

// Ce qu'on a écrit après la course, tel quel.
function Notee({ notee }: { notee: Enregistrement }) {
  const { distanceKm: km, dureeMin: min } = notee;
  const chiffres = [km && distanceEnClair(km), min && tempsEnClair(min), km && min && allureAuKm(km, min) && `${allureAuKm(km, min)} /km`].filter(Boolean).join(' · ');
  const ressenti = RESSENTIS.find((r) => r.valeur === notee.ressenti)?.libelle.toLowerCase();
  const soucis = PROBLEMES.filter((p) => notee.problemes?.includes(p.valeur)).map((p) => p.libelle.toLowerCase());
  return (
    <View style={styles.notee}>
      <Text style={[styleTexte(17, true), { color: '#0C0D10' }]}>{notee.faite ? chiffres || 'Course faite' : 'Pas faite'}</Text>
      {ressenti && <Text style={[styleTexte(15), { color: '#0C0D10', marginTop: 2 }]}>{[`Ressenti ${ressenti}`, ...soucis].join(', ')}</Text>}
      {notee.notes && <Text style={[styleTexte(15), { color: '#0C0D10', marginTop: 6 }]}>« {notee.notes} »</Text>}
    </View>
  );
}

function Blocs({ blocs }: { blocs: readonly BlocSortie[] }) {
  const barres = barresDeSortie(blocs);
  const [choisi, setChoisi] = useState(Math.max(0, barres.findIndex((b) => b.fort)));
  const bloc = blocs[choisi];
  const minimum = barres.reduce((n, b) => n + b.minutes, 0) * 0.14; // un bloc court reste facile à toucher
  return (
    <View style={{ marginTop: 16 }}>
      <View style={{ minHeight: 70 }} accessible accessibilityLiveRegion="polite">
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{[bloc.titre, bloc.duree].filter(Boolean).join(' · ')}</Text>
        {bloc.rythme && <Text style={[styleTexte(14), styles.detail]}>{rythmeEnClair(bloc.rythme)}</Text>}
        {bloc.repos && <Text style={[styleTexte(14), styles.detail]}>Pause : {bloc.repos}</Text>}
      </View>
      {blocs.length > 1 && (
        <View style={styles.barres}>
          {barres.map((b, i) => (
            <Touchable
              key={i}
              libelle={[blocs[i].titre, blocs[i].duree].filter(Boolean).join(', ')}
              choisi={i === choisi}
              onPress={() => {
                if (i !== choisi) Haptics.selectionAsync();
                setChoisi(i);
              }}
              style={[styles.barre, { flex: Math.max(b.minutes, minimum), height: b.fort ? 92 : 48 }, i === choisi && { backgroundColor: THEME.accent }]}
            >
              <Text style={[styleTexte(13, true), { color: i === choisi ? THEME.surAccent : THEME.texte }]} numberOfLines={2}>
                {blocs[i].duree ?? /(?:\d+ × )?\d+(?:[.,]\d+)? (?:min|km|m)\b/.exec(blocs[i].titre)?.[0] ?? ''}
              </Text>
            </Touchable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond, overflow: 'hidden' },
  introuvable: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 24 },
  haut: { position: 'absolute', top: 16, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  pilule: { height: 44, paddingHorizontal: 17, justifyContent: 'center' },
  panneau: { position: 'absolute', left: 10, right: 10, overflow: 'hidden' },
  dedans: { padding: 20 },
  phrase: { color: THEME.texte, opacity: 0.78, marginTop: 6 },
  detail: { color: THEME.texte, opacity: 0.78, marginTop: 2 },
  barres: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 92, marginTop: 12 },
  barre: { borderRadius: 18, justifyContent: 'flex-end', padding: 9, backgroundColor: encre(0.12) },
  notee: { marginTop: 12, padding: 16, borderRadius: 24, backgroundColor: MENTHE },
  bouton: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 18, backgroundColor: THEME.accent },
  enlever: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6, marginBottom: -8 },
  objectif: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
});
