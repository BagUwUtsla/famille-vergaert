// Lecture des fichiers locaux (CSV, site.json), partagée par les scripts, Vite et les tests.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../src/lib/csv.js';
import { normalize } from '../src/lib/normalize.js';

export const ROOT = resolve(import.meta.dirname, '..');
export const CSV_FILES = ['personnes.csv', 'unions.csv'];

export function readSite(root = ROOT) {
  const site = JSON.parse(readFileSync(resolve(root, 'site.json'), 'utf8'));
  site.privacy = { livingAfterYears: 100, livingNames: 'full', ...site.privacy };
  return site;
}

export function hasCsv(root = ROOT) {
  return CSV_FILES.every((f) => existsSync(resolve(root, f)));
}

export function readRows(root = ROOT) {
  const [personRows, unionRows] = CSV_FILES.map((f) => {
    const path = resolve(root, f);
    if (!existsSync(path)) {
      throw new Error(`Fichier introuvable : ${f}. Exportez la feuille Excel en « CSV UTF-8 » à la racine du projet.`);
    }
    return parseCsv(readFileSync(path, 'utf8'));
  });
  return { personRows, unionRows };
}

/** Données complètes normalisées (avec `vivant` et `ordre`). */
export function loadData(root = ROOT, currentYear = new Date().getFullYear()) {
  const site = readSite(root);
  const { personRows, unionRows } = readRows(root);
  const data = normalize(personRows, unionRows, { currentYear, livingAfterYears: site.privacy.livingAfterYears });
  return { site, personRows, unionRows, data };
}
