// Textes affichés : noms, années, lignes de naissance/décès, mentions d'union.
import { parseDate, formatDate, formatDateWithPrep } from '../lib/dates.js';

export const accord = (p, m, f) => (p?.sexe === 'F' ? f : m);
export const fullName = (p) => [p.prenom, p.nom].filter(Boolean).join(' ') || 'Nom inconnu';
export const initials = (p) => `${p.prenom?.[0] ?? ''}${p.nom?.[0] ?? ''}`.toUpperCase() || '?';
export const sexWord = (p) => (p.sexe === 'F' ? 'femme' : p.sexe === 'M' ? 'homme' : '');

export const year = (raw) => {
  const d = parseDate(raw);
  return d?.valid ? `${d.approx ? 'vers ' : ''}${d.year}` : '';
};

/** « 1928 – 2016 », « 1963 », « ? – 1936 ». */
export function years(p) {
  const b = year(p.naissance);
  const d = year(p.deces);
  if (b && d) return `${b} – ${d}`;
  if (d) return `? – ${d}`;
  return b;
}

export const nee = (p) => (p.nomNaissance ? `${accord(p, 'né', 'née')} ${p.nomNaissance}` : '');

/** Ligne secondaire d'une carte : années, puis « née X », sinon lieu de naissance. */
export const cardSub = (p) => [years(p), nee(p) || p.lieuNaissance].filter(Boolean).join(' · ');

/** Nom suivi de l'année de naissance, pour distinguer les homonymes. */
export const nameWithYear = (p) => (year(p.naissance) ? `${fullName(p)} (${year(p.naissance)})` : fullName(p));

export function birthLine(p) {
  if (p.masque) return 'Dates et lieux non publiés (personne vivante)';
  const d = parseDate(p.naissance);
  const date = d?.valid ? formatDateWithPrep(d) : '';
  if (!date && !p.lieuNaissance) return 'Naissance : date inconnue';
  return [accord(p, 'Né', 'Née'), date, p.lieuNaissance && `à ${p.lieuNaissance}`].filter(Boolean).join(' ')
    + (date ? '' : ' (date inconnue)');
}

export function deathLine(p) {
  if (!p.deces && !p.lieuDeces) return '';
  const d = parseDate(p.deces);
  const date = d?.valid ? formatDateWithPrep(d) : '';
  return [accord(p, 'Décédé', 'Décédée'), date, p.lieuDeces && `à ${p.lieuDeces}`].filter(Boolean).join(' ');
}

const TYPE = { mariage: 'Mariage', pacs: 'PACS', 'union libre': 'Union libre' };
// Accordés avec la personne dont on lit la fiche : « Marié » / « Mariée ».
const VERB = {
  mariage: (p) => accord(p, 'Marié', 'Mariée'),
  pacs: (p) => accord(p, 'Pacsé', 'Pacsée'),
  'union libre': () => 'En union libre',
};

/** Statut court : « en cours », « divorcé(e) », « séparé(e) », « veuvage » (ou « veuf/veuve » du point de vue de `self`). */
export function unionStatus(fam, self, { short = false } = {}) {
  const u = fam.union;
  if (!u) return '';
  const f = parseDate(u.fin);
  const when = !short && f?.valid ? ` ${formatDateWithPrep(f)}` : '';
  switch (u.statut) {
    case 'divorce': return `${accord(self, 'divorcé', 'divorcée')}${when}`;
    case 'séparation': return `${accord(self, 'séparé', 'séparée')}${when}`;
    case 'veuvage': {
      const partnerDead = fam.partner && (fam.partner.deces || !fam.partner.vivant);
      if (short) return 'veuvage';
      if (self.deces || !self.vivant) return ''; // pas de « veuvage » dans la fiche d'une personne décédée
      if (!partnerDead) return 'veuvage';
      return accord(self, 'veuf', 'veuve') + (when && ` depuis${when}`);
    }
    case 'en cours': return short ? 'en cours' : 'union en cours';
    default: return self.vivant && fam.partner?.vivant ? (short ? 'en cours' : 'union en cours') : '';
  }
}

/** Phrase du bandeau : « Marié le 13 septembre 1985 à Roubaix · union en cours ». */
export function unionSentence(fam, self) {
  if (fam.deduced) return 'Union non renseignée';
  const u = fam.union;
  if (!u) return '';
  const d = parseDate(u.date);
  const when = d?.valid ? formatDateWithPrep(d) : '';
  let first = '';
  if (u.type || when || u.lieu) {
    first = [VERB[u.type]?.(self) ?? 'Union', when, u.lieu && `à ${u.lieu}`].filter(Boolean).join(' ');
  }
  return [first, unionStatus(fam, self)].filter(Boolean).join(' · ') || 'Union (détails non renseignés)';
}

/** Deux lignes compactes pour l'arbre : [« Mariage · 13 sept. 1985 », « Roubaix · en cours »]. */
export function unionLines(fam, self) {
  if (!fam.partner) return ['Autre parent', 'non renseigné'];
  if (fam.deduced) return ['Union', 'non renseignée'];
  const u = fam.union;
  const d = parseDate(u.date);
  const l1 = [TYPE[u.type] ?? 'Union', d?.valid && formatDate(d, { short: true })].filter(Boolean).join(' · ');
  const l2 = [u.lieu, unionStatus(fam, self, { short: true })].filter(Boolean).join(' · ');
  return [l1, l2];
}

/** Ligne secondaire d'un partenaire sur téléphone : « née Hequette · mariage 1985 · en cours ». */
export function partnerSub(fam, self) {
  const p = fam.partner;
  if (fam.deduced) return [nee(p) || years(p), 'union non renseignée'].filter(Boolean).join(' · ');
  const u = fam.union;
  const kind = [(TYPE[u.type] ?? '').toLowerCase(), year(u.date)].filter(Boolean).join(' ');
  return [nee(p) || years(p), kind, unionStatus(fam, self, { short: true })].filter(Boolean).join(' · ');
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
