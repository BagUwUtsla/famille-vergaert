/**
 * Lecteur CSV minimal (RFC 4180) : guillemets doubles, retours à la ligne dans
 * les champs entre guillemets, BOM UTF-8 ignoré. Séparateur virgule, ou
 * point-virgule (Excel en français) détecté sur la ligne d'en-têtes.
 * Renvoie un tableau d'objets indexés par les en-têtes de la première ligne.
 */
export function parseCsv(text) {
  const src = text.replace(/^﻿/, '');
  const header = src.split(/\r?\n/, 1)[0];
  const sep = (header.match(/;/g) ?? []).length > (header.match(/,/g) ?? []).length ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === sep) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }

  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (!nonEmpty.length) return [];
  const headers = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((r, idx) => {
    const obj = { _line: idx + 2 };
    headers.forEach((h, j) => { obj[h] = (r[j] ?? '').trim(); });
    return obj;
  });
}
