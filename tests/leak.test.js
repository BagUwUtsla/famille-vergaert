import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hasCsv, ROOT } from '../scripts/load.mjs';
import { leakCheck } from '../scripts/leak-test.mjs';

const dist = resolve(ROOT, 'dist');
const isPublicBuild = existsSync(resolve(dist, 'data.json'))
  && JSON.parse(readFileSync(resolve(dist, 'data.json'), 'utf8')).public === true;

describe.skipIf(!hasCsv() || !isPublicBuild)('test anti-fuite sur dist/ (après npm run build:public)', () => {
  it('aucune donnée sensible de personne vivante', () => {
    expect(leakCheck(dist)).toEqual([]);
  });
});

describe.skipIf(!hasCsv() || !existsSync(resolve(ROOT, 'dist-full', 'data.json')))('le test détecte une fuite', () => {
  it('signale les données du build complet', () => {
    expect(leakCheck(resolve(ROOT, 'dist-full')).length).toBeGreaterThan(0);
  });
});
