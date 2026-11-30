import '@fontsource/fraunces/latin-500.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/fraunces/latin-400-italic.css';
import '@fontsource/source-sans-3/latin-400.css';
import '@fontsource/source-sans-3/latin-600.css';
import './styles.css';

import { createFamily } from './lib/family.js';
import { applyPrivacy } from './lib/privacy.js';
import { html } from './ui/html.js';
import { accord, fullName, plural, year } from './ui/format.js';
import { setupSearch } from './ui/search.js';
import { enableDragScroll } from './ui/drag.js';
import {
  arbre, familyFull, ficheDesktop, ficheMobile, liste, listItems, notFound,
} from './ui/views.js';

const base = import.meta.env.BASE_URL;
const app = document.getElementById('app');
const mobile = matchMedia('(max-width: 719.98px)');

const state = {
  data: null,
  fam: null,
  priv: false,
  route: { view: 'fiche', id: null },
  lastPerson: null,
  expanded: new Set(),
  zoom: { famille: 1, arbre: 1 },
  list: { filter: '', sort: 'nom' },
};

const storage = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
};

const TABS = [
  { key: 'fiche', label: 'Fiche et famille', short: 'Fiche et famille' },
  { key: 'arbre', label: 'Arbre complet', short: 'Arbre complet', href: '#/arbre' },
  { key: 'liste', label: 'Liste alphabétique', short: 'Liste', href: '#/liste' },
];

function rebuildFamily() {
  state.fam = createFamily(state.priv ? applyPrivacy(state.data) : state.data);
}

function renderShell() {
  const { data, fam } = state;
  const old = fam.oldest();
  const gens = fam.generations();
  app.innerHTML = html`
  <a class="skip" href="#main" data-skip>Aller au contenu</a>
  <header class="top">
    <div class="brand">
      <a class="titre" href="#/">${data.titre}</a>
      <p class="sig">${data.signification}</p>
      <p class="stats-line">${plural(fam.persons.length, 'personne')} · ${plural(gens, 'génération')}${old && ` · ${accord(old, 'le plus ancien', 'la plus ancienne')} : ${old.prenom} ${old.nomNaissance || old.nom} (${year(old.naissance)})`}</p>
    </div>
    <div class="tools">
      <div class="search" role="search">
        <label for="q" class="sr">Rechercher une personne</label>
        <input id="q" type="search" placeholder="Rechercher un nom…" autocomplete="off" spellcheck="false"
          role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="q-list">
        <ul id="q-list" class="sugg" role="listbox" aria-label="Suggestions" hidden></ul>
      </div>
      ${!data.public && html`<button id="priv" class="tab" type="button" aria-pressed="${String(state.priv)}">Mode privé : ${state.priv ? 'activé' : 'désactivé'}</button>`}
    </div>
  </header>
  <nav class="tabs" aria-label="Sections du site">
    ${TABS.map((t) => html`<a class="tab" data-tab="${t.key}" href="${t.href ?? '#/'}"><span class="long">${t.label}</span><span class="short" aria-hidden="true">${t.short}</span></a>`)}
  </nav>
  <main id="main" tabindex="-1"></main>`.toString();

  setupSearch(app.querySelector('#q'), app.querySelector('#q-list'), () => state.fam.persons);
  app.querySelector('#priv')?.addEventListener('click', togglePrivate);
  app.querySelector('[data-skip]').addEventListener('click', (e) => {
    e.preventDefault();
    app.querySelector('#main').focus();
  });
  bindMain(app.querySelector('#main'));
}

function togglePrivate(e) {
  state.priv = !state.priv;
  storage.set('modePrive', state.priv ? '1' : '0');
  e.currentTarget.setAttribute('aria-pressed', String(state.priv));
  e.currentTarget.textContent = `Mode privé : ${state.priv ? 'activé' : 'désactivé'}`;
  rebuildFamily();
  renderView();
}

function parseRoute() {
  const [view, raw] = location.hash.replace(/^#\/?/, '').split('/');
  const id = raw ? decodeURIComponent(raw) : null;
  if (view === 'p') return { view: 'fiche', id };
  if (view === 'famille' || view === 'asc') return { view: 'famille', id };
  if (['arbre', 'liste'].includes(view)) return { view, id };
  return { view: 'fiche', id: null };
}

function defaultPerson() {
  const { accueil } = state.data;
  return state.fam.get(accueil)?.id ?? state.fam.persons[0]?.id;
}

function route(navigated) {
  const r = parseRoute();
  const personView = r.view === 'fiche' || r.view === 'famille';
  if (personView && !r.id) r.id = state.lastPerson ?? defaultPerson();
  if (personView && r.id !== state.lastPerson) state.expanded.clear();
  if (personView) state.lastPerson = r.id;
  state.route = r;
  renderView();
  centerSelected();
  if (navigated) {
    window.scrollTo(0, 0);
    app.querySelector('#view-title')?.focus({ preventScroll: true });
  }
}

function renderView() {
  const { fam, route: { view, id } } = state;
  const ctx = { fam, base, expanded: state.expanded, zoom: state.zoom, list: state.list };
  const main = app.querySelector('#main');
  let out;
  let title = '';
  if (view === 'fiche' || view === 'famille') {
    const p = fam.get(id);
    if (!p) { out = notFound(id); title = 'Personne introuvable'; }
    else {
      title = view === 'famille' ? `Arbre familial de ${fullName(p)}` : fullName(p);
      out = view === 'famille' ? familyFull(p, ctx) : (mobile.matches ? ficheMobile : ficheDesktop)(p, ctx);
    }
  } else if (view === 'arbre') { out = arbre(id, ctx); title = 'Arbre complet'; }
  else { out = liste(ctx); title = 'Liste alphabétique'; }

  document.body.classList.toggle('is-full', view === 'famille');
  document.body.dataset.view = view;
  main.innerHTML = out.toString();
  document.title = `${title} – ${state.data.titre}`;

  for (const a of app.querySelectorAll('[data-tab]')) {
    const key = a.dataset.tab;
    if (key === 'fiche') a.href = `#/p/${state.lastPerson ?? defaultPerson()}`;
    const current = key === view || (key === 'fiche' && view === 'famille');
    if (current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  main.querySelectorAll('[data-drag]').forEach(enableDragScroll);
}

/** Fait défiler les arbres pour placer la personne sélectionnée au milieu de l'encart. */
function centerSelected() {
  for (const el of app.querySelectorAll('#main [data-center]')) {
    const sel = el.querySelector('.sel');
    if (!sel) continue;
    const box = el.getBoundingClientRect();
    const r = sel.getBoundingClientRect();
    el.scrollLeft += r.left + r.width / 2 - (box.left + box.width / 2);
    el.scrollTop += r.top + r.height / 2 - (box.top + box.height / 2);
  }
}

/**
 * Re-rendu après dépliage : le bouton cliqué reste au même endroit de l'écran
 * (les petits-enfants s'ajoutent à gauche et décaleraient sinon tout l'arbre), et garde le focus.
 */
function rerenderKeeping(focusSelector) {
  const scrolls = [...app.querySelectorAll('#main [data-drag]')].map((el) => [el.scrollLeft, el.scrollTop]);
  const before = app.querySelector(focusSelector)?.getBoundingClientRect();
  renderView();
  app.querySelectorAll('#main [data-drag]').forEach((el, i) => {
    if (scrolls[i]) [el.scrollLeft, el.scrollTop] = scrolls[i];
  });
  const target = app.querySelector(focusSelector);
  const after = target?.getBoundingClientRect();
  const scroller = target?.closest('[data-drag]');
  if (before && after && scroller) {
    scroller.scrollLeft += after.left - before.left;
    scroller.scrollTop += after.top - before.top;
  }
  target?.focus({ preventScroll: true });
}

function bindMain(main) {
  main.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toggle], [data-zoom], [data-sort]');
    if (!t) return;
    if (t.dataset.toggle) {
      const id = t.dataset.toggle;
      if (state.expanded.has(id)) state.expanded.delete(id); else state.expanded.add(id);
      rerenderKeeping(`[data-toggle="${id}"]`);
    } else if (t.dataset.zoom) {
      const key = t.dataset.key;
      const step = t.dataset.zoom === '+' ? 0.15 : -0.15;
      state.zoom[key] = Math.min(2, Math.max(0.4, Math.round((state.zoom[key] + step) * 100) / 100));
      main.querySelector(`[data-zoomed="${key}"]`).style.zoom = state.zoom[key];
      t.parentElement.querySelector('.zv').textContent = `${Math.round(state.zoom[key] * 100)} %`;
    } else if (t.dataset.sort) {
      state.list.sort = t.dataset.sort;
      main.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b === t)));
      main.querySelector('#list-items').innerHTML = listItems({ fam: state.fam, list: state.list }).toString();
    }
  });
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'list-filter') return;
    state.list.filter = e.target.value;
    main.querySelector('#list-items').innerHTML = listItems({ fam: state.fam, list: state.list }).toString();
  });
  main.addEventListener('change', (e) => {
    if (e.target.id === 'root-select') location.hash = `#/arbre/${e.target.value}`;
  });
}

function showError(message, list = []) {
  app.innerHTML = html`<main class="error pan"><h1>Le site ne peut pas s'afficher</h1><p>${message}</p>
    ${list.length > 0 && html`<ul>${list.map((x) => html`<li>${x}</li>`)}</ul>`}
    <p>Corrigez le classeur, exportez les CSV puis lancez <code>npm run check</code>.</p></main>`.toString();
}

async function start() {
  try {
    const res = await fetch(`${base}data.json`, { cache: 'no-cache' });
    const data = await res.json();
    if (!res.ok) { showError(data.erreur ?? 'Données indisponibles.', data.erreurs); return; }
    state.data = data;
  } catch {
    showError('Impossible de charger les données (data.json).');
    return;
  }
  state.priv = !state.data.public && storage.get('modePrive') === '1';
  rebuildFamily();
  renderShell();
  route(false);
  addEventListener('hashchange', () => route(true));
  mobile.addEventListener('change', () => { if (state.route.view === 'fiche') { renderView(); centerSelected(); } });
}

start();
