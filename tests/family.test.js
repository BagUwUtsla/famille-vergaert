import { describe, it, expect } from 'vitest';
import { createFamily } from '../src/lib/family.js';
import { normalize, isLiving } from '../src/lib/normalize.js';
import { findCycles } from '../src/lib/validate.js';
import { hasCsv, loadData } from '../scripts/load.mjs';

const ids = (list) => list.map((x) => (x.person ?? x).id);

// Fabrique de lignes CSV pour les cas synthétiques.
const row = (id, o = {}) => ({
  id, prenom: id, nom: 'Test', nom_naissance: '', sexe: 'M', date_naissance: '', lieu_naissance: '',
  date_deces: '', lieu_deces: '', pere_id: '', mere_id: '', profession: '', photo: '', notes: '', ...o,
});
const urow = (id, a, b, o = {}) => ({ id, conjoint1_id: a, conjoint2_id: b, type: 'mariage', statut: '', date_union: '', lieu_union: '', date_fin: '', notes: '', ...o });

describe.skipIf(!hasCsv())('données réelles', () => {
  const { data } = loadData(undefined, 2026);
  const fam = createFamily(data);

  it('frères et sœurs de Philippe (P015), du plus âgé au plus jeune', () => {
    const s = fam.siblings('P015');
    expect(ids(s)).toEqual(['P005', 'P009', 'P011']);
    expect(s.every((x) => x.half === false)).toBe(true);
  });

  it('enfants de Philippe (P015)', () => {
    expect(ids(fam.children('P015'))).toEqual(['P017', 'P018']);
  });

  it('ascendants d\'Arthur (P001) : 6 générations jusqu\'à Alexandre et Zélia', () => {
    expect(fam.ancestorDepth('P001')).toBe(6);
    const anc = fam.ancestors('P001');
    expect(anc.has('P024')).toBe(true);
    expect(anc.has('P025')).toBe(true);
    let t = fam.ancestorTree('P001');
    const chain = [];
    while (t) { chain.push(t.person.id); t = t.pere; }
    expect(chain).toEqual(['P001', 'P003', 'P005', 'P007', 'P020', 'P024']);
  });

  it('homonymes distingués par id', () => {
    expect(fam.parents('P009').pere.id).toBe('P007');
    expect(fam.get('P022').naissance).toBe('1916-10-17');
    expect(fam.parents('P022').pere.id).toBe('P020');
    expect(fam.parents('P007').pere.id).toBe('P020');
    expect(fam.parents('P026').pere.id).toBe('P024');
  });

  it('unions de Philippe et enfants associés', () => {
    const f = fam.families('P015');
    expect(f).toHaveLength(1);
    expect(f[0].partner.id).toBe('P016');
    expect(ids(f[0].children)).toEqual(['P017', 'P018']);
    expect(f[0].ended).toBe(false);
  });

  it('enfant à parent unique : Julien (P010), fils de Micheline (P009)', () => {
    const f = fam.families('P009');
    expect(f).toHaveLength(1);
    expect(f[0].partner).toBeNull();
    expect(ids(f[0].children)).toEqual(['P010']);
  });

  it('union terminée : Christophe et Marie-Anne divorcés', () => {
    const [f] = fam.families('P003');
    expect(f.ended).toBe(true);
    expect(f.union.statut).toBe('divorce');
  });

  it('Micheline (P022) née avant le mariage de ses parents : rien d\'anormal', () => {
    expect(ids(fam.siblings('P022'))).toEqual(['P023', 'P007']);
  });

  it('vivants et décédés (seuil 100 ans en 2026)', () => {
    const living = data.persons.filter((p) => p.vivant).map((p) => p.id).sort();
    expect(living).toEqual(['P001', 'P002', 'P003', 'P004', 'P006', 'P009', 'P010', 'P012', 'P013', 'P014', 'P015', 'P016', 'P017', 'P018', 'P019']);
  });

  it('nombre de générations, couple souche, doyenne', () => {
    expect(fam.generations()).toBe(6);
    const [root] = fam.rootCouples();
    expect(root.person.id).toBe('P025');
    expect(ids(root.partners)).toEqual(['P024']);
    expect(fam.oldest().id).toBe('P025');
  });

  it('aucune boucle', () => {
    expect(findCycles(new Map(data.persons.map((p) => [p.id, { pere_id: p.pere, mere_id: p.mere }])))).toEqual([]);
  });
});

describe('cas synthétiques', () => {
  it('demi-frères et demi-sœurs', () => {
    const { persons, unions } = normalize([
      row('PERE'), row('M1', { sexe: 'F' }), row('M2', { sexe: 'F' }),
      row('A', { pere_id: 'PERE', mere_id: 'M1', date_naissance: '1980' }),
      row('B', { pere_id: 'PERE', mere_id: 'M2', date_naissance: '1990', sexe: 'F' }),
      row('C', { pere_id: 'PERE', mere_id: 'M1', date_naissance: '1985' }),
      row('D', { pere_id: 'PERE', date_naissance: '1995' }),
    ], [urow('U1', 'PERE', 'M1', { statut: 'divorce' }), urow('U2', 'PERE', 'M2', { date_union: '1989' })]);
    const fam = createFamily({ persons, unions });
    const s = fam.siblings('A');
    expect(ids(s)).toEqual(['C', 'B', 'D']);
    expect(s.map((x) => x.half)).toEqual([false, 'pere', false]);
    // Unions : en cours d'abord, terminées ensuite, puis enfant sans autre parent connu.
    const f = fam.families('PERE');
    expect(f.map((x) => x.partner?.id ?? null)).toEqual(['M2', 'M1', null]);
    expect(ids(f[1].children)).toEqual(['A', 'C']);
  });

  it('union déduite quand les parents n\'ont pas de ligne dans unions.csv', () => {
    const { persons, unions } = normalize([
      row('P'), row('M', { sexe: 'F' }), row('E', { pere_id: 'P', mere_id: 'M' }),
    ], []);
    const [f] = createFamily({ persons, unions }).families('M');
    expect(f.deduced).toBe(true);
    expect(f.partner.id).toBe('P');
    expect(ids(f.children)).toEqual(['E']);
  });

  it('règle « vivant »', () => {
    const o = { currentYear: 2026, livingAfterYears: 100 };
    expect(isLiving({ naissance: '1926', deces: '' }, o)).toBe(false);
    expect(isLiving({ naissance: '1927', deces: '' }, o)).toBe(true);
    expect(isLiving({ naissance: '', deces: '' }, o)).toBe(true);
    expect(isLiving({ naissance: '', deces: '1990' }, o)).toBe(false);
    expect(isLiving({ naissance: '~1930', deces: '' }, o)).toBe(true);
  });

  it('détection de boucle et arbre protégé', () => {
    const { persons, unions } = normalize([row('A', { pere_id: 'B' }), row('B', { pere_id: 'A' })], []);
    const fam = createFamily({ persons, unions });
    expect(fam.ancestorDepth('A')).toBe(2);
    const cycles = findCycles(new Map(persons.map((p) => [p.id, { pere_id: p.pere, mere_id: p.mere }])));
    expect(cycles).toHaveLength(1);
  });
});
