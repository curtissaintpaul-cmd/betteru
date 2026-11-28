// Assemble, contrôle et prépare le chargement de la bibliothèque dans le casier commun.
//
//   node scripts/bibliotheque-sql.mjs            contrôle seulement (n'écrit rien)
//   node scripts/bibliotheque-sql.mjs --ecrire   écrit exercices.json, inspirations.json et les
//                                                fichiers SQL de chargement dans assets/prive/bibliotheque
//
// Ce script ne contient AUCUNE donnée : tout est lu dans assets/prive (ignoré par Git), et tout ce
// qu'il produit y reste. Le chargement lui-même se fait depuis le Mac (outil Supabase), avec
// l'accord de Curtis, jamais depuis l'app.
//
// Les étiquettes de vigilance viennent UNIQUEMENT de squelette.json, lui-même tiré par programme
// de la liste validée par Curtis : jamais d'un texte rédigé.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DOSSIER = 'assets/prive/bibliotheque';
const ecrire = process.argv.includes('--ecrire');
const erreurs = [];
const remarques = [];

const lireJson = (chemin) => JSON.parse(readFileSync(join(DOSSIER, chemin), 'utf8'));
const squelette = lireJson('squelette.json');
const parts = readdirSync(join(DOSSIER, 'parts')).filter((f) => /^exercices-.*\.json$/.test(f)).sort();
const redige = new Map();
for (const fichier of parts) {
  for (const fiche of lireJson(join('parts', fichier))) {
    if (redige.has(fiche.numero)) erreurs.push(`n° ${fiche.numero} rédigé deux fois`);
    redige.set(fiche.numero, fiche);
  }
}

// Famille d'affichage : par section de la liste validée, puis quelques exceptions par numéro.
const PAR_SECTION = { A: 'jambes', B: 'force', C: 'corps-entier', D: 'gainage', E: 'sauts', F: 'cardio', G: 'mobilite', H: 'mobilite', I: 'gainage', J: 'gainage' };
const PAR_NUMERO = {
  41: 'bras', 98: 'bras', 133: 'bras', 134: 'bras', 135: 'bras', 136: 'bras',
  93: 'jambes', 94: 'jambes', 95: 'jambes', 96: 'corps-entier', 97: 'corps-entier', 111: 'gainage',
  123: 'dos', 124: 'dos', 125: 'dos', 126: 'dos', 127: 'dos', 128: 'dos', 129: 'jambes',
  137: 'jambes', 138: 'jambes', 139: 'jambes', 144: 'force', 145: 'corps-entier', 146: 'dos', 147: 'dos',
  30: 'dos', 32: 'dos', 33: 'dos', 40: 'dos',
};

const NOCSY = new Set(
  [...readFileSync(join(DOSSIER, 'notes-nocsy.md'), 'utf8').matchAll(/mouvements-crossfit\/([a-z-]+)\//g)].map((m) => m[1]),
);
const slug = (nom) => nom.toLowerCase().replace(/^db /, 'dumbbell ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ALIAS = { 'single-leg-rdl': 'single-leg-rdl', 'sdhp': 'sumo-deadlift-high-pull', 'dumbbell-push-press': 'db-push-press', 'hand-release-push-up': 'hrpu' };

function sourceValide(source, ou) {
  if (['Ma Box de Cross', 'ajout du coach', 'inconnu', 'bibliothèque'].includes(source)) return;
  if (/^[TV]\d{2}$/.test(source)) {
    const n = Number(source.slice(1));
    if ((source[0] === 'T' && n >= 1 && n <= 14) || (source[0] === 'V' && n >= 1 && n <= 28)) return;
  }
  const m = source.match(/^NOCSY, fiche (.+)$/);
  if (m) {
    const s = ALIAS[slug(m[1])] ?? slug(m[1]);
    if (NOCSY.has(s)) return;
    remarques.push(`${ou} : fiche NOCSY « ${m[1]} » absente des notes de lecture`);
    return;
  }
  erreurs.push(`${ou} : source non autorisée « ${source} »`);
}

const MOTS_INTERDITS = /crohn|stomie|cicatrice|médecin(?!e-ball)|maladie|traitement|soigne|guéri/i;
const VOLUME = /\b\d+\s*[×x]\s*\d+|\b\d+\s*(répétitions|reps|séries|secondes|minutes|kg)\b/i;

function texte(t, ou) {
  if (typeof t !== 'string' || t.trim().length < 3) erreurs.push(`${ou} : texte vide`);
  else {
    if (MOTS_INTERDITS.test(t)) erreurs.push(`${ou} : mot de santé dans « ${t} »`);
    if (VOLUME.test(t)) remarques.push(`${ou} : chiffre de volume ? « ${t} »`);
  }
}

const exercices = [];
for (const s of squelette) {
  const r = redige.get(s.numero);
  const ou = `n° ${s.numero}`;
  if (!r) {
    erreurs.push(`${ou} : fiche non rédigée`);
    continue;
  }
  const consignes = [['objectif', r.objectif], ...r.etapes.map((c, i) => [`étape ${i + 1}`, c]), ...(r.points_cles ?? []).map((c, i) => [`point ${i + 1}`, c])];
  for (const [nom, c] of consignes) {
    texte(c?.texte, `${ou} ${nom}`);
    sourceValide(c?.source, `${ou} ${nom}`);
  }
  if (r.etapes.length < 3 || r.etapes.length > 6) erreurs.push(`${ou} : ${r.etapes.length} étapes`);
  for (const champ of ['muscles', 'materiel']) {
    if (!Array.isArray(r[champ]?.liste)) erreurs.push(`${ou} : ${champ} sans liste`);
    else r[champ].liste.forEach((x, i) => texte(x, `${ou} ${champ} ${i + 1}`));
    sourceValide(r[champ]?.source, `${ou} ${champ}`);
  }
  for (const v of r.variantes ?? []) {
    texte(v.nom, `${ou} variante`);
    sourceValide(v.source, `${ou} variante ${v.nom}`);
    if (v.numero !== null && !squelette.some((x) => x.numero === v.numero)) erreurs.push(`${ou} : variante vers n° ${v.numero} inexistant`);
    if (v.numero === s.numero) erreurs.push(`${ou} : variante vers elle-même`);
  }
  exercices.push({
    numero: s.numero,
    nom: s.nom,
    famille: PAR_NUMERO[s.numero] ?? PAR_SECTION[s.section],
    vigilance: s.ventre, // seule source : la liste validée
    vigilance_pourquoi: s.ventre_pourquoi,
    origines: s.origines,
    ajout_du_coach: s.ajout_du_coach,
    lien: null, // inconnu pour l'instant
    fiche: {
      objectif: r.objectif,
      etapes: r.etapes,
      points_cles: r.points_cles ?? [],
      muscles: r.muscles,
      materiel: r.materiel,
      variantes: (r.variantes ?? []).map(({ nom, numero, type, source }) => ({ nom, numero, type, source })),
    },
  });
}
for (const n of redige.keys()) if (!squelette.some((s) => s.numero === n)) erreurs.push(`n° ${n} rédigé mais absent de la liste`);

// Fiches de séance
const seances = existsSync(join(DOSSIER, 'parts/seances.json')) ? lireJson('parts/seances.json') : [];
const codes = seances.map((s) => s.code);
const attendus = [...Array.from({ length: 14 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 28 }, (_, i) => `V${String(i + 1).padStart(2, '0')}`)];
if (codes.join() !== attendus.join()) erreurs.push(`fiches de séance : ${codes.length} au lieu de 42, ou dans le désordre`);
for (const s of seances) {
  for (const e of s.exercices) {
    if (e.numero !== null && !squelette.some((x) => x.numero === e.numero)) erreurs.push(`${s.code} : n° ${e.numero} inexistant`);
  }
  if (s.source?.lien !== null) remarques.push(`${s.code} : lien renseigné, à vérifier`);
}

// Compte rendu
const parVigilance = exercices.reduce((a, e) => ((a[e.vigilance] = (a[e.vigilance] ?? 0) + 1), a), {});
const parSource = {};
for (const e of exercices) {
  for (const c of [e.fiche.objectif, ...e.fiche.etapes, ...e.fiche.points_cles]) {
    const cle = c.source.startsWith('NOCSY') || c.source === 'Ma Box de Cross' ? 'guides' : /^[TV]\d{2}$/.test(c.source) ? 'séances' : c.source;
    parSource[cle] = (parSource[cle] ?? 0) + 1;
  }
}
console.log(`Exercices : ${exercices.length} / ${squelette.length}`, parVigilance);
console.log('Consignes par source :', parSource);
console.log(`Fiches de séance : ${seances.length}`);
console.log(`Familles :`, exercices.reduce((a, e) => ((a[e.famille] = (a[e.famille] ?? 0) + 1), a), {}));
if (remarques.length) console.log(`\n${remarques.length} remarque(s) à relire :\n- ${remarques.join('\n- ')}`);
if (erreurs.length) {
  console.error(`\n${erreurs.length} ERREUR(S) :\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}

if (!ecrire) {
  console.log('\nContrôle OK. Relancer avec --ecrire pour produire les fichiers de chargement.');
  process.exit(0);
}

// Fichiers produits (privés)
writeFileSync(join(DOSSIER, 'exercices.json'), JSON.stringify(exercices, null, 1));
writeFileSync(join(DOSSIER, 'inspirations.json'), JSON.stringify(seances, null, 1));

const q = (t) => (t === null || t === undefined ? 'null' : `'${String(t).replace(/'/g, "''")}'`);
const tableau = (a) => `array[${a.map(q).join(', ')}]::text[]`;
const lignesEx = exercices.map(
  (e) =>
    `(${e.numero}, ${q(e.nom)}, ${q(e.famille)}, ${q(e.vigilance)}, ${q(e.vigilance_pourquoi)}, ${q(JSON.stringify(e.fiche))}::jsonb, ${tableau(e.origines)}, ${e.ajout_du_coach}, ${q(e.lien)})`,
);
const PAQUET = 37;
const fichiers = [];
for (let i = 0; i < lignesEx.length; i += PAQUET) {
  const nom = `chargement-exercices-${String(i / PAQUET + 1)}.sql`;
  writeFileSync(
    join(DOSSIER, nom),
    `insert into public.exercices (numero, nom, famille, vigilance, vigilance_pourquoi, fiche, origines, ajout_du_coach, lien) values\n${lignesEx.slice(i, i + PAQUET).join(',\n')}\non conflict (numero) do update set nom = excluded.nom, famille = excluded.famille, vigilance = excluded.vigilance, vigilance_pourquoi = excluded.vigilance_pourquoi, fiche = excluded.fiche, origines = excluded.origines, ajout_du_coach = excluded.ajout_du_coach, lien = excluded.lien, mis_a_jour = now();\n`,
  );
  fichiers.push(nom);
}
const lignesSe = seances.map((s) => {
  const { code, titre, ...fiche } = s;
  return `(${q(code)}, ${q(titre)}, ${q(JSON.stringify(fiche))}::jsonb)`;
});
writeFileSync(
  join(DOSSIER, 'chargement-inspirations.sql'),
  `insert into public.inspirations (code, titre, fiche) values\n${lignesSe.join(',\n')}\non conflict (code) do update set titre = excluded.titre, fiche = excluded.fiche, mis_a_jour = now();\n`,
);
fichiers.push('chargement-inspirations.sql');
console.log(`\nÉcrit dans ${DOSSIER} : exercices.json, inspirations.json, ${fichiers.join(', ')}`);
