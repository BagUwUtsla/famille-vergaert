import { parseDate, dateKey } from './dates.js';

/**
 * Vivant : pas de date de décès, et naissance inconnue ou postérieure à
 * (année courante − seuil). Par prudence, une naissance inconnue = vivant.
 */
export function isLiving(p, { currentYear = new Date().getFullYear(), livingAfterYears = 100 } = {}) {
  if (p.deces) return false;
  const b = parseDate(p.naissance);
  if (!b || !b.valid) return true;
  return b.year > currentYear - livingAfterYears;
}

/** Lignes CSV brutes → modèle utilisé par le site (champs renommés, `vivant`, `ordre`). */
export function normalize(personRows, unionRows, opts = {}) {
  const persons = personRows.filter((r) => r.id).map((r) => ({
    id: r.id,
    prenom: r.prenom,
    nom: r.nom,
    nomNaissance: r.nom_naissance,
    sexe: r.sexe,
    naissance: r.date_naissance,
    lieuNaissance: r.lieu_naissance,
    deces: r.date_deces,
    lieuDeces: r.lieu_deces,
    pere: r.pere_id,
    mere: r.mere_id,
    profession: r.profession,
    photo: r.photo,
    notes: r.notes,
  }));
  for (const p of persons) p.vivant = isLiving(p, opts);

  // Rang de naissance global, calculé sur les données complètes : il permet de
  // trier frères, sœurs et listes même quand les dates des vivants sont retirées.
  const key = (p) => dateKey(parseDate(p.naissance)) ?? Infinity;
  [...persons]
    .sort((a, b) => key(a) - key(b) || a.id.localeCompare(b.id))
    .forEach((p, i) => { p.ordre = i; });

  const unions = unionRows.filter((r) => r.id).map((r) => ({
    id: r.id,
    a: r.conjoint1_id,
    b: r.conjoint2_id,
    type: r.type,
    statut: r.statut,
    date: r.date_union,
    lieu: r.lieu_union,
    fin: r.date_fin,
    notes: r.notes,
  }));

  // Rang chronologique des unions : date d'union, sinon naissance du premier enfant du couple.
  const birthOf = new Map(persons.map((p) => [p.id, dateKey(parseDate(p.naissance))]));
  const uKey = (u) => {
    const d = dateKey(parseDate(u.date));
    if (d) return d;
    const kids = persons
      .filter((p) => (p.pere === u.a && p.mere === u.b) || (p.pere === u.b && p.mere === u.a))
      .map((p) => birthOf.get(p.id))
      .filter(Boolean);
    return kids.length ? Math.min(...kids) : Infinity;
  };
  [...unions]
    .sort((x, y) => uKey(x) - uKey(y) || x.id.localeCompare(y.id))
    .forEach((u, i) => { u.ordre = uKey(u) === Infinity ? null : i; });

  return { persons, unions };
}
