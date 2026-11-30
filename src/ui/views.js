// Les écrans du site. Chaque fonction renvoie du HTML ; les événements sont délégués dans main.js.
import { html } from './html.js';
import { ascendantTree, avatar, card, descendantTree, familyBlocks, rowCard } from './components.js';
import {
  accord, birthLine, cardSub, deathLine, fullName, nee, partnerSub, plural, sexWord, unionSentence, year,
} from './format.js';

const siblingLabel = (s) => (s.half ? `${accord(s.person, 'demi-frère', 'demi-sœur')} (même ${s.half})` : '');

const zoomControls = (key, z) => html`
  <div class="zoom" role="group" aria-label="Zoom">
    <button class="zb" type="button" data-zoom="-" data-key="${key}" aria-label="Dézoomer">−</button>
    <span class="zv" aria-live="polite">${Math.round(z * 100)} %</span>
    <button class="zb" type="button" data-zoom="+" data-key="${key}" aria-label="Zoomer">+</button>
  </div>`;

/* ---------- Fiche et famille : ordinateur et tablette ---------- */

export function ficheDesktop(p, ctx) {
  const { fam, base, expanded } = ctx;
  const { pere, mere } = fam.parents(p.id);
  const fams = fam.families(p.id);
  const partners = fams.filter((f) => f.partner);
  const sibs = fam.siblings(p.id);
  const depth = fam.ancestorDepth(p.id);
  const nbKids = fam.children(p.id).length;
  const death = deathLine(p);

  const parentLink = (x, role) => (x
    ? html`<a href="#/p/${x.id}">${fullName(x)}</a>`
    : html`<span class="muted">${role} non ${role === 'Père' ? 'renseigné' : 'renseignée'}</span>`);

  return html`
  <section class="pan hero" aria-labelledby="view-title">
    ${avatar(p, base)}
    <div class="hero-id">
      <p class="lbl">Personne sélectionnée · ${sexWord(p)}</p>
      <h1 id="view-title" tabindex="-1">${fullName(p)}</h1>
      ${p.nomNaissance && html`<p class="nee">${nee(p)}</p>`}
      <p class="facts">${birthLine(p)}${death && html`<br>${death}`}${!p.masque && html`<br>Profession : ${p.profession || html`<span class="muted">non renseignée</span>`}`}</p>
      ${p.notes && html`<p class="note">${p.notes}</p>`}
    </div>
    <div class="hero-col">
      <p class="lbl">${partners.length > 1 ? 'Partenaires' : 'Partenaire'}</p>
      ${partners.length
        ? partners.map((f) => html`<p class="partner-line"><a href="#/p/${f.partner.id}" class="strong">${fullName(f.partner)}</a>${f.partner.nomNaissance && ` (${nee(f.partner)})`}<br><span class="small muted">${unionSentence(f, p)}</span></p>`)
        : html`<p class="muted">non renseigné</p>`}
    </div>
    <div class="hero-col">
      <p class="lbl">Parents</p>
      <p>${pere || mere ? html`${parentLink(pere, 'Père')}<br>${parentLink(mere, 'Mère')}` : html`<span class="muted">non renseignés</span>`}</p>
    </div>
  </section>

  <div class="two">
    <section class="pan" aria-labelledby="h-asc">
      <h2 class="h3" id="h-asc">Ascendants<small>${depth > 1 ? `${plural(depth, 'génération')} connue${depth > 1 ? 's' : ''}` : 'aucun parent renseigné'}</small></h2>
      <div class="scroll" data-drag><div class="tree">${ascendantTree(fam.ancestorTree(p.id))}</div></div>
    </section>
    <section class="pan" aria-labelledby="h-desc">
      <h2 class="h3" id="h-desc">${partners.length > 1 ? 'Partenaires' : partners.length ? 'Partenaire' : ''}${partners.length ? ' et descendants' : 'Descendants'}<small>${nbKids ? plural(nbKids, 'enfant') : 'aucun enfant renseigné'}</small></h2>
      ${fams.length
        ? html`<div class="scroll" data-drag><div class="tree fams">${familyBlocks(p, fam, expanded)}</div></div>`
        : html`<p class="muted">Aucun partenaire ni enfant renseigné.</p>`}
    </section>
  </div>

  <section class="pan sibs-pan" aria-labelledby="h-sib">
    <h2 class="h3" id="h-sib">Frères et sœurs<small>${sibs.length ? `${sibs.length}, du plus âgé au plus jeune` : 'aucun renseigné'}</small></h2>
    ${sibs.length > 0 && html`<div class="sibs">${sibs.map((s) => card(s.person, { extra: s.half && html`<span class="s tag">${siblingLabel(s)}</span>` }))}</div>`}
  </section>`;
}

/* ---------- Fiche et famille : téléphone ---------- */

export function ficheMobile(p, ctx) {
  const { fam, base } = ctx;
  const { pere, mere } = fam.parents(p.id);
  const fams = fam.families(p.id);
  const partners = fams.filter((f) => f.partner);
  const sibs = fam.siblings(p.id);
  const kids = fam.children(p.id);
  const depth = fam.ancestorDepth(p.id);
  const death = deathLine(p);
  const multi = fams.length > 1;
  const otherParent = (c) => fam.get(c.pere === p.id ? c.mere : c.pere);

  const section = (title, count, items) => html`
    <h2 class="sec"><span>${title}</span>${count > 1 && html`<span>${count}</span>`}</h2>
    <div class="stack">${items.length ? items : html`<p class="muted empty">Non renseigné</p>`}</div>`;

  return html`
  <section class="mhero" aria-labelledby="view-title">
    ${avatar(p, base)}
    <div>
      <h1 id="view-title" tabindex="-1">${fullName(p)}</h1>
      <p class="mfacts">${sexWord(p).replace(/^./, (c) => c.toUpperCase())}${p.nomNaissance && ` · ${nee(p)}`}<br>${birthLine(p)}${death && html`<br>${death}`}${!p.masque && html`<br>Profession : ${p.profession || 'non renseignée'}`}</p>
    </div>
  </section>
  ${p.notes && html`<p class="note">${p.notes}</p>`}

  ${section(partners.length > 1 ? 'Partenaires' : 'Partenaire', 0, partners.map((f) => rowCard(f.partner, partnerSub(f, p))))}
  ${section('Parents', 0, [pere, mere].filter(Boolean).map((x) => rowCard(x)))}
  ${section('Frères et sœurs', sibs.length, sibs.map((s) => rowCard(s.person, [cardSub(s.person), siblingLabel(s)].filter(Boolean).join(' · '))))}
  ${section('Enfants', kids.length, kids.map((c) => {
    const op = multi ? otherParent(c) : null;
    return rowCard(c, [cardSub(c), op && `avec ${op.prenom}`].filter(Boolean).join(' · '));
  }))}

  ${depth > 1 && html`<a class="btn-outline" href="#/asc/${p.id}">Voir ses ascendants (${plural(depth, 'génération')})</a>`}`;
}

/* ---------- Ascendants en plein écran (téléphone) ---------- */

export function ascendantsFull(p, ctx) {
  const z = ctx.zoom.asc;
  return html`
  <div class="full">
    <div class="full-bar">
      <a class="tab" href="#/p/${p.id}"><span aria-hidden="true">‹</span>&nbsp;Retour à la fiche</a>
      ${zoomControls('asc', z)}
      <h1 id="view-title" tabindex="-1" class="full-title">Ascendants de ${fullName(p)}</h1>
    </div>
    <div class="scroll full-scroll" data-drag><div class="tree" data-zoomed="asc" style="zoom:${z}">${ascendantTree(ctx.fam.ancestorTree(p.id))}</div></div>
  </div>`;
}

/* ---------- Arbre complet ---------- */

export function coupleLabel(rc) {
  const all = [rc.person, ...rc.partners].sort((a, b) => (a.sexe === 'M' ? -1 : 0) - (b.sexe === 'M' ? -1 : 0));
  const sameName = all.every((x) => x.nom === all[0].nom);
  const names = sameName ? `${all.map((x) => x.prenom).join(' et ')} ${all[0].nom}` : all.map(fullName).join(' et ');
  const y = year(rc.person.naissance);
  return `${names}${y ? ` (${y})` : ''} · ${plural(rc.size, 'descendant')}`;
}

export function arbre(rootId, ctx) {
  const { fam } = ctx;
  const roots = fam.rootCouples();
  const rc = roots.find((r) => r.person.id === rootId || r.partners.some((x) => x.id === rootId)) ?? roots[0];
  if (!rc) return html`<section class="pan"><h1 id="view-title" class="h3" tabindex="-1">Arbre complet</h1><p>Aucune donnée.</p></section>`;
  const z = ctx.zoom.arbre;
  return html`
  <section class="pan arbre" aria-labelledby="view-title">
    <div class="bar">
      <h1 id="view-title" class="h3" tabindex="-1">Arbre complet</h1>
      <label class="field">Couple ancêtre
        <select id="root-select">${roots.map((r) => html`<option value="${r.person.id}"${r === rc ? ' selected' : ''}>${coupleLabel(r)}</option>`)}</select>
      </label>
      ${zoomControls('arbre', z)}
    </div>
    <p class="hint">Faites glisser l'arbre pour vous déplacer. Cliquez sur une personne pour ouvrir sa fiche.</p>
    <div class="scroll big" data-drag><div class="tree" data-zoomed="arbre" style="zoom:${z}">${descendantTree(rc.person, fam)}</div></div>
  </section>`;
}

/* ---------- Liste alphabétique ---------- */

export const fold = (s) => (s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function listItems(ctx) {
  const { fam, list } = ctx;
  const q = fold(list.filter).trim().split(/\s+/).filter(Boolean);
  const people = fam.persons.filter((p) => {
    const hay = fold(`${p.prenom} ${p.nom} ${p.nomNaissance}`);
    return q.every((t) => hay.includes(t));
  });
  const byName = (a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr') || a.ordre - b.ordre;
  people.sort(list.sort === 'annee' ? (a, b) => a.ordre - b.ordre : byName);
  return html`
    <p class="count" aria-live="polite">${plural(people.length, 'personne')}</p>
    <ul class="plist">${people.map((p) => html`<li>${rowCard(p)}</li>`)}</ul>`;
}

export function liste(ctx) {
  const { list } = ctx;
  return html`
  <section class="pan" aria-labelledby="view-title">
    <h1 id="view-title" class="h3" tabindex="-1">Liste alphabétique</h1>
    <div class="list-tools">
      <label class="field">Filtrer la liste
        <input id="list-filter" type="search" value="${list.filter}" placeholder="Prénom ou nom…" autocomplete="off">
      </label>
      <div class="seg" role="group" aria-label="Trier par">
        <button type="button" class="tab" data-sort="nom" aria-pressed="${list.sort === 'nom'}">Nom</button>
        <button type="button" class="tab" data-sort="annee" aria-pressed="${list.sort === 'annee'}">Année de naissance</button>
      </div>
    </div>
    <div id="list-items">${listItems(ctx)}</div>
  </section>`;
}

/* ---------- Statistiques ---------- */

export function stats(ctx) {
  const { fam } = ctx;
  const n = fam.persons.length;
  const living = fam.persons.filter((p) => p.vivant).length;
  const old = fam.oldest();
  const count = (key) => {
    const m = new Map();
    for (const p of fam.persons) {
      const v = key(p);
      if (v) m.set(v, (m.get(v) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).slice(0, 8);
  };
  const prenoms = count((p) => (p.prenom === 'Personne vivante' ? '' : p.prenom.split(/[\s-]/)[0]));
  const noms = count((p) => p.nomNaissance || p.nom);
  const bars = (rows) => {
    const max = rows[0]?.[1] ?? 1;
    return html`<ul class="bars">${rows.map(([k, v]) => html`<li><span class="bk">${k}</span><span class="bv"><span class="bf" style="width:${(v / max) * 100}%"></span></span><span class="bn">${v}</span></li>`)}</ul>`;
  };
  return html`
  <section aria-labelledby="view-title">
    <h1 id="view-title" class="h3 page-title" tabindex="-1">Statistiques</h1>
    <div class="stats-grid">
      <div class="pan tile"><p class="lbl">Personnes</p><p class="big-num">${n}</p></div>
      <div class="pan tile"><p class="lbl">Générations</p><p class="big-num">${fam.generations()}</p></div>
      <div class="pan tile"><p class="lbl">${old ? accord(old, 'Le plus ancien', 'La plus ancienne') : 'Le plus ancien'}</p>
        ${old ? html`<p class="tile-name"><a href="#/p/${old.id}">${old.prenom} ${old.nomNaissance || old.nom}</a></p><p class="muted">${old.naissance ? `${accord(old, 'né', 'née')} ${year(old.naissance).replace(/^\d/, 'en $&')}` : ''}</p>` : html`<p class="muted">inconnu</p>`}
      </div>
      <div class="pan tile"><p class="lbl">Vivants et décédés</p>
        <p class="big-num small-num">${living} <span class="muted">vivants</span> · ${n - living} <span class="muted">décédés</span></p>
        <div class="split" role="img" aria-label="${living} vivants sur ${n}"><span style="width:${(living / n) * 100}%"></span></div>
        <p class="hint">Sans date de décès et nés il y a moins de 100 ans (ou date inconnue).</p>
      </div>
      <div class="pan tile wide"><p class="lbl">Prénoms les plus fréquents</p>${bars(prenoms)}</div>
      <div class="pan tile wide"><p class="lbl">Noms de famille (de naissance)</p>${bars(noms)}</div>
    </div>
  </section>`;
}

export function notFound(id) {
  return html`<section class="pan"><h1 id="view-title" class="h3" tabindex="-1">Personne introuvable</h1><p>Aucune personne ne porte l'identifiant « ${id} ». <a href="#/">Revenir à l'accueil</a>.</p></section>`;
}
