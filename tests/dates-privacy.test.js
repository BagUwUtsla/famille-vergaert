import { describe, it, expect } from 'vitest';
import { parseDate, formatDate, formatDateWithPrep } from '../src/lib/dates.js';
import { applyPrivacy } from '../src/lib/privacy.js';

describe('dates', () => {
  it('formats français', () => {
    expect(formatDate(parseDate('1963-01-26'))).toBe('26 janvier 1963');
    expect(formatDate(parseDate('1963-01'))).toBe('janvier 1963');
    expect(formatDate(parseDate('1963'))).toBe('1963');
    expect(formatDate(parseDate('~1890'))).toBe('vers 1890');
    expect(formatDate(parseDate('1985-09-01'))).toBe('1er septembre 1985');
    expect(formatDate(parseDate('1985-09-13'), { short: true })).toBe('13 sept. 1985');
    expect(formatDateWithPrep(parseDate('1963-01-26'))).toBe('le 26 janvier 1963');
    expect(formatDateWithPrep(parseDate('1963'))).toBe('en 1963');
  });

  it('dates invalides', () => {
    expect(parseDate('')).toBeNull();
    for (const s of ['1963-13', '1963-02-30', '59', '26/01/1963', 'vers 1890']) {
      expect(parseDate(s).valid).toBe(false);
    }
    expect(parseDate('2000-02-29').valid).toBe(true);
  });
});

describe('vie privée', () => {
  const data = {
    persons: [
      { id: 'V', prenom: 'Jean', nom: 'Exemple', nomNaissance: 'X', sexe: 'M', naissance: '2000-01-01', lieuNaissance: 'Ville-A', profession: 'Métier', photo: 'a.jpg', notes: 'n', vivant: true },
      { id: 'D', prenom: 'Paul', nom: 'Exemple', nomNaissance: '', sexe: 'M', naissance: '1900', lieuNaissance: 'Ville-B', profession: 'Peintre', photo: 'g.jpg', notes: 'n', vivant: false },
    ],
    unions: [
      { id: 'U1', a: 'V', b: 'D', type: 'mariage', statut: '', date: '2020', lieu: 'Ville-A', fin: '', notes: 'x' },
    ],
  };

  it('retire les données des vivants, garde celles des décédés', () => {
    const out = applyPrivacy(data);
    const [v, d] = out.persons;
    expect(v).toMatchObject({ prenom: 'Jean', nom: 'Exemple', nomNaissance: '', naissance: '', lieuNaissance: '', profession: '', photo: '', notes: '', masque: true });
    expect(d).toMatchObject({ naissance: '1900', lieuNaissance: 'Ville-B', profession: 'Peintre', photo: 'g.jpg' });
    expect(out.unions[0]).toMatchObject({ type: 'mariage', date: '', lieu: '', notes: '' });
    expect(data.persons[0].naissance).toBe('2000-01-01'); // l'original n'est pas modifié
  });

  it('livingNames', () => {
    expect(applyPrivacy(data, { livingNames: 'initial' }).persons[0]).toMatchObject({ prenom: 'Jean', nom: 'E.', nomNaissance: '' });
    expect(applyPrivacy(data, { livingNames: 'hidden' }).persons[0]).toMatchObject({ prenom: 'Personne vivante', nom: '' });
  });
});
