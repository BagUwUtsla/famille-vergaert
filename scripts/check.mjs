// npm run check : valide personnes.csv et unions.csv, écrit rapport-donnees.md.
// Code de sortie 1 s'il y a des erreurs bloquantes.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../src/lib/csv.js';
import { validate } from '../src/lib/validate.js';

const root = resolve(import.meta.dirname, '..');
const read = (f) => {
  const path = resolve(root, f);
  if (!existsSync(path)) {
    console.error(`Fichier introuvable : ${f}. Exportez la feuille Excel en « CSV UTF-8 » à la racine du projet.`);
    process.exit(1);
  }
  return parseCsv(readFileSync(path, 'utf8'));
};

const persons = read('personnes.csv');
const unions = read('unions.csv');
const { errors, warnings, infos, stats } = validate(persons, unions, {
  photoExists: (name) => existsSync(resolve(root, 'photos', name)),
});

const now = new Date().toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
const section = (title, list, empty) =>
  `## ${title} (${list.length})\n\n${list.length ? list.map((l) => `- ${l}`).join('\n') : `_${empty}_`}\n`;

const md = `# Rapport de données – Famille Vergaert

Généré le ${now}.

- **${stats.persons}** personnes, **${stats.unions}** unions, **${stats.generations ?? '?'}** générations.
- Verdict : ${errors.length ? `**${errors.length} erreur(s) bloquante(s)** : le site ne sera pas construit tant qu'elles ne sont pas corrigées.` : '**aucune erreur bloquante**, le site peut être construit.'}

${section('Erreurs (bloquantes)', errors, 'Aucune erreur.')}
${section('Avertissements (à vérifier)', warnings, 'Aucun avertissement.')}
${section('Informations', infos, 'Rien à signaler.')}`;

writeFileSync(resolve(root, 'rapport-donnees.md'), md, 'utf8');

const c = { red: '\x1b[31m', yel: '\x1b[33m', cya: '\x1b[36m', grn: '\x1b[32m', dim: '\x1b[2m', off: '\x1b[0m' };
console.log(`\nRapport de données : ${stats.persons} personnes, ${stats.unions} unions, ${stats.generations ?? '?'} générations\n`);
const print = (title, list, color) => {
  console.log(`${color}${title} (${list.length})${c.off}`);
  for (const l of list) console.log(`  ${color}•${c.off} ${l}`);
  console.log();
};
print('ERREURS (bloquantes)', errors, c.red);
print('AVERTISSEMENTS (à vérifier)', warnings, c.yel);
print('INFORMATIONS', infos, c.cya);
console.log(errors.length
  ? `${c.red}✗ ${errors.length} erreur(s) à corriger dans le classeur.${c.off}`
  : `${c.grn}✓ Aucune erreur bloquante.${c.off}`);
console.log(`${c.dim}Rapport complet : rapport-donnees.md${c.off}\n`);
process.exit(errors.length ? 1 : 0);
