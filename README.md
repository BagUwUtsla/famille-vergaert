# Famille Vergaert : site de l'arbre généalogique

Site web statique qui affiche l'arbre de la famille à partir du classeur Excel.
Il est hébergé gratuitement sur **GitHub Pages**, avec un nom de domaine **OVH**.

Le site a trois onglets :

- **Fiche et famille** : la fiche de la personne (naissance, décès, profession, partenaires, parents)
  et son **arbre familial** centré sur elle : ses partenaires et descendants à gauche, elle-même au
  milieu parmi ses frères et sœurs (du plus âgé au plus jeune), ses ascendants à droite. Les
  couples sont empilés (la personne, puis son partenaire juste en dessous, en pointillés en cas de
  divorce ou de séparation, pas de veuvage) ; le trait venant des parents n'atteint que leur enfant, et les enfants du couple
  partent du crochet qui relie les deux partenaires. Le détail des
  unions (date, lieu, statut) est dans le bandeau de la fiche.
  L'arbre montre **toujours le même nombre de générations** (toutes celles de la famille) : moins
  une personne a d'ascendants connus, plus ses descendants sont dépliés. Les badges « +2 » / « − »
  dans le coin des cartes déplient ou replient une branche. Sur téléphone, la fiche s'affiche en
  listes et le bouton « Voir l'arbre familial » ouvre l'arbre en plein écran.
- **Arbre complet** : tous les descendants d'un couple ancêtre (Alexandre et Zélia par défaut).
- **Liste alphabétique** : toutes les personnes, avec filtre et tri.

---

## 1. À lire en premier : la confidentialité

Le site est **public** : n'importe qui peut le lire, et les moteurs de recherche peuvent le trouver.
Or le classeur contient des personnes **vivantes** (dates et lieux de naissance, professions…).

C'est pour cela que :

- **les données ne sont jamais envoyées sur GitHub.** `personnes.csv`, `unions.csv`,
  `arbre_genealogique.xlsx` et le dossier `photos/` sont listés dans `.gitignore` : Git les ignore.
  Ils restent uniquement sur votre ordinateur.
- **GitHub Pages est public même si le dépôt est privé.** Rendre le dépôt privé ne protège pas
  le site (et, avec un compte GitHub gratuit, Pages ne fonctionne qu'avec un dépôt public).
  Seule une offre payante d'entreprise permet de restreindre l'accès au site.
- **le site publié est fabriqué sur votre ordinateur, déjà filtré.** Pour chaque personne vivante,
  le nom de naissance, les dates, lieux, profession, photo et notes sont *supprimés* du fichier publié (pas seulement
  cachés) : on ne peut pas les retrouver en fouillant le code de la page. Seuls le prénom, le nom
  d'usage et les liens de parenté restent. Le nom de naissance est retiré car il sert souvent
  de question de sécurité (« nom de jeune fille de votre mère »).
- **un test anti-fuite** fouille automatiquement tout le site publié avant chaque déploiement. S'il
  trouve une donnée sensible, le déploiement s'arrête.
- le site demande aux moteurs de recherche de ne pas l'indexer (`"indexation": false` dans `site.json`).

**Qui est « vivant » ?** Une personne sans date de décès née il y a moins de 100 ans, ou dont la
date de naissance est inconnue (par prudence). Le seuil se règle dans `site.json`
(`privacy.livingAfterYears`).

**Masquer aussi les noms des vivants** : dans `site.json`, `privacy.livingNames` vaut
`"full"` (nom complet, par défaut), `"initial"` (« Arthur V. ») ou `"hidden"` (« Personne vivante »).

---

## 2. Installation (une seule fois)

1. Installer **Node.js** (version 20 ou plus récente) : <https://nodejs.org> → bouton « LTS ».
2. Installer **Git** : <https://git-scm.com/download/win>.
3. Ouvrir le dossier du projet dans un terminal (dans l'Explorateur, clic droit → « Ouvrir dans le
   Terminal ») et taper :

   ```
   npm install
   ```

---

## 3. Ajouter ou modifier une personne

Tout se fait dans le classeur **`arbre_genealogique.xlsx`**, qui a deux feuilles : *personnes* et *unions*.

### Feuille « personnes » : une ligne par personne

| Colonne | Contenu | Exemple |
|---|---|---|
| `id` | Identifiant unique, **ne jamais le changer ni le réutiliser** | `P027` (prendre le numéro suivant) |
| `prenom`, `nom` | Prénom et nom d'usage | `Marie`, `Dupont` |
| `nom_naissance` | Seulement si différent du nom d'usage | `Martin` |
| `sexe` | `M` ou `F` | `F` |
| `date_naissance`, `date_deces` | `AAAA-MM-JJ`, `AAAA-MM`, `AAAA` ou `~AAAA` (environ). Vide = inconnu | `1932-04-05`, `1932`, `~1890` |
| `lieu_naissance`, `lieu_deces` | Ville | `Roubaix` |
| `pere_id`, `mere_id` | L'**id** du père et de la mère, vide si inconnu | `P007` |
| `profession` | Métier | `Instituteur` |
| `photo` | Nom du fichier placé dans le dossier `photos/` | `P027.jpg` |
| `notes` | Remarque libre | |

> Les liens se font **toujours par id**, jamais par le nom : deux personnes peuvent porter le même
> nom (il y a deux Gérard et deux Micheline Vergaert).

### Feuille « unions » : une ligne par couple

| Colonne | Contenu |
|---|---|
| `id` | `U008`, `U009`… |
| `conjoint1_id`, `conjoint2_id` | Les ids des deux personnes |
| `type` | `mariage`, `pacs`, `union libre`, ou vide |
| `statut` | `en cours` (ou vide), `divorce`, `séparation`, `veuvage` |
| `date_union`, `lieu_union` | Date et lieu du mariage / pacs |
| `date_fin` | Date du divorce, de la séparation ou du décès |

Si deux personnes ont des enfants ensemble mais aucune ligne d'union, le site l'affiche quand même
(« union non renseignée »).

### Photos

Déposez la photo (JPEG ou PNG) dans le dossier `photos/` et indiquez son nom dans la colonne `photo`.
Elle est automatiquement réduite (600 px de large). Les photos des personnes vivantes ne sont **jamais** publiées.

---

## 4. Mettre à jour le site

1. Modifier le classeur Excel et l'enregistrer.
2. Exporter **chaque feuille** en CSV : se placer sur la feuille, *Fichier → Enregistrer sous →*
   type **« CSV UTF-8 (délimité par des virgules) »**, et remplacer `personnes.csv` (feuille
   personnes) puis `unions.csv` (feuille unions) à la racine du projet. Excel prévient qu'il
   n'enregistre que la feuille active : c'est normal, répondre « OK ».
   (Les points-virgules qu'Excel utilise parfois en français sont acceptés.)
3. Dans le terminal :

   ```
   npm run check
   ```

   Lit les données et produit le **rapport** (à l'écran et dans `rapport-donnees.md`).
4. Regarder le résultat chez vous :

   ```
   npm run dev
   ```

   Le site s'ouvre dans le navigateur avec **toutes** les données. Il se recharge tout seul quand
   vous ré-exportez un CSV. `Ctrl + C` dans le terminal pour l'arrêter.
5. Publier :

   ```
   npm run deploy
   ```

   Fabrique la version publique filtrée, lance le test anti-fuite, puis l'envoie sur GitHub Pages.
   Le site en ligne est à jour une à deux minutes plus tard.

---

## 5. Que faire si le rapport de données signale des problèmes ?

`npm run check` classe les problèmes en trois catégories :

- **Erreurs (bloquantes)** : le site refuse de se construire tant qu'elles existent. Exemples et corrections :
  - *Id en double* → deux lignes ont le même `id` : en renommer une (et mettre à jour les
    `pere_id` / `mere_id` / unions qui la désignent).
  - *Père / mère / conjoint P0xx inexistant* → l'id saisi ne correspond à aucune ligne : faute de frappe probable.
  - *Boucle généalogique* → quelqu'un est indiqué comme son propre ancêtre : un `pere_id` ou `mere_id` est faux.
  - *Né(e) avant son parent* ou *décès avant la naissance* → vérifier les dates.
  - *Père de sexe F* (ou l'inverse) → colonnes `pere_id` et `mere_id` inversées, ou `sexe` erroné.
  - *Date mal formée* → respecter `AAAA-MM-JJ`, `AAAA-MM`, `AAAA` ou `~AAAA`. Attention : Excel
    transforme parfois les dates en `05/04/1932` ; mettre la colonne au format *Texte*.
  - *Date de fin d'union avant la date d'union*.
- **Avertissements (à vérifier)** : le site se construit, mais quelque chose semble étrange (date de
  naissance inconnue, parent très jeune, union dont un conjoint est décédé sans statut « veuvage »,
  personne isolée…). À corriger si c'est une erreur, à ignorer sinon.
- **Informations** : simple signalement (homonymes, union déduite…).

---

## 6. Mise en ligne : première fois

### 6.1 Le dépôt GitHub

Le dépôt existe déjà : `https://github.com/BagUwUtsla/famille-vergaert` (branché sur le dossier).
Il doit être **public** pour un compte GitHub gratuit. Pour envoyer le code (sans les données) :

```
git status          ← vérifier qu'aucun .csv, .xlsx ni photo n'apparaît
git push -u origin main
```

### 6.2 Premier déploiement

```
npm run deploy
```

Puis sur GitHub : dépôt → **Settings** → **Pages** → *Build and deployment* → Source :
**Deploy from a branch** → branche **`gh-pages`**, dossier **`/ (root)`** → **Save**.

Après une ou deux minutes, le site est visible à `https://bagUwUtsla.github.io/famille-vergaert/`.

### 6.3 Brancher le nom de domaine OVH

L'hébergement web OVH n'est pas utilisé : seul le nom de domaine compte.

1. **Vérifier le domaine sur GitHub** (recommandé, protège contre le détournement) :
   photo de profil → **Settings** → **Pages** → **Add a domain**. GitHub donne un enregistrement
   `TXT` à créer dans la zone DNS OVH (étape 3), puis cliquer sur **Verify**.
2. **Déclarer le domaine** : dans `site.json`, renseigner `"domaine": "mondomaine.fr"`, puis
   `npm run deploy` (cela crée le fichier `CNAME` du site et adapte les adresses internes).
   Dans le dépôt → **Settings** → **Pages** → **Custom domain**, saisir le même domaine → **Save**.
3. **Zone DNS chez OVH** : espace client OVHcloud → **Domaines** (ou *Noms de domaine*) → votre
   domaine → onglet **Zone DNS**.
   - **Supprimer** les enregistrements existants qui entreraient en conflit : les `A` et `AAAA` du
     domaine nu (sous-domaine vide) et l'enregistrement de `www` (souvent un `A` ou `CNAME` vers
     l'hébergement OVH). Ne pas toucher aux `MX` / `TXT` liés aux e-mails si vous en avez.
   - Bouton **Ajouter une entrée** : quatre enregistrements **A**, sous-domaine vide, cibles :
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - (Facultatif, IPv6) quatre **AAAA**, sous-domaine vide : `2606:50c0:8000::153`,
     `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`.
   - Un **CNAME**, sous-domaine `www`, cible `bagUwUtsla.github.io.` (sans le nom du dépôt).
4. **Attendre la propagation** : de quelques minutes à 24 heures.
5. **Activer HTTPS** : dépôt → **Settings** → **Pages** → cocher **Enforce HTTPS** (la case peut
   mettre jusqu'à 24 heures à devenir disponible).

Sources : [GitHub, domaine personnalisé](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site),
[GitHub, source de publication](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site),
[OVHcloud, modifier une zone DNS](https://help.ovhcloud.com/csm/en-dns-edit-dns-zone?id=kb_article_view&sysparm_article=KB0051682).
Vérifiés en novembre 2026.

---

## 7. Toutes les commandes

| Commande | Rôle |
|---|---|
| `npm run check` | Rapport de validation des données |
| `npm run dev` | Site local avec toutes les données |
| `npm run build:full` | Site complet dans `dist-full/` avec interrupteur « Mode privé ». **Usage local uniquement, ne jamais le publier.** |
| `npm run build:public` | Site public filtré dans `dist/` + test anti-fuite |
| `npm run preview` | Affiche localement le site de `dist/` |
| `npm run deploy` | `build:public` puis envoi sur GitHub Pages |
| `npm run test` | Tests automatiques (logique de parenté, confidentialité, anti-fuite) |
| `npm run data` | Écrit `data/data.json` pour inspection (`npm run data -- --public` pour la version publique) |

Pour ouvrir le build complet sur un autre ordinateur ou le montrer à quelqu'un : `npm run build:full`
puis `npx vite preview --mode full`. Le bouton **Mode privé** masque alors à l'écran les informations des vivants.

## 8. Personnaliser

- **Titre, signification du nom, personne affichée à l'accueil** : `site.json` (`titre`, `signification`, `accueil`).
- **Couleurs** : les douze variables en haut de `src/styles.css` (palette « Forêt »).

## 9. Organisation du code

- `src/lib/` : logique pure (lecture CSV, dates, validation, parenté, confidentialité), testée dans `tests/`.
- `src/ui/` : affichage (cartes, arbres, vues, recherche).
- `scripts/` : rapport de données, génération de `data.json`, test anti-fuite.
- `vite.config.js` : fournit `data.json` au site (complet en local, filtré pour la publication).
