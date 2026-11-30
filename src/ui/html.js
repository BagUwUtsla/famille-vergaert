// Gabarits HTML sûrs : toute valeur interpolée est échappée, sauf si elle vient de html``.

class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

const str = (v) => {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(str).join('');
  if (v === null || v === undefined || v === false) return '';
  return esc(v);
};

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += str(values[i]) + strings[i + 1];
  return new Raw(out);
}

export const raw = (s) => new Raw(s);
