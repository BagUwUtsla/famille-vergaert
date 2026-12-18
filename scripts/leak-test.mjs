// Test anti-fuite : après build:public, vérifie qu'aucun nom de naissance, aucune date, aucun lieu, aucune profession,
// aucune note ni photo de personne vivante ne figure dans les fichiers de dist/.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadData, ROOT } from './load.mjs';
import { parseDate, formatDate } from '../src/lib/dates.js';
import { PRIVATE_PERSON_FIELDS, PRIVATE_UNION_FIELDS } from '../src/lib/privacy.js';

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

export function leakCheck(distDir = resolve(ROOT, 'dist'), root = ROOT) {
  const problems = [];
  if (!existsSync(distDir)) return [`Dossier ${distDir} absent : lancez d'abord « npm run build:public ».`];

  const { data } = loadData(root);
  const living = data.persons.filter((p) => p.vivant);
  const livingIds = new Set(living.map((p) => p.id));
  const sensitiveUnions = data.unions.filter((u) => livingIds.has(u.a) || livingIds.has(u.b));

  // 1. Contrôle structurel de data.json
  const jsonPath = join(distDir, 'data.json');
  if (!existsSync(jsonPath)) problems.push('dist/data.json absent.');
  else {
    const pub = JSON.parse(readFileSync(jsonPath, 'utf8'));
    if (!pub.public) problems.push('dist/data.json n\'est pas un build public (public: false).');
    for (const p of pub.persons) {
      if (!livingIds.has(p.id)) continue;
      for (const f of PRIVATE_PERSON_FIELDS) if (p[f]) problems.push(`data.json : ${p.id} (vivant) a un champ « ${f} » = « ${p[f]} ».`);
    }
    for (const u of pub.unions) {
      if (!livingIds.has(u.a) && !livingIds.has(u.b)) continue;
      for (const f of PRIVATE_UNION_FIELDS) if (u[f]) problems.push(`data.json : union ${u.id} (avec un vivant) a un champ « ${f} » = « ${u[f]} ».`);
    }
  }

  // 2. Recherche textuelle dans tous les fichiers produits.
  // Une valeur partagée avec une donnée publique légitime (ex. « Roubaix », lieu de naissance d'un
  // défunt) ne peut pas être cherchée en texte : le contrôle structurel ci-dessus la couvre.
  const allowed = [];
  for (const p of data.persons) if (!p.vivant) for (const f of PRIVATE_PERSON_FIELDS) if (p[f]) allowed.push(p[f]);
  for (const u of data.unions) if (!sensitiveUnions.includes(u)) for (const f of PRIVATE_UNION_FIELDS) if (u[f]) allowed.push(u[f]);
  const isAllowed = (s) => allowed.some((a) => a.includes(s));

  const needles = new Map();
  const add = (value, what) => {
    if (!value || value.length < 3 || isAllowed(value)) return;
    needles.set(value, what);
  };
  const addDate = (raw, what) => {
    const d = parseDate(raw);
    // Une année seule (« 1900 ») apparaît partout dans du code : contrôlée par la structure uniquement.
    if (!d || !d.valid || !d.month) return;
    add(raw.replace(/^~/, ''), what);
    add(formatDate(d), what);
    add(formatDate(d, { short: true }), what);
  };
  for (const p of living) {
    const who = `${p.prenom} ${p.nom} (${p.id})`;
    addDate(p.naissance, `date de naissance de ${who}`);
    add(p.lieuNaissance, `lieu de naissance de ${who}`);
    add(p.profession, `profession de ${who}`);
    add(p.notes, `notes de ${who}`);
    add(p.photo, `photo de ${who}`);
  }
  for (const u of sensitiveUnions) {
    addDate(u.date, `date de l'union ${u.id}`);
    addDate(u.fin, `date de fin de l'union ${u.id}`);
    add(u.lieu, `lieu de l'union ${u.id}`);
    add(u.notes, `notes de l'union ${u.id}`);
  }

  for (const file of walk(distDir)) {
    const rel = relative(distDir, file).replaceAll('\\', '/');
    if (/\.(csv|xlsx?|ods|md)$/i.test(rel)) problems.push(`Fichier de données présent dans dist : ${rel}.`);
    const m = /^photos\/(.+)\.webp$/.exec(rel);
    if (m && livingIds.has(m[1])) problems.push(`Photo d'une personne vivante publiée : ${rel}.`);
    if (/\.(woff2?|webp|jpe?g|png)$/i.test(rel)) continue;
    const text = readFileSync(file, 'utf8');
    for (const [needle, what] of needles) {
      if (text.includes(needle)) problems.push(`${rel} contient « ${needle} » (${what}).`);
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = leakCheck();
  if (problems.length) {
    console.error(`\x1b[31m✗ FUITE DE DONNÉES : ${problems.length} problème(s). Ne pas déployer.\x1b[0m`);
    for (const p of problems) console.error(`  • ${p}`);
    process.exit(1);
  }
  console.log('\x1b[32m✓ Test anti-fuite réussi : aucune donnée sensible de personne vivante dans dist/.\x1b[0m');
}
