// npm run data [-- --public] : écrit data/data.json (dossier ignoré par Git) pour inspection.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT } from './load.mjs';
import { generate } from './generate.mjs';

const target = process.argv.includes('--public') ? 'public' : 'full';
try {
  const { json, photos } = generate({ target, root: ROOT });
  mkdirSync(resolve(ROOT, 'data'), { recursive: true });
  const file = resolve(ROOT, 'data', 'data.json');
  writeFileSync(file, JSON.stringify(json, null, 2), 'utf8');
  const living = json.persons.filter((p) => p.vivant).length;
  console.log(`data.json (${target === 'public' ? 'public' : 'complet'}) : ${json.persons.length} personnes dont ${living} vivantes, ${json.unions.length} unions, ${photos.length} photo(s).`);
  console.log(`→ ${file}`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
