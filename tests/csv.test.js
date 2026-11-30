import { describe, it, expect } from 'vitest';
import { parseCsv } from '../src/lib/csv.js';

describe('lecture CSV', () => {
  it('virgules, guillemets et BOM', () => {
    const rows = parseCsv('﻿id,nom,notes\r\nP1,Exemple,"Une note, avec ""guillemets"""\r\n');
    expect(rows).toEqual([{ _line: 2, id: 'P1', nom: 'Exemple', notes: 'Une note, avec "guillemets"' }]);
  });

  it('points-virgules (Excel en français)', () => {
    const rows = parseCsv('id;nom;lieu\nP1;Exemple;Ville, quartier\n\n');
    expect(rows).toEqual([{ _line: 2, id: 'P1', nom: 'Exemple', lieu: 'Ville, quartier' }]);
  });
});
