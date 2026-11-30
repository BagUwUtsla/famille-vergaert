// Recherche de l'en-tête : suggestions instantanées, insensible aux accents et à la casse,
// sur le prénom, le nom d'usage et le nom de naissance. Combobox ARIA au clavier.
import { html } from './html.js';
import { fullName, nee, year } from './format.js';
import { fold } from './views.js';

export function findPeople(persons, query, limit = 8) {
  const terms = fold(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const scored = [];
  for (const p of persons) {
    const words = fold(`${p.prenom} ${p.nom} ${p.nomNaissance}`).split(/[\s'’-]+/).filter(Boolean);
    const all = words.join(' ');
    let score = 0;
    for (const t of terms) {
      if (words.some((w) => w.startsWith(t))) score += 2;
      else if (all.includes(t)) score += 1;
      else { score = -1; break; }
    }
    if (score > 0) scored.push({ p, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.p.ordre - b.p.ordre).slice(0, limit).map((x) => x.p);
}

export function setupSearch(input, listEl, getPersons) {
  let items = [];
  let active = -1;

  const close = () => {
    listEl.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };

  const setActive = (i) => {
    active = i;
    listEl.querySelectorAll('[role="option"]').forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) {
      input.setAttribute('aria-activedescendant', `sg-${i}`);
      listEl.querySelector(`#sg-${i}`)?.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };

  const go = (p) => {
    input.value = '';
    close();
    location.hash = `#/p/${p.id}`;
  };

  const update = () => {
    if (!input.value.trim()) { close(); return; }
    items = findPeople(getPersons(), input.value);
    listEl.innerHTML = items.length
      ? items.map((p, i) => html`<li role="option" id="sg-${i}" data-i="${i}" aria-selected="false"><span class="mn">${fullName(p)}</span><span class="ms">${[year(p.naissance), nee(p)].filter(Boolean).join(' · ')}</span></li>`).join('')
      : '<li class="none">Aucun résultat</li>';
    listEl.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(-1);
  };

  input.addEventListener('input', update);
  input.addEventListener('focus', () => { if (input.value.trim()) update(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); if (listEl.hidden) update(); setActive((active + 1) % items.length); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
    else if (e.key === 'Enter' && !listEl.hidden && items.length) { e.preventDefault(); go(items[Math.max(active, 0)]); }
    else if (e.key === 'Escape') { if (listEl.hidden) input.value = ''; close(); }
  });
  listEl.addEventListener('mousedown', (e) => e.preventDefault()); // garde le focus dans le champ
  listEl.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) go(items[+li.dataset.i]);
  });
  input.addEventListener('blur', close);
}
