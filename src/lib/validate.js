import { parseDate, dateKey, dateKeyMax } from './dates.js';

const TYPES = ['', 'mariage', 'pacs', 'union libre'];
const STATUTS = ['', 'en cours', 'divorce', 'séparation', 'veuvage'];
const ENDED = ['divorce', 'séparation', 'veuvage'];

/** « Gérard Vergaert (P007, 1928) » : toujours l'id, pour lever les homonymies. */
export function label(p) {
  if (!p) return '?';
  const d = parseDate(p.date_naissance);
  const y = d && d.valid ? `, ${d.approx ? '~' : ''}${d.year}` : '';
  return `${p.prenom} ${p.nom} (${p.id}${y})`.trim();
}

/** Détecte les boucles dans le graphe enfant → parents. Renvoie la liste des cycles (ids). */
export function findCycles(byId) {
  const state = new Map(); // 1 = en cours, 2 = terminé
  const cycles = [];
  const stack = [];
  const visit = (id) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) {
      cycles.push(stack.slice(stack.indexOf(id)).concat(id));
      return;
    }
    state.set(id, 1);
    stack.push(id);
    const p = byId.get(id);
    for (const pid of [p?.pere_id, p?.mere_id]) if (pid && byId.has(pid)) visit(pid);
    stack.pop();
    state.set(id, 2);
  };
  for (const id of byId.keys()) visit(id);
  return cycles;
}

/**
 * Valide les données brutes issues des CSV.
 * @param {object[]} persons lignes de personnes.csv
 * @param {object[]} unions  lignes de unions.csv
 * @param {{currentYear?:number, photoExists?:(name:string)=>boolean}} opts
 */
export function validate(persons, unions, opts = {}) {
  const currentYear = opts.currentYear ?? new Date().getFullYear();
  const errors = [];
  const warnings = [];
  const infos = [];
  const E = (msg) => errors.push(msg);
  const W = (msg) => warnings.push(msg);

  // --- Identifiants
  const byId = new Map();
  const seen = new Map();
  for (const p of persons) {
    if (!p.id) { E(`personnes.csv ligne ${p._line} : id manquant (${p.prenom} ${p.nom}).`); continue; }
    if (seen.has(p.id)) E(`Id en double : ${p.id} (lignes ${seen.get(p.id)} et ${p._line} de personnes.csv).`);
    else { seen.set(p.id, p._line); byId.set(p.id, p); }
  }
  const uSeen = new Map();
  for (const u of unions) {
    if (!u.id) E(`unions.csv ligne ${u._line} : id manquant.`);
    else if (uSeen.has(u.id)) E(`Id d'union en double : ${u.id} (lignes ${uSeen.get(u.id)} et ${u._line} de unions.csv).`);
    else uSeen.set(u.id, u._line);
  }

  // --- Champs de chaque personne
  const birth = new Map();
  const death = new Map();
  for (const p of byId.values()) {
    if (!p.prenom && !p.nom) E(`${p.id} : ni prénom ni nom.`);
    if (!['M', 'F'].includes(p.sexe)) E(`${label(p)} : sexe « ${p.sexe} » invalide (attendu M ou F).`);
    for (const [field, map] of [['date_naissance', birth], ['date_deces', death]]) {
      const d = parseDate(p[field]);
      if (d && !d.valid) E(`${label(p)} : ${field} mal formée « ${d.raw} » (attendu AAAA-MM-JJ, AAAA-MM, AAAA ou ~AAAA).`);
      else if (d) map.set(p.id, d);
    }
    const b = birth.get(p.id);
    const dd = death.get(p.id);
    if (b && dd && dateKeyMax(dd) < dateKey(b)) E(`${label(p)} : décès (${dd.raw}) avant la naissance (${b.raw}).`);
    if (b && b.year > currentYear) E(`${label(p)} : naissance dans le futur (${b.raw}).`);
    if (dd && dd.year > currentYear) E(`${label(p)} : décès dans le futur (${dd.raw}).`);
    if (!dd && p.lieu_deces) W(`${label(p)} : lieu de décès renseigné sans date de décès.`);
    if (p.nom_naissance && p.nom_naissance === p.nom) W(`${label(p)} : nom_naissance identique au nom (à laisser vide dans ce cas).`);
    if (p.photo && opts.photoExists && !opts.photoExists(p.photo)) W(`${label(p)} : photo « ${p.photo} » introuvable dans photos/.`);
    if (!b) W(`${label(p)} : date de naissance inconnue → considéré(e) comme vivant(e) par prudence.`);
  }

  // --- Parents
  const children = new Map();
  for (const p of byId.values()) {
    for (const [field, role, sexe] of [['pere_id', 'père', 'M'], ['mere_id', 'mère', 'F']]) {
      const pid = p[field];
      if (!pid) continue;
      if (pid === p.id) { E(`${label(p)} : est son propre ${role}.`); continue; }
      const parent = byId.get(pid);
      if (!parent) { E(`${label(p)} : ${role} ${pid} inexistant.`); continue; }
      if (!children.has(pid)) children.set(pid, []);
      children.get(pid).push(p.id);
      if (parent.sexe && parent.sexe !== sexe) E(`${label(p)} : ${role} ${label(parent)} est de sexe ${parent.sexe}.`);
      const bc = birth.get(p.id);
      const bp = birth.get(pid);
      if (bc && bp) {
        if (dateKey(bp) >= dateKeyMax(bc)) E(`${label(p)} : né(e) avant ou en même temps que son ${role} ${label(parent)}.`);
        else {
          const age = bc.year - bp.year;
          if (age < 14) W(`${label(p)} : ${role} ${label(parent)} n'avait que ${age} ans environ.`);
          if (age > (sexe === 'F' ? 50 : 70)) W(`${label(p)} : ${role} ${label(parent)} avait ${age} ans environ.`);
        }
      }
      const dp = death.get(pid);
      if (bc && dp) {
        // Un père peut mourir avant la naissance (jusqu'à ~1 an) ; une mère non.
        const tolerance = sexe === 'M' ? 10000 : 0;
        if (dateKey(bc) > dateKeyMax(dp) + tolerance) E(`${label(p)} : né(e) après le décès de son ${role} ${label(parent)} (${dp.raw}).`);
      }
    }
  }

  // --- Boucles
  for (const c of findCycles(byId)) E(`Boucle généalogique : ${c.map((id) => label(byId.get(id))).join(' → ')}.`);

  // --- Unions
  const partners = new Map();
  const pairKey = (a, b) => [a, b].sort().join('+');
  const unionPairs = new Map();
  for (const u of unions) {
    const where = `Union ${u.id || `ligne ${u._line}`}`;
    const a = byId.get(u.conjoint1_id);
    const b = byId.get(u.conjoint2_id);
    for (const [f, v] of [['conjoint1_id', u.conjoint1_id], ['conjoint2_id', u.conjoint2_id]]) {
      if (!v) E(`${where} : ${f} vide.`);
      else if (!byId.has(v)) E(`${where} : ${f} ${v} inexistant.`);
    }
    if (u.conjoint1_id && u.conjoint1_id === u.conjoint2_id) E(`${where} : une personne unie à elle-même (${u.conjoint1_id}).`);
    if (!TYPES.includes(u.type)) W(`${where} : type « ${u.type} » inconnu (attendu : mariage, pacs, union libre ou vide).`);
    if (!STATUTS.includes(u.statut)) W(`${where} : statut « ${u.statut} » inconnu (attendu : en cours, divorce, séparation, veuvage ou vide).`);
    const du = parseDate(u.date_union);
    const df = parseDate(u.date_fin);
    if (du && !du.valid) E(`${where} : date_union mal formée « ${du.raw} ».`);
    if (df && !df.valid) E(`${where} : date_fin mal formée « ${df.raw} ».`);
    if (du?.valid && df?.valid && dateKeyMax(df) < dateKey(du)) E(`${where} : date de fin (${df.raw}) avant la date d'union (${du.raw}).`);
    if (df?.valid && !ENDED.includes(u.statut)) W(`${where} : date_fin renseignée mais statut « ${u.statut || 'vide'} » (attendu : divorce, séparation ou veuvage).`);
    if (ENDED.includes(u.statut) && !u.date_fin) infos.push(`${where} (${label(a)} et ${label(b)}) : statut « ${u.statut} » sans date de fin.`);
    if (a && b) {
      const key = pairKey(a.id, b.id);
      if (unionPairs.has(key)) W(`${where} : même couple que l'union ${unionPairs.get(key)} (doublon ?).`);
      else unionPairs.set(key, u.id);
      for (const [x, y] of [[a, b], [b, a]]) {
        if (!partners.has(x.id)) partners.set(x.id, new Set());
        partners.get(x.id).add(y.id);
      }
      const dead = [a, b].filter((p) => death.has(p.id));
      if (dead.length && !u.statut || dead.length && u.statut === 'en cours') {
        W(`${where} (${label(a)} et ${label(b)}) : ${dead.map(label).join(' et ')} décédé(e) mais l'union est « ${u.statut || 'vide'} » → « veuvage » ?`);
      }
      if (u.statut === 'veuvage' && !dead.length) W(`${where} (${label(a)} et ${label(b)}) : « veuvage » mais aucun des deux n'a de date de décès.`);
      for (const p of [a, b]) {
        const bp = birth.get(p.id);
        const dp = death.get(p.id);
        if (du?.valid && bp && du.year - bp.year < 15) W(`${where} : ${label(p)} avait moins de 15 ans à l'union.`);
        if (du?.valid && dp && dateKey(du) > dateKeyMax(dp)) E(`${where} : union (${du.raw}) après le décès de ${label(p)} (${dp.raw}).`);
      }
    }
  }

  // --- Parents d'enfants communs sans union renseignée
  const coupleKids = new Map();
  for (const p of byId.values()) {
    if (p.pere_id && p.mere_id && byId.has(p.pere_id) && byId.has(p.mere_id)) {
      const key = pairKey(p.pere_id, p.mere_id);
      if (!coupleKids.has(key)) coupleKids.set(key, { a: p.pere_id, b: p.mere_id, kids: [] });
      coupleKids.get(key).kids.push(p.id);
    }
  }
  for (const [key, { a, b, kids }] of coupleKids) {
    if (!unionPairs.has(key)) infos.push(`${label(byId.get(a))} et ${label(byId.get(b))} ont ${kids.length} enfant(s) mais aucune ligne dans unions.csv → affiché « union non renseignée ».`);
  }

  // --- Personnes isolées
  for (const p of byId.values()) {
    const hasParent = (p.pere_id && byId.has(p.pere_id)) || (p.mere_id && byId.has(p.mere_id));
    if (!hasParent && !children.has(p.id) && !partners.has(p.id)) W(`${label(p)} : personne isolée (ni parent, ni enfant, ni conjoint).`);
  }

  // --- Homonymes (information)
  const byName = new Map();
  for (const p of byId.values()) {
    const k = `${p.prenom} ${p.nom}`.toLowerCase();
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(p);
  }
  for (const list of byName.values()) {
    if (list.length > 1) infos.push(`Homonymes : ${list.map(label).join(' et ')} (distingués par l'id et l'année).`);
  }

  // --- Statistiques
  const depth = new Map();
  const hasCycle = errors.some((e) => e.startsWith('Boucle'));
  const gen = (id) => {
    if (depth.has(id)) return depth.get(id);
    const p = byId.get(id);
    const ps = [p.pere_id, p.mere_id].filter((x) => x && byId.has(x));
    const d = 1 + (ps.length ? Math.max(...ps.map(gen)) : 0);
    depth.set(id, d);
    return d;
  };
  const generations = hasCycle ? null : Math.max(0, ...[...byId.keys()].map(gen));

  return {
    errors, warnings, infos,
    stats: { persons: byId.size, unions: unions.length, generations },
  };
}
