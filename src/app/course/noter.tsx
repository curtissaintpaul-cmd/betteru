// Noter une course (demande de Curtis, 23/12) : la distance et le temps si on les a, comment c'était, et des notes libres.
// Aucune montre n'est lue : rien n'est rempli d'avance, on n'écrit que ce qu'on sait. Seuls « faite », le temps et « bien
// passée » se voient dans l'équipe ; la distance, le ressenti et les notes restent privés (src/regles/partage.ts).
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, MENTHE, THEME } from '../../apparence/themes';
import { useEtat } from '../../donnees/etat';
import { useProgramme } from '../../donnees/programme';
import { lirePoids as lireNombre } from '../../regles/charges';
import { allureAuKm, distanceEnClair, jourCouru, lireTemps } from '../../regles/course';
import { basculerProbleme, jourLocal, PROBLEMES, RAISONS, RESSENTIS, versValidation, type Probleme, type Reponses, type Ressenti } from '../../regles/validation';
import { Carte } from '../../ui/Carte';
import { Choix } from '../../ui/Choix';
import { Fermer } from '../../ui/Fermer';
import { dire } from '../../ui/MotBref';
import { Touchable } from '../../ui/Touchable';
import { revenir } from '../../ui/revenir';
import { surAppareil } from '../../ui/appareil';

const NOTES_MAX = 1000; // la même limite que la base
const PASSEE = [
  { valeur: true, libelle: 'Oui' },
  { valeur: false, libelle: 'Pas vraiment' },
];
const SOUCIS = PROBLEMES.filter((p) => p.valeur !== 'materiel');

export default function NoterCourse() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const marges = useSafeAreaInsets();
  const { ajouterValidation, validations } = useEtat();
  const { programme } = useProgramme();
  const seance = programme?.seances.find((s) => s.id === id && s.nature === 'course');
  const [distance, setDistance] = useState('');
  const [heures, setHeures] = useState('');
  const [minutes, setMinutes] = useState('');
  const [ressenti, setRessenti] = useState<Ressenti>();
  const [bienPassee, setBienPassee] = useState(true);
  const [problemes, setProblemes] = useState<readonly Probleme[]>([]);
  const [notes, setNotes] = useState('');
  const [pasFaite, setPasFaite] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);
  const page = useRef<ScrollViewInstance>(null);
  // Ce qu'on écrit reste toujours au-dessus du clavier, même une longue note.
  const enBas = () => page.current?.scrollToEnd({ animated: true });

  const km = lireNombre(distance); // null : pas dite ; undefined : illisible
  const temps = lireTemps(heures, minutes); // undefined : pas dit ; null : illisible
  const allure = km && temps ? allureAuKm(km, temps) : null;
  const dejaNotee = validations.some((v) => v.seanceId === id);
  const complet = !!seance && !dejaNotee && !envoi && km !== undefined && temps !== null && ressenti !== undefined && (bienPassee || problemes.length > 0);

  const enregistrer = async (reponses: Reponses) => {
    const validation = seance && !envoi && !dejaNotee && versValidation(seance.id, reponses, new Date());
    if (!validation) return;
    setEnvoi(true);
    setErreur(false);
    try {
      await ajouterValidation(
        { ...validation, date: jourCouru(seance.jour, jourLocal(new Date())) },
        { type: 'Course', ...(reponses.faite && { dureeMin: temps ?? undefined, distanceKm: km ?? undefined }), notes: notes.trim() || undefined },
      );
    } catch (probleme) {
      console.warn(`Course non enregistrée sur l'iPhone : ${probleme instanceof Error ? probleme.message : String(probleme)}`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErreur(true);
      setEnvoi(false);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (router.canGoBack()) router.dismiss(2); // cette page et celle de la course : retour là d'où on venait
    else router.replace('/semaine'); // page rechargée (web) : rien derrière
    dire(!reponses.faite ? 'C’est noté' : km ? `${distanceEnClair(km)}, bien joué` : 'Course notée, bien joué');
  };

  // Le pavé de chiffres n'a pas de touche pour se fermer : choisir une réponse le range.
  const puis = <T,>(changer: (v: T) => void) => (v: T) => {
    Keyboard.dismiss();
    changer(v);
  };

  const champ = (valeur: string, changer: (t: string) => void, libelle: string, unite: string, clavier: 'decimal-pad' | 'number-pad' = 'number-pad') => (
    <View style={styles.saisie}>
      <TextInput
        value={valeur}
        onChangeText={changer}
        keyboardType={clavier}
        maxLength={clavier === 'decimal-pad' ? 6 : 3}
        placeholder="0"
        placeholderTextColor={encre(0.22)}
        accessibilityLabel={libelle}
        allowFontScaling={false}
        style={[{ ...styleTitre(44, true), lineHeight: undefined }, styles.nombre]}
      />
      <Text style={[styleTexte(16, true), styles.unite]}>{unite}</Text>
    </View>
  );

  return (
    <ScrollView
      ref={page}
      style={{ backgroundColor: THEME.fond }}
      contentContainerStyle={[styles.page, { paddingBottom: marges.bottom + 20 }]}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.haut}>
        <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte, flex: 1 }]}>{pasFaite ? 'Pas cette fois' : 'Raconte ta course'}</Text>
        <Fermer libelle="Fermer sans enregistrer" onPress={() => revenir('/semaine')} />
      </View>

      {pasFaite ? (
        <>
          <Text style={[styleTexte(16), styles.phrase]}>Ça arrive. Pourquoi ? Ça reste privé.</Text>
          <View style={[styles.puces, { marginTop: 18 }]}>
            {RAISONS.map((r) => (
              <Touchable key={r.valeur} libelle={`Pas faite : ${r.libelle}`} desactive={envoi} onPress={() => void enregistrer({ faite: false, raison: r.valeur })} style={styles.puce}>
                <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{r.libelle}</Text>
              </Touchable>
            ))}
          </View>
        </>
      ) : (
        <>
          <Carte style={styles.chiffres}>
            <View style={styles.rangee}>
              {champ(distance, setDistance, 'Distance en kilomètres', 'km', 'decimal-pad')}
              <View style={styles.trait} />
              {champ(heures, setHeures, 'Heures', 'h')}
              {champ(minutes, setMinutes, 'Minutes', 'min')}
            </View>
            <View style={[styles.allure, allure !== null && { backgroundColor: MENTHE }]} accessibilityLiveRegion="polite">
              <Text style={[styleTexte(15, true), { color: allure ? '#0C0D10' : THEME.texteDoux }]}>
                {km === undefined ? 'Une distance, par exemple 8,2' : temps === null ? 'Un temps de 10 heures au plus' : allure ? `${allure} au kilomètre` : 'Facultatif, si tu les as'}
              </Text>
            </View>
          </Carte>

          <Text style={[styleTexte(16, true), styles.question]}>C’était comment ?</Text>
          <Choix question="C’était comment" options={RESSENTIS} valeur={ressenti} onChoisir={puis(setRessenti)} />

          <Text style={[styleTexte(16, true), styles.question]}>Ça s’est bien passé ?</Text>
          <Choix question="Ça s’est bien passé" options={PASSEE} valeur={bienPassee} onChoisir={puis(setBienPassee)} />
          {!bienPassee && (
            <>
              <Text style={[styleTexte(15), styles.phrase, { marginTop: 12 }]}>Qu’est-ce qui n’a pas été ?</Text>
              <View style={[styles.puces, { marginTop: 10 }]}>
                {SOUCIS.map((p) => {
                  const choisi = problemes.includes(p.valeur);
                  return (
                    <Touchable key={p.valeur} libelle={p.libelle} choisi={choisi} onPress={() => setProblemes((avant) => basculerProbleme(avant, p.valeur))} style={[styles.puce, choisi && { backgroundColor: THEME.accent }]}>
                      <Text style={[styleTexte(15, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>{p.libelle}</Text>
                    </Touchable>
                  );
                })}
              </View>
            </>
          )}

          <Text style={[styleTexte(16, true), styles.question]}>Tes notes</Text>
          <Carte style={styles.notes}>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              onFocus={() => setTimeout(enBas, 350)}
              onContentSizeChange={() => notes && enBas()}
              placeholder="Les jambes, la météo, ce que tu veux retenir"
              placeholderTextColor={THEME.texteDoux}
              maxLength={NOTES_MAX}
              multiline
              scrollEnabled={false}
              accessibilityLabel="Notes libres"
              style={[styleTexte(16), styles.texteNotes]}
            />
          </Carte>
          <Text style={[styleTexte(14), styles.phrase, { marginTop: 8 }]}>Tes notes, ta distance et ton ressenti restent privés.</Text>

          <Touchable libelle="Enregistrer la course" desactive={!complet} onPress={() => void enregistrer({ faite: true, ressenti, bienPassee, problemes })} style={[styles.bouton, { opacity: complet ? 1 : 0.35 }]}>
            <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>Enregistrer</Text>
          </Touchable>
        </>
      )}
      {erreur && <Text accessibilityLiveRegion="polite" style={[styleTexte(15, true), { color: THEME.texte, textAlign: 'center', marginTop: 10 }]}>{surAppareil('Pas réussi à l’enregistrer sur l’iPhone. Réessaie.')}</Text>}
      <Touchable libelle={pasFaite ? 'Finalement, je l’ai faite' : 'Je ne l’ai pas faite'} onPress={() => setPasFaite(!pasFaite)} style={styles.lien}>
        <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>{pasFaite ? 'Finalement, je l’ai faite' : 'Je ne l’ai pas faite'}</Text>
      </Touchable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 20 },
  haut: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  phrase: { color: THEME.texteDoux, marginTop: 4 },
  chiffres: { marginTop: 16, padding: 14 },
  rangee: { flexDirection: 'row', alignItems: 'center' },
  saisie: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4 },
  nombre: { padding: 0, minWidth: 30, maxWidth: 92, textAlign: 'right', color: THEME.texte, fontVariant: ['tabular-nums'] },
  unite: { color: THEME.texteDoux },
  trait: { width: 1, height: 34, backgroundColor: encre(0.1) },
  allure: { height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 10, backgroundColor: encre(0.05) },
  question: { color: THEME.texte, marginTop: 22, marginBottom: 10 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: { height: 46, paddingHorizontal: 18, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
  notes: { paddingHorizontal: 18, paddingVertical: 14 },
  texteNotes: { color: THEME.texte, minHeight: 72, padding: 0, textAlignVertical: 'top' },
  bouton: { height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: 20, backgroundColor: THEME.accent },
  lien: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
