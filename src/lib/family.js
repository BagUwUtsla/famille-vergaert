/**
 * Logique de parenté, pure (aucun accès au DOM) et testée.
 * Tout repose sur les ids, jamais sur les noms (homonymes).
 */

export const ENDED = ['divorce', 'séparation', 'veuvage'];

const byOrdre = (a, b) => (a.ordre ?? Infinity) - (b.ordre ?? Infinity) || a.id.localeCompare(b.id);

export function createFamily({ persons, unions }) {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const get = (id) => (id ? byId.get(id) ?? null : null);

  const kids = new Map();
  for (const p of persons) {
    for (const pid of [p.pere, p.mere]) {
      if (!pid || !byId.has(pid)) continue;
      if (!kids.has(pid)) kids.set(pid, []);
      kids.get(pid).push(p);
    }
  }
  for (const list of kids.values()) list.sort(byOrdre);

  const unionsOf = new Map();
  for (const u of unions) {
    for (const id of [u.a, u.b]) {
      if (!unionsOf.has(id)) unionsOf.set(id, []);
      unionsOf.get(id).push(u);
    }
  }

  const parents = (id) => {
    const p = get(id);
    return { pere: get(p?.pere), mere: get(p?.mere) };
  };

  const children = (id) => kids.get(id) ?? [];

  const otherParent = (child, id) => (child.pere === id ? child.mere : child.pere) || null;

  /**
   * Frères et sœurs, du plus âgé au plus jeune. `half` vaut false, 'pere' ou 'mere'
   * (côté commun). Demi = un seul parent commun alors que l'autre est connu des deux côtés et différent.
   */
  const siblings = (id) => {
    const p = get(id);
    if (!p) return [];
    const ids = new Set([...children(p.pere), ...children(p.mere)].map((s) => s.id));
    ids.delete(id);
    return [...ids].map(get).sort(byOrdre).map((s) => {
      const samePere = !!p.pere && s.pere === p.pere;
      const sameMere = !!p.mere && s.mere === p.mere;
      const diffPere = p.pere && s.pere && p.pere !== s.pere;
      const diffMere = p.mere && s.mere && p.mere !== s.mere;
      let half = false;
      if (samePere && diffMere) half = 'pere';
      else if (sameMere && diffPere) half = 'mere';
      return { person: s, half };
    });
  };

  /**
   * Familles d'une personne : une entrée par partenaire.
   * { union, partner, deduced, ended, children }
   *  - union présente dans unions.csv ;
   *  - deduced : second parent d'enfants communs sans ligne d'union (« union non renseignée ») ;
   *  - partner null : enfants dont l'autre parent est inconnu.
   * Ordre : unions en cours, puis terminées, les plus récentes d'abord ; puis déduites ; puis parent inconnu.
   */
  const families = (id) => {
    const out = [];
    const covered = new Set();
    const own = (unionsOf.get(id) ?? []).slice().sort((x, y) => {
      const ex = ENDED.includes(x.statut), ey = ENDED.includes(y.statut);
      if (ex !== ey) return ex ? 1 : -1;
      return (y.ordre ?? -1) - (x.ordre ?? -1);
    });
    for (const u of own) {
      const partnerId = u.a === id ? u.b : u.a;
      covered.add(partnerId);
      out.push({
        union: u,
        partner: get(partnerId),
        deduced: false,
        ended: ENDED.includes(u.statut),
        children: children(id).filter((c) => otherParent(c, id) === partnerId),
      });
    }
    const rest = new Map();
    for (const c of children(id)) {
      const op = otherParent(c, id);
      const key = op && byId.has(op) ? op : '';
      if (key && covered.has(key)) continue;
      if (!rest.has(key)) rest.set(key, []);
      rest.get(key).push(c);
    }
    const deduced = [...rest.entries()].filter(([k]) => k).map(([k, list]) => ({
      union: null, partner: get(k), deduced: true, ended: false, children: list,
    }));
    deduced.sort((x, y) => byOrdre(x.children[0], y.children[0]) * -1);
    out.push(...deduced);
    if (rest.has('')) out.push({ union: null, partner: null, deduced: false, ended: false, children: rest.get('') });
    return out;
  };

  /** Arbre des ascendants : { person, pere, mere } récursif, protégé contre les boucles. */
  const ancestorTree = (id, path = new Set()) => {
    const p = get(id);
    if (!p || path.has(id)) return null;
    const next = new Set(path).add(id);
    return { person: p, pere: ancestorTree(p.pere, next), mere: ancestorTree(p.mere, next) };
  };

  /** Nombre de générations de l'arbre des ascendants, la personne comprise. */
  const ancestorDepth = (id) => {
    const depth = (t) => (t ? 1 + Math.max(depth(t.pere), depth(t.mere)) : 0);
    return depth(ancestorTree(id));
  };

  const ancestors = (id) => {
    const out = new Set();
    const walk = (x) => {
      const p = get(x);
      for (const pid of [p?.pere, p?.mere]) {
        if (pid && byId.has(pid) && !out.has(pid)) { out.add(pid); walk(pid); }
      }
    };
    walk(id);
    return out;
  };

  const descendants = (id) => {
    const out = new Set();
    const walk = (x) => {
      for (const c of children(x)) if (!out.has(c.id)) { out.add(c.id); walk(c.id); }
    };
    walk(id);
    return out;
  };

  /** Nombre maximal de générations dans toute la base. */
  const generations = () => {
    const memo = new Map();
    const depth = (id, path = new Set()) => {
      if (memo.has(id)) return memo.get(id);
      if (path.has(id)) return 0;
      const p = get(id);
      const next = new Set(path).add(id);
      const d = 1 + Math.max(0, ...[p.pere, p.mere].filter((x) => x && byId.has(x)).map((x) => depth(x, next)));
      memo.set(id, d);
      return d;
    };
    return persons.length ? Math.max(...persons.map((p) => depth(p.id))) : 0;
  };

  /**
   * Couples souches : personnes sans parent connu qui ont des enfants, regroupées par couple
   * et triées par nombre de descendants (le plus grand arbre d'abord), puis par ancienneté.
   */
  const rootCouples = () => {
    const isRoot = (p) => !get(p.pere) && !get(p.mere);
    const seen = new Set();
    const out = [];
    for (const p of [...persons].sort(byOrdre)) {
      if (seen.has(p.id) || !isRoot(p) || !children(p.id).length) continue;
      seen.add(p.id);
      const partners = families(p.id).map((f) => f.partner).filter((x) => x && isRoot(x) && !seen.has(x.id));
      partners.forEach((x) => seen.add(x.id));
      out.push({ person: p, partners, size: descendants(p.id).size });
    }
    return out.sort((x, y) => y.size - x.size || byOrdre(x.person, y.person));
  };

  /** Personne la plus ancienne (naissance la plus précoce connue). */
  const oldest = () => [...persons].filter((p) => p.naissance).sort(byOrdre)[0] ?? null;

  return {
    persons, unions, byId, get, parents, children, siblings, families,
    ancestorTree, ancestorDepth, ancestors, descendants, generations, rootCouples, oldest,
  };
}
