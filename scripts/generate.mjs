// Transforme les CSV en data.json (complet ou public) et prépare la liste des photos.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadData } from './load.mjs';
import { validate } from '../src/lib/validate.js';
import { applyPrivacy } from '../src/lib/privacy.js';

/**
 * @param {{target:'full'|'public', root?:string}} opts
 * @returns {{json:object, photos:{fileName:string, src:string}[], report:object, site:object}}
 * Lève une erreur (avec `report`) si le rapport de données contient des erreurs bloquantes.
 */
export function generate({ target, root }) {
  const currentYear = new Date().getFullYear();
  const { site, personRows, unionRows, data } = loadData(root, currentYear);
  const report = validate(personRows, unionRows, { currentYear });
  if (report.errors.length) {
    const err = new Error(`${report.errors.length} erreur(s) dans les données. Lancez « npm run check » pour le détail.`);
    err.report = report;
    throw err;
  }

  const out = target === 'public' ? applyPrivacy(data, site.privacy) : data;

  // Seules les photos réellement publiables sont copiées ; le nom d'origine n'est pas conservé.
  const photos = [];
  for (const p of out.persons) {
    if (!p.photo) continue;
    const src = resolve(root ?? resolve(import.meta.dirname, '..'), 'photos', p.photo);
    if ((target === 'public' && p.vivant) || !existsSync(src)) { p.photo = ''; continue; }
    const fileName = `photos/${p.id}.webp`;
    photos.push({ fileName, src });
    p.photo = fileName;
  }

  const json = {
    titre: site.titre,
    signification: site.signification,
    accueil: site.accueil,
    public: target === 'public',
    annee: currentYear,
    persons: out.persons,
    unions: out.unions,
  };
  return { json, photos, report, site };
}

/** Redimensionne une photo à 600 px de large maximum, en WebP. */
export async function resizePhoto(src) {
  const { default: sharp } = await import('sharp');
  return sharp(src).rotate().resize({ width: 600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}
