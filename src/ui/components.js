// Briques d'affichage : cartes, avatars, arbres horizontaux (flexbox + crochets en dégradés).
import { html } from './html.js';
import { cardSub, fullName, initials, sexWord, unionLines } from './format.js';

const sx = (p) => (p.sexe === 'F' ? 'f' : p.sexe === 'M' ? 'm' : 'x');

/** Carte de l'arbre : nom + une seule ligne secondaire. La carte sélectionnée n'est pas un lien. */
export function card(p, { sel = false, sub = cardSub(p), extra = '', cls = '' } = {}) {
  const inner = html`<span class="n">${fullName(p)}</span>${sub && html`<span class="s">${sub}</span>`}${extra}<span class="sr">, ${sexWord(p)}</span>`;
  return sel
    ? html`<div class="c ${sx(p)} sel ${cls}" aria-current="true">${inner}</div>`
    : html`<a class="c ${sx(p)} ${cls}" href="#/p/${p.id}">${inner}</a>`;
}

/** Ligne de liste (téléphone, liste alphabétique) : carte de 60 px avec chevron. */
export function rowCard(p, sub = cardSub(p)) {
  return html`<a class="mc ${sx(p)}" href="#/p/${p.id}"><span class="mb"><span class="mn">${fullName(p)}</span>${sub && html`<span class="ms">${sub}</span>`}<span class="sr">, ${sexWord(p)}</span></span><span class="go" aria-hidden="true">›</span></a>`;
}

export function avatar(p, base) {
  if (p.photo) return html`<img class="avatar" src="${base}${p.photo}" alt="Photo de ${fullName(p)}" width="84" height="84">`;
  return html`<div class="avatar" aria-hidden="true">${initials(p)}</div>`;
}

/** Classe du crochet de liaison selon la position de la ligne dans sa colonne. */
const bk = (i, n) => (n === 1 ? 'bs' : i === 0 ? 'bt' : i === n - 1 ? 'bb' : 'bm');

/** Colonne de nœuds reliés par des crochets. `nodes` : HTML déjà construit. */
const column = (nodes) => html`<div class="pc">${nodes.map((n, i) => html`<div class="pr"><div class="${bk(i, nodes.length)}"></div>${n}</div>`)}</div>`;

/** Arbre des ascendants : la personne à gauche, ses parents à droite, etc. */
export function ascendantTree(t, isRoot = true) {
  const c = card(t.person, { sel: isRoot });
  const ps = [t.pere, t.mere].filter(Boolean);
  if (!ps.length) return isRoot ? c : html`<div class="l">${c}</div>`;
  return html`<div class="nd">${c}<div class="lk"></div>${column(ps.map((x) => ascendantTree(x, false)))}</div>`;
}

const unionMention = (f, self) => {
  const [l1, l2] = unionLines(f, self);
  return html`<div class="um">${l1}${l2 && html`<br>${l2}`}</div>`;
};

/* ---------- Arbre familial de la fiche : descendants ← personne et fratrie → ascendants ---------- */

/**
 * Segment du trait qui relie des frères et sœurs à leurs parents (à droite de chaque carte) :
 * `st` petit trait horizontal vers la carte, `up` / `dn` moitié haute / basse du trait vertical.
 */
const seg = (st, up, dn) => html`<div class="sp${st ? ' st' : ''}${up ? ' up' : ''}${dn ? ' dn' : ''}"></div>`;

/**
 * Bloc d'une personne et de son ou ses partenaires, empilés (la personne en haut).
 * Le trait venant des parents n'atteint que la personne : les partenaires sont seulement
 * longés par le trait vertical quand il continue vers les frères et sœurs suivants.
 * `pos` : place dans la fratrie ({ first, last }), ou null s'il n'y a pas de parents à relier.
 * `joinLeft` : crochet à gauche reliant le couple, d'où partent ses enfants.
 * `equal` : lignes de même hauteur, pour que le milieu du bloc tombe pile entre les cartes.
 */
function unitColumn(rows, { pos, joinLeft = false, equal = true }) {
  const k = rows.length;
  const only = pos && pos.first && pos.last;
  const mid = (k - 1) / 2;
  const piece = (i) => {
    if (!pos) return '';
    if (only) {
      // Enfant unique : le trait descend de la personne jusqu'au milieu du bloc, d'où part le lien vers les parents.
      if (i === 0) return seg(true, false, k > 1);
      if (i < mid) return seg(false, true, true);
      return seg(false, i === mid, false);
    }
    if (i === 0) return seg(true, !pos.first, !pos.last);
    return seg(false, !pos.last, !pos.last); // segment vide si besoin : garde les cartes alignées
  };
  const through = pos && !only;
  return html`<div class="cpc">
    <div class="fill">${through && !pos.first && seg(false, true, true)}</div>
    <div class="${equal ? 'cpg' : 'cpf'}">${rows.map((r, i) => html`<div class="pr">${joinLeft && html`<div class="${bk(i, k)}"></div>`}${r}${piece(i)}</div>`)}</div>
    <div class="fill">${through && !pos.last && seg(false, true, true)}</div>
  </div>`;
}

/** Colonne de frères et sœurs (chacun avec sa famille), reliés à droite vers leurs parents. */
const siblingColumn = (units) => html`<div class="pc pc-r">${units}</div>`;
const place = (i, n) => ({ first: i === 0, last: i === n - 1 });

/** Pointillés réservés aux couples séparés (divorce, séparation), pas au veuvage. */
const separated = (f) => ['divorce', 'séparation'].includes(f.union?.statut);
const partnerCard = (f) => card(f.partner, { cls: separated(f) ? 'partner dashed' : 'partner' });

/**
 * Une personne et sa famille, à gauche de l'arbre : elle et son ou ses partenaires empilés,
 * leurs enfants plus à gauche. Les enfants d'un descendant sont dépliés automatiquement tant que
 * `level` < ctx.autoDepth (même nombre de générations à l'écran) ; le badge inverse ce choix.
 */
function familyUnit(p, ctx, level, path, { sel = false, pos = null } = {}) {
  const fams = path.has(p.id) ? [] : ctx.fam.families(p.id);
  const nbKids = ctx.fam.children(p.id).length;
  const open = sel || (nbKids > 0 && !path.has(p.id) && (level < ctx.autoDepth) !== ctx.toggled.has(p.id));
  const btn = !sel && nbKids > 0
    ? html`<button class="exp" type="button" data-toggle="${p.id}" aria-expanded="${String(open)}" aria-label="${open ? 'Masquer' : 'Afficher'} les descendants de ${fullName(p)}">${open ? '−' : `+${nbKids}`}</button>`
    : '';
  const head = html`<div class="cw">${card(p, { sel })}${btn}</div>`;
  const next = new Set(path).add(p.id);
  const kidsOf = (f) => (open && f.children.length
    ? siblingColumn(f.children.map((c, i, all) => familyUnit(c, ctx, level + 1, next, { pos: place(i, all.length) })))
    : null);
  const leaf = (x) => html`<div class="l">${x}</div>`;

  // Cas courant : au plus une union. Les enfants partent du milieu du couple.
  if (fams.length <= 1) {
    const f = fams[0];
    const rows = f?.partner ? [leaf(head), leaf(partnerCard(f))] : [leaf(head)];
    const kids = f && kidsOf(f);
    const col = unitColumn(rows, { pos, joinLeft: !!kids });
    return kids ? html`<div class="nd">${kids}<div class="lk"></div>${col}</div>` : col;
  }

  // Plusieurs unions : chaque partenaire sur sa ligne, avec les enfants de cette union à sa gauche ;
  // les enfants dont l'autre parent est inconnu sont rattachés à la personne elle-même.
  const withKids = (cardHtml, f) => {
    const kids = f && kidsOf(f);
    return kids ? html`<div class="nd">${kids}<div class="lk"></div>${cardHtml}</div>` : leaf(cardHtml);
  };
  const unknown = fams.find((f) => !f.partner);
  const rows = [withKids(head, unknown), ...fams.filter((f) => f.partner).map((f) => withKids(partnerCard(f), f))];
  return unitColumn(rows, { pos, equal: false });
}

/**
 * Arbre centré sur la personne : son couple et ses descendants à gauche, la personne
 * parmi ses frères et sœurs (du plus âgé au plus jeune) au centre, ses ascendants à droite.
 * Les descendants sont dépliés pour que l'arbre montre toujours `generations` générations
 * (par défaut, toutes celles de la famille), où que l'on soit.
 */
export function familyTree(p, fam, toggled, generations = fam.generations()) {
  const ctx = { fam, toggled, autoDepth: generations - fam.ancestorDepth(p.id) };
  const t = fam.ancestorTree(p.id);
  const ps = [t.pere, t.mere].filter(Boolean);
  if (!ps.length) return familyUnit(p, ctx, 0, new Set(), { sel: true });

  const half = (s) => s.half && html`<span class="s tag">${s.person.sexe === 'F' ? 'demi-sœur' : 'demi-frère'} (même ${s.half})</span>`;
  const all = [...fam.siblings(p.id), { person: p, self: true }]
    .sort((a, b) => (a.person.ordre ?? Infinity) - (b.person.ordre ?? Infinity));
  const units = all.map((s, i) => (s.self
    ? familyUnit(p, ctx, 0, new Set(), { sel: true, pos: place(i, all.length) })
    : unitColumn([html`<div class="l">${card(s.person, { extra: half(s) })}</div>`], { pos: place(i, all.length) })));
  return html`<div class="nd">${siblingColumn(units)}<div class="lk"></div>${column(ps.map((x) => ascendantTree(x, false)))}</div>`;
}

/** Arbre descendant complet à partir d'une personne (onglet « Arbre complet »). */
export function descendantTree(p, fam, seen = new Set()) {
  if (seen.has(p.id)) return html`<div class="l">${card(p)}</div>`;
  seen.add(p.id);
  const fams = fam.families(p.id);
  const kids = (f) => column(f.children.map((c) => descendantTree(c, fam, seen)));

  if (fams.length <= 1) {
    const f = fams[0];
    const [a, b] = f?.partner && f.partner.sexe === 'M' && p.sexe !== 'M' ? [f.partner, p] : [p, f?.partner];
    const box = f?.partner
      ? html`<div class="cpl${separated(f) ? ' ended' : ''}">${card(a)}${unionMention(f, p)}${card(b, { cls: 'partner' })}</div>`
      : card(p);
    if (!f || !f.children.length) return html`<div class="l">${box}</div>`;
    return html`<div class="nd">${box}<div class="lk"></div>${kids(f)}</div>`;
  }

  const rows = fams.map((f) => {
    const box = html`<div class="cpl${separated(f) ? ' ended' : ''}">${unionMention(f, p)}${f.partner && card(f.partner, { cls: 'partner' })}</div>`;
    if (!f.children.length) return html`<div class="l">${box}</div>`;
    return html`<div class="nd">${box}<div class="lk"></div>${kids(f)}</div>`;
  });
  return html`<div class="nd">${card(p)}<div class="lk"></div>${column(rows)}</div>`;
}
