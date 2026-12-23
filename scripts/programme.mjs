// Préparation hebdomadaire, côté Mac : contrôle le programme écrit par le coach et prépare son envoi.
//
//   node scripts/programme.mjs <dossier>            contrôle seulement (n'écrit rien)
//   node scripts/programme.mjs <dossier> --ecrire   écrit resume.md et chargement.sql dans le dossier
//
// <dossier> : assets/prive/programmes/AAAA-MM-JJ (le lundi de départ), qui contient curtis.json et,
// si elle n'a pas choisi de programme de base, malaurie.json (format : src/regles/programme.ts, type Programme, sans « id »).
//
// Ce script ne contient AUCUNE donnée : tout est lu dans assets/prive (ignoré par Git) et dans le
// plan RunCoach, et tout ce qu'il produit reste dans assets/prive. Le chargement dans le casier se
// fait ensuite depuis le Mac (outil Supabase), après l'accord de Curtis, jamais depuis l'app.
//
// Contrôles, dans l'ordre :
//   1. les règles de sécurité de src/regles/programme.ts (les mêmes que dans les tests) ;
//   2. les séances communes (« On y va ensemble ») : tout le groupe a A et B, avec les mêmes blocs ;
//   3. pour Curtis : chaque sortie du plan RunCoach de la période est recopiée, à la bonne date, avec
//      le bon titre ; les séances d'allure et les sorties longues sont marquées « clés ». Le détail
//      de chaque sortie (distance, blocs, allures, mot du coach) est recopié par ce script depuis le
//      plan, jamais écrit à la main, puis contrôlé (src/regles/course.ts).
//
// Objectifs de course : lus dans assets/prive/objectifs.json ({ "<prénom>": [ObjectifCourse…] }),
// rangés au casier par identifiant (mise à jour, jamais d'effacement).
// La base refait le contrôle de prudence à l'enregistrement (troisième barrière).
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { controlerSorties, objectifValide } from '../src/regles/course.ts';
import { ajouterJours, controlerCommunes, controlerProgramme, estJambesLourdes, semainesDuProgramme } from '../src/regles/programme.ts';

const RUNCOACH = '/Users/curtissaint-paul/Claudec/runcoach';
const BIBLIOTHEQUE = 'assets/prive/bibliotheque/exercices.json';
const OBJECTIFS = 'assets/prive/objectifs.json';
// Prudence et finisher par profil. La base reste l'autorité (prive.comptes_autorises.prudence) :
// en cas de doute, un profil est prudent.
const PROFILS = {
  Curtis: { fichier: 'curtis.json', prudent: false, finisher: true, runcoach: true },
  Malaurie: { fichier: 'malaurie.json', prudent: true, finisher: false, runcoach: false },
};
// Zones RunCoach qui font d'une sortie une séance « clé » (allure, seuil, VMA, course).
const ZONES_CLES = new Set(['sp', 'z3', 'z4', 'z5', 'obj', 'course']);

const [dossier] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ecrire = process.argv.includes('--ecrire');
if (!dossier || !existsSync(dossier)) {
  console.error('Usage : node scripts/programme.mjs assets/prive/programmes/AAAA-MM-JJ [--ecrire]');
  process.exit(2);
}

const bibliotheque = JSON.parse(readFileSync(BIBLIOTHEQUE, 'utf8'));
const parNumero = new Map(bibliotheque.map((e) => [e.numero, e]));

function lirePlan() {
  const json = execFileSync(
    join(RUNCOACH, '.venv/bin/python'),
    ['-c', 'import yaml,json,sys; print(json.dumps(yaml.safe_load(open(sys.argv[1])), default=str))', join(RUNCOACH, 'config/plan.yaml')],
    { encoding: 'utf8' },
  );
  return JSON.parse(json);
}

// Une zone du plan → son allure en clair. Les zones cardiaques (z1…z5) gardent leur numéro entre
// parenthèses : le plan l'emploie dans ses textes (« de Z1 vers Z2 »).
function rythmeDe(plan, zone) {
  const a = plan.allures?.[zone];
  if (!a) return null;
  const numero = /^z(\d)$/.exec(zone)?.[1];
  return { zone: numero ? `${a.label} (zone ${numero})` : a.label, allure: a.min && a.max ? `${a.min}-${a.max}` : null, pulsations: a.fc ?? null };
}

function sortieDe(plan, s) {
  const texte = (t) => (typeof t === 'string' && t.trim() ? t.trim().replace(/\s+/g, ' ') : null);
  return {
    distance_km: typeof s.distance_km === 'number' ? s.distance_km : null,
    rythme: rythmeDe(plan, s.zone),
    blocs: (s.blocs ?? []).map((b) => ({ titre: b.label, duree: texte(b.duree), repos: texte(b.repos), rythme: rythmeDe(plan, b.zone) })),
    mot: texte(s.detail),
  };
}

function sortiesRunCoach(du, au) {
  const plan = lirePlan();
  return plan.semaines
    .flatMap((s) => s.seances)
    .filter((s) => s.date >= du && s.date <= au)
    .map((s) => ({ jour: s.date, titre: s.titre, cle: ZONES_CLES.has(s.zone) || /^Sortie longue/.test(s.titre), sortie: sortieDe(plan, s) }));
}

const objectifsParPrenom = existsSync(OBJECTIFS) ? JSON.parse(readFileSync(OBJECTIFS, 'utf8')) : {};

const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
const erreurs = [];
const programmes = [];

for (const [prenom, profil] of Object.entries(PROFILS)) {
  const chemin = join(dossier, profil.fichier);
  if (!existsSync(chemin)) {
    console.log(`\n${prenom} : pas de ${profil.fichier}, son programme de base suffit (rien ne lui est envoyé).`);
    continue;
  }
  const p = JSON.parse(readFileSync(chemin, 'utf8'));
  const { refus, remarques } = controlerProgramme({ id: 'controle', ...p }, { prudent: profil.prudent, finisher: profil.finisher, bibliotheque });

  const courses = p.seances.filter((s) => s.nature === 'course');
  if (profil.runcoach) {
    for (const sortie of sortiesRunCoach(p.du, p.au)) {
      const recopiee = courses.find((s) => s.jour === sortie.jour);
      if (!recopiee) refus.push(`Sortie RunCoach du ${sortie.jour} absente : « ${sortie.titre} ».`);
      else {
        recopiee.sortie = sortie.sortie; // le détail vient du plan, jamais du fichier écrit à la main
        if (recopiee.titre !== sortie.titre) refus.push(`${sortie.jour} : titre « ${recopiee.titre} » au lieu de « ${sortie.titre} » (RunCoach).`);
        if (recopiee.cle !== sortie.cle) refus.push(`${sortie.jour} : « ${sortie.titre} » doit être ${sortie.cle ? '' : 'non '}clé.`);
      }
    }
    const dates = new Set(sortiesRunCoach(p.du, p.au).map((s) => s.jour));
    for (const c of courses) if (!dates.has(c.jour)) refus.push(`${c.jour} : course absente du plan RunCoach.`);
  } else if (courses.length > 0) {
    refus.push(`${prenom} : pas de course dans son programme (pas de plan de course).`);
  }

  refus.push(...controlerSorties(p.seances));
  for (const o of objectifsParPrenom[prenom] ?? []) if (!objectifValide(o)) refus.push(`Objectif mal formé : ${JSON.stringify(o)}`);

  console.log(`\n${prenom} — du ${p.du} au ${p.au}`);
  if (remarques.length) console.log(`  ${remarques.length} remarque(s) :\n  - ${remarques.join('\n  - ')}`);
  if (refus.length) {
    console.log(`  REFUSÉ (${refus.length}) :\n  - ${refus.join('\n  - ')}`);
    erreurs.push(...refus.map((r) => `${prenom} : ${r}`));
  } else console.log('  Contrôle de sécurité : OK');
  programmes.push({ prenom, profil, p: { ...p, id: randomUUID() } });
}

// Séances à plusieurs : contrôlées sur le groupe entier (mêmes blocs pour tous, A et B chez chacun).
if (programmes.length > 1) {
  const groupe = controlerCommunes(programmes.map(({ prenom, p }) => ({ prenom, p })));
  console.log('\nSéances communes (groupe)');
  if (groupe.remarques.length) console.log(`  ${groupe.remarques.length} remarque(s) :\n  - ${groupe.remarques.join('\n  - ')}`);
  if (groupe.refus.length) {
    console.log(`  REFUSÉ (${groupe.refus.length}) :\n  - ${groupe.refus.join('\n  - ')}`);
    erreurs.push(...groupe.refus.map((r) => `Groupe : ${r}`));
  } else console.log('  Contrôle du groupe : OK');
}

if (!programmes.length) erreurs.push('aucun programme dans le dossier');
if (erreurs.length) {
  console.error(`\nProgramme refusé : ${erreurs.length} problème(s). Rien n'est écrit.`);
  process.exit(1);
}
if (!ecrire) {
  console.log('\nContrôle OK. Relancer avec --ecrire pour produire resume.md et chargement.sql.');
  process.exit(0);
}

// ───────────── Résumé lisible, pour la validation de Curtis ─────────────
const date = (j) => `${JOURS[(new Date(`${j}T12:00:00Z`).getUTCDay() + 6) % 7]} ${j.slice(8)}/${j.slice(5, 7)}`;
let md = `# Préparation du ${new Date().toLocaleDateString('fr-FR')}\n\nContrôle de sécurité : OK (${programmes.map((x) => x.prenom).join(', ')}).\n`;
for (const { prenom, p } of programmes) {
  md += `\n## ${prenom} — du ${date(p.du)} au ${date(p.au)}\n\n**Ce qui change :** ${p.resume}\n`;
  for (const semaine of semainesDuProgramme(p)) {
    md += `\n### Semaine du ${date(semaine.du)}\n`;
    const recup = p.seances.find((s) => s.nature === 'recuperation' && s.jour === semaine.du);
    md += recup
      ? `- si « pas bien » : **${recup.titre}** (${recup.duree_min} min) : ${recup.blocs.flatMap((b) => b.exercices.map((e) => e.nom)).join(' · ')}\n`
      : '- si « pas bien » : aucune récupération (refusé par le contrôle)\n';
    for (const c of p.seances.filter((s) => s.nature === 'commune' && s.jour === semaine.du)) {
      const lettre = c.id.split('-')[1].toUpperCase();
      md += `- à plusieurs ${lettre} : **${c.titre}** (${c.duree_min} min · ${c.difficulte ?? 'difficulté ?'}) : ${c.blocs
        .map((b) => `${b.finisher ? `Finisher ${b.theme}` : b.titre}${b.duree_min ? ` ${b.duree_min} min` : ''} (${b.exercices.map((e) => e.nom).join(' · ')})`)
        .join(' · ')}\n`;
    }
    for (const { jour, seances } of semaine.jours) {
      if (seances.length === 0) {
        md += `- ${date(jour)} : repos\n`;
        continue;
      }
      for (const s of seances) {
        if (s.nature === 'cours') md += `- ${date(jour)} : cours coaché\n`;
        else if (s.nature === 'course') md += `- ${date(jour)} : course · ${s.titre}${s.cle ? ' (clé)' : ''}${s.sortie ? ` · ${s.sortie.blocs.length} bloc(s)${s.sortie.distance_km ? `, ${s.sortie.distance_km} km` : ''}` : ''}\n`;
        else {
          const lourd = estJambesLourdes(s, bibliotheque) ? ' · jambes lourdes' : '';
          md += `- ${date(jour)} : **open gym · ${s.titre}** (${s.duree_min} min · ${s.difficulte ?? 'difficulté ?'}${lourd})\n`;
          const blocs = (liste, retrait) => {
            for (const b of liste) {
              const noms = b.exercices.map((e) => {
                const fiche = e.numero === null ? null : parNumero.get(e.numero);
                const v = fiche && fiche.vigilance === 'moderee' && PROFILS[prenom].prudent ? ' ⚠︎' : '';
                return `${e.nom}${e.volume ? ` ${e.volume}` : ''}${v}`;
              });
              md += `${retrait}- ${b.finisher ? `Finisher ${b.theme}` : b.titre}${b.format ? ` (${b.format})` : ''}${b.duree_min ? `, ${b.duree_min} min` : ''} : ${noms.join(' · ')}\n`;
            }
          };
          if (s.bureau) md += '  - **version salle**\n';
          blocs(s.blocs, s.bureau ? '    ' : '  ');
          if (s.bureau) {
            md += `  - **version bureau** (${s.bureau.duree_min} min)\n`;
            blocs(s.bureau.blocs, '    ');
          }
        }
      }
    }
  }
}
writeFileSync(join(dossier, 'resume.md'), md);

// ───────────── SQL de chargement (une transaction : tout ou rien) ─────────────
const q = (t) => (t === null || t === undefined ? 'null' : `'${String(t).replace(/'/g, "''")}'`);
let sql = 'begin;\n';
for (const { prenom, p } of programmes) {
  const qui = `(select id from public.profils where prenom = ${q(prenom)})`;
  sql += `insert into public.programmes (id, proprietaire, du, au, prepare_le, resume) values (${q(p.id)}, ${qui}, ${q(p.du)}, ${q(p.au)}, ${q(p.prepare_le)}, ${q(p.resume)});\n`;
  const lignes = p.seances.map(
    (s) =>
      `(${q(p.id)}, ${q(s.id)}, ${qui}, ${q(s.jour)}, ${q(s.nature)}, ${q(s.titre)}, ${q(s.objectif)}, ${s.duree_min ?? 'null'}, ${q(s.difficulte ?? null)}, ${s.cle}, ${q(JSON.stringify(s.blocs))}::jsonb, ${s.sortie ? `${q(JSON.stringify(s.sortie))}::jsonb` : 'null'}, ${s.bureau ? `${q(JSON.stringify(s.bureau))}::jsonb` : 'null'})`,
  );
  sql += `insert into public.seances_prevues (programme, id, proprietaire, jour, nature, titre, objectif, duree_min, difficulte, cle, blocs, sortie, bureau) values\n${lignes.join(',\n')};\n`;
  const objectifs = objectifsParPrenom[prenom] ?? [];
  if (objectifs.length) {
    const valeurs = objectifs.map((o) => `(${qui}, ${q(o.id)}, ${q(o.nom)}, ${q(o.lieu)}, ${q(o.du)}, ${q(o.au)}, ${o.distance_km ?? 'null'}, ${q(o.but)}, ${q(o.depuis)})`);
    sql += `insert into public.objectifs_course (proprietaire, id, nom, lieu, du, au, distance_km, but, depuis) values\n${valeurs.join(',\n')}\n`;
    sql += 'on conflict (proprietaire, id) do update set nom = excluded.nom, lieu = excluded.lieu, du = excluded.du, au = excluded.au, distance_km = excluded.distance_km, but = excluded.but, depuis = excluded.depuis, note_le = now();\n';
  }
}
sql += 'commit;\n';
writeFileSync(join(dossier, 'chargement.sql'), sql);
console.log(`\nÉcrit dans ${dossier} : resume.md, chargement.sql (${programmes.map((x) => `${x.prenom} ${x.p.id}`).join(', ')})`);
console.log(`Fin de la période : ${ajouterJours(programmes[0].p.du, 27)}`);
