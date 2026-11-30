/**
 * Dates généalogiques : AAAA-MM-JJ, AAAA-MM, AAAA, éventuellement préfixées
 * de « ~ » (approximative). Chaîne vide = inconnue.
 */

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
  'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.',
  'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/**
 * @returns {null | {raw:string, year:number, month:number|null, day:number|null, approx:boolean, valid:true}
 *          | {raw:string, valid:false}}
 */
export function parseDate(raw) {
  const s = (raw ?? '').trim();
  if (!s) return null;
  const m = /^(~)?\s*(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s);
  if (!m) return { raw: s, valid: false };
  const year = +m[2];
  const month = m[3] ? +m[3] : null;
  const day = m[4] ? +m[4] : null;
  if (month !== null && (month < 1 || month > 12)) return { raw: s, valid: false };
  if (day !== null) {
    const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day < 1 || day > dim) return { raw: s, valid: false };
  }
  return { raw: s, year, month, day, approx: !!m[1], valid: true };
}

/** Clé de tri : borne basse de la période désignée (ex. 1963 → 1963-01-01). */
export function dateKey(d) {
  if (!d || !d.valid) return null;
  return d.year * 10000 + (d.month ?? 1) * 100 + (d.day ?? 1);
}

/** Borne haute (ex. 1963 → 1963-12-31), pour les comparaisons prudentes. */
export function dateKeyMax(d) {
  if (!d || !d.valid) return null;
  return d.year * 10000 + (d.month ?? 12) * 100 + (d.day ?? 31);
}

/** « 26 janvier 1963 », « janvier 1963 », « 1963 », « vers 1890 ». */
export function formatDate(d, { short = false } = {}) {
  if (!d || !d.valid) return '';
  const mois = short ? MOIS_COURT : MOIS;
  let out;
  if (d.day) out = `${d.day === 1 ? '1er' : d.day} ${mois[d.month - 1]} ${d.year}`;
  else if (d.month) out = `${mois[d.month - 1]} ${d.year}`;
  else out = `${d.year}`;
  return d.approx ? `vers ${out}` : out;
}

/** Préposition adaptée : « le 26 janvier 1963 », « en janvier 1963 », « en 1963 », « vers 1890 ». */
export function formatDateWithPrep(d) {
  if (!d || !d.valid) return '';
  if (d.approx) return formatDate(d);
  return (d.day ? 'le ' : 'en ') + formatDate(d);
}
