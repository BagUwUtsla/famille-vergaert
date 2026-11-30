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

/** Crochet miroir (trait vertical à droite) pour les colonnes qui se rejoignent vers la droite. */
const bkR = (i, n) => (n === 1 ? 'rs' : i === 0 ? 'rt' : i === n - 1 ? 'rb' : 'rm');
const columnLeft = (nodes) => html`<div class="pc pc-r">${nodes.map((n, i) => html`<div class="pr">${n}<div class="${bkR(i, nodes.length)}"></div></div>`)}</div>`;

/**
 * Colonne d'un couple : la personne en haut, son ou ses partenaires dessous, joints à droite par
 * un crochet (comme les parents dans l'arbre des ascendants). `joinLeft` : crochet aussi à gauche,
 * d'où partent les enfants du couple. `rows` : HTML de chaque ligne (carte, ou nœud avec enfants).
 */
function coupleColumn(rows, joinLeft, joinRight = true) {
  const n = rows.length;
  return html`<div class="pc pc-r cpc">${rows.map((r, i) => html`<div class="pr">${joinLeft && html`<div class="${bk(i, n)}"></div>`}${r}${joinRight && html`<div class="${bkR(i, n)}"></div>`}</div>`)}</div>`;
}

const partnerCard = (f) => card(f.partner, { cls: f.ended ? 'partner dashed' : 'partner' });

/**
 * Une personne et sa famille, à gauche de l'arbre : elle et son ou ses partenaires empilés,
 * leurs enfants plus à gauche. Les enfants d'un descendant sont dépliés automatiquement tant que
 * `level` < ctx.autoDepth (même nombre de générations à l'écran) ; le badge inverse ce choix.
 */
function familyUnit(p, ctx, level, path, sel = false, joinRight = true) {
  const fams = path.has(p.id) ? [] : ctx.fam.families(p.id);
  const nbKids = ctx.fam.children(p.id).length;
  const open = sel || (nbKids > 0 && !path.has(p.id) && (level < ctx.autoDepth) !== ctx.toggled.has(p.id));
  const btn = !sel && nbKids > 0
    ? html`<button class="exp" type="button" data-toggle="${p.id}" aria-expanded="${String(open)}" aria-label="${open ? 'Masquer' : 'Afficher'} les descendants de ${fullName(p)}">${open ? '−' : `+${nbKids}`}</button>`
    : '';
  const head = html`<div class="cw">${card(p, { sel })}${btn}</div>`;
  const next = new Set(path).add(p.id);
  const kidsOf = (f) => (open && f.children.length
    ? columnLeft(f.children.map((c) => familyUnit(c, ctx, level + 1, next)))
    : null);
  const leaf = (x) => html`<div class="l">${x}</div>`;

  // Cas courant : au plus une union. Les enfants partent du milieu du couple.
  if (fams.length <= 1) {
    const f = fams[0];
    const rows = f?.partner ? [leaf(head), leaf(partnerCard(f))] : [leaf(head)];
    const kids = f && kidsOf(f);
    const col = coupleColumn(rows, !!kids, joinRight);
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
  return coupleColumn(rows, false, joinRight);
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
  const self = familyUnit(p, ctx, 0, new Set(), true, ps.length > 0);
  if (!ps.length) return self;

  const half = (s) => s.half && html`<span class="s tag">${s.person.sexe === 'F' ? 'demi-sœur' : 'demi-frère'} (même ${s.half})</span>`;
  const rows = [...fam.siblings(p.id), { person: p, self: true }]
    .sort((a, b) => (a.person.ordre ?? Infinity) - (b.person.ordre ?? Infinity))
    .map((s) => (s.self ? self : html`<div class="l">${card(s.person, { extra: half(s) })}</div>`));
  return html`<div class="nd">${columnLeft(rows)}<div class="lk"></div>${column(ps.map((x) => ascendantTree(x, false)))}</div>`;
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
      ? html`<div class="cpl${f.ended ? ' ended' : ''}">${card(a)}${unionMention(f, p)}${card(b, { cls: 'partner' })}</div>`
      : card(p);
    if (!f || !f.children.length) return html`<div class="l">${box}</div>`;
    return html`<div class="nd">${box}<div class="lk"></div>${kids(f)}</div>`;
  }

  const rows = fams.map((f) => {
    const box = html`<div class="cpl${f.ended ? ' ended' : ''}">${unionMention(f, p)}${f.partner && card(f.partner, { cls: 'partner' })}</div>`;
    if (!f.children.length) return html`<div class="l">${box}</div>`;
    return html`<div class="nd">${box}<div class="lk"></div>${kids(f)}</div>`;
  });
  return html`<div class="nd">${card(p)}<div class="lk"></div>${column(rows)}</div>`;
}
