/**
 * Retire les informations personnelles des vivants. Utilisé :
 *  - à la génération du build public (les données n'existent alors plus du tout) ;
 *  - à l'écran par l'interrupteur « Mode privé » du build complet.
 */
// nomNaissance : le nom de naissance (« nom de jeune fille de la mère ») sert souvent de question de
// sécurité bancaire : il n'est jamais publié pour un vivant.
export const PRIVATE_PERSON_FIELDS = ['nomNaissance', 'naissance', 'lieuNaissance', 'deces', 'lieuDeces', 'profession', 'photo', 'notes'];
export const PRIVATE_UNION_FIELDS = ['date', 'lieu', 'fin', 'notes'];

export function maskName(p, livingNames = 'full') {
  if (livingNames === 'initial') {
    return { prenom: p.prenom, nom: p.nom ? `${p.nom[0].toUpperCase()}.` : '', nomNaissance: '' };
  }
  if (livingNames === 'hidden') {
    return { prenom: 'Personne vivante', nom: '', nomNaissance: '' };
  }
  return { prenom: p.prenom, nom: p.nom, nomNaissance: p.nomNaissance };
}

export function applyPrivacy(data, { livingNames = 'full' } = {}) {
  const living = new Set(data.persons.filter((p) => p.vivant).map((p) => p.id));
  const persons = data.persons.map((p) => {
    if (!p.vivant) return { ...p };
    const out = { ...p, ...maskName(p, livingNames), masque: true };
    for (const f of PRIVATE_PERSON_FIELDS) out[f] = '';
    return out;
  });
  const unions = data.unions.map((u) => {
    if (!living.has(u.a) && !living.has(u.b)) return { ...u };
    const out = { ...u };
    for (const f of PRIVATE_UNION_FIELDS) out[f] = '';
    return out;
  });
  return { ...data, persons, unions };
}
