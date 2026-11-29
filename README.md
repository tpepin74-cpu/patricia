# Patricia Lustre — galerie d’art

Site statique en français consacré aux peintures à l’huile de Patricia Lustre : **55 pages de contenu, 40 parcours d’œuvres**, un film d’accueil muet de 22 secondes et un guide de galerie sans IA.

L’export GitHub Pages est prêt dans **`docs/`**. Le dépôt conserve les sources et les médias nécessaires pour reconstruire le site, sans téléchargement des œuvres ou appel à un service d’IA.

- Dépôt prévu : `tpepin74-cpu/patricia`
- Adresse prévue : <https://tpepin74-cpu.github.io/patricia/>
- Dossier à servir : `docs/`, à la racine de la branche `main`
- Statut éditorial : préproduction, avec `noindex, nofollow` et `robots.txt` interdisant l’exploration

## Publier sur GitHub Pages

Dans **Settings → Pages → Build and deployment**, choisir **Deploy from a branch**, puis **main** et **/docs**. Le dossier contient `.nojekyll` : aucun traitement Jekyll n’est nécessaire. Aucun workflow, jeton d’accès ou backend n’est requis par le site.

Les pages, feuilles de style, scripts, données, polices, images et films sont déjà inclus. La présence du dossier ne signifie pas à elle seule que GitHub Pages est activé ; le statut de déploiement doit être vérifié dans le dépôt.

## Installer et reconstruire

Prérequis : **Python 3.11 ou supérieur**, **Node.js 20 ou supérieur** et npm.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build:pages
npm run test:guide
npm run test:mobile
npm run test:pages
```

Sous Windows, activer l’environnement Python avec `.venv\Scripts\activate`.

`npm run build:pages` reconstruit d’abord les pages, le corpus et les sept bundles JavaScript dans `dist/`, puis produit `docs/` et contrôle les liens, ancres, ressources, métadonnées et chemins de déploiement. Le dossier `docs/` est un résultat de compilation : modifier les sources et relancer le build. `package-lock.json` fixe les dépendances JavaScript ; `requirements.txt` fixe Pillow, utilisé pour les dimensions des images.

Les médias et les feuilles de style éditoriales sous `dist/assets/` sont des entrées du générateur, conservées dans le dépôt. **Ne pas supprimer `dist/` avant un build.** `docs/` est une copie de déploiement complète, volontairement suivie par Git afin que Pages puisse la servir directement.

### Modifier l’adresse ou le nom du dépôt

Le fichier `site.config.json` centralise l’origine et le préfixe :

```json
{
  "origin": "https://tpepin74-cpu.github.io",
  "basePath": "/patricia/"
}
```

`origin` ne contient aucun chemin. `basePath` commence et finit par `/`. Une publication à la racine d’un domaine utilise `"basePath": "/"`.

Pour un export ponctuel :

```bash
npm run build:pages -- --origin https://example.github.io --base-path /autre-galerie/
```

L’export réécrit les liens HTML et JS, les images de la visionneuse, les données du guide, les chemins des polices, les vidéos, les URL canoniques, Open Graph, JSON-LD, sitemap et calendriers. Le manifeste reprend le même préfixe dans son identifiant, son démarrage, sa portée, ses icônes et ses raccourcis. Les transitions entre œuvres utilisent une métadonnée de chemin de base, afin de rester dans le bon projet.

### Prévisualiser sous le vrai préfixe

```bash
npm run preview:pages
```

Ouvrir <http://127.0.0.1:8000/patricia/>. Ce serveur ne retire pas artificiellement la contrainte du préfixe ; une URL à la racine hors du projet renvoie une erreur. Son port peut être changé avec `npm run preview:pages -- --port 8080`.

Pour le développement à la racine seulement, `npm run build` produit `dist/`, qui peut être servi avec `python -m http.server 8000 --directory dist`. Les URL canoniques sont destinées au déploiement et ne sont pas remplacées par l’adresse locale.

## Expérience de visite

L’accueil présente un film plein écran, en boucle, sans son et sans voix off. Les fichiers H.264 paysage (1920 × 1080) et portrait (720 × 1280) durent 22 secondes ; une seule version est sélectionnée suivant l’orientation. La lecture s’arrête hors écran et lorsque l’onglet est masqué. Si la lecture automatique est refusée, l’affiche et la flèche restent disponibles. Le mouvement réduit donne priorité à l’affiche, tout en laissant une commande de lecture accessible.

La signature « Patricia Lustre / ARTISTE PEINTRE / Peintures originales à l’huile » occupe le centre du film. Elle devient noire pendant la séquence sur fond blanc. La navigation mobile inférieure est **visible dès l’entrée sur la vidéo et reste fixée en bas de l’écran**. La flèche et la signature réservent l’espace nécessaire au-dessus de cette barre et de la zone de sécurité du téléphone.

Chaque œuvre possède sa page : reproduction complète, lecture de galerie, deux grands détails, composition et matière, démarche de création mise en contexte, cartel et rapprochements. Les images de détail sont des cadrages éditoriaux identifiés ; elles ne remplacent pas la reproduction entière. Les observations ne prétendent pas reconstituer un making-of individuel absent des sources.

La visionneuse offre l’agrandissement, la navigation entre tableaux, le zoom et des commandes au clavier. Les animations respectent les préférences de mouvement réduit et n’empêchent pas la navigation HTML ordinaire.

## Guide sans IA, favoris et contact

Le guide repose sur **des textes rédigés, des règles de dialogue et une recherche locale** dans les 55 pages, les 40 œuvres et 31 thèmes. Il conserve le contexte d’une œuvre ou d’une visite pendant la conversation, reconnaît les titres et propose des parcours. Aucun modèle, service d’inférence, clé API ou abonnement n’est nécessaire. Les questions ne sont envoyées ni à un serveur ni à Patricia. Les échanges restent en mémoire dans la page et disparaissent au rechargement ou au changement de page.

Les prix, disponibilités et faits non documentés sont renvoyés vers l’artiste. Le guide s’identifie comme le guide du site et ne prétend pas être Patricia.

Les favoris sont stockés dans `localStorage`, uniquement sous forme de slugs validés dans le catalogue. La reprise de visite utilise `sessionStorage`. Les refus ou corruptions de stockage n’empêchent pas de parcourir le site. Le partage emploie les URL canoniques du déploiement.

Le formulaire prépare un e-mail côté navigateur ; le visiteur choisit lui-même de l’envoyer depuis sa messagerie ou copie le texte. Il n’existe pas de service d’envoi direct, de paiement, de compte visiteur ou d’outil de statistiques.

Le manifeste propose une présentation autonome et des raccourcis sur les navigateurs compatibles. **Il n’y a pas de service worker ni de mode hors ligne** : les pages et les œuvres nécessitent une connexion. Le comportement d’ajout à l’écran d’accueil dépend du navigateur et de l’appareil.

## Sources et maintenance

| Élément | Fichiers principaux |
| --- | --- |
| Pages et métadonnées | `generate.py`, `biography.py`, `editorial.py`, `mobile_app.py` |
| Accueil, film et signature | `curatorial.py`, `src/hero-video.js`, `dist/assets/hero-video.css` |
| Catalogue et images | `research/artworks.json`, `dist/assets/artworks/` |
| Récits des 40 œuvres | `content/artwork-stories/`, `artwork_rooms.py`, `exhibition.py` |
| Guide et corpus | `chat/editorial-guide.json`, `src/gallery-guide-engine.js`, `scripts/build-gallery-knowledge.py` |
| Interactions et animations | `src/`, `scripts/build-motion.mjs` |
| Export et contrôle Pages | `site.config.json`, `scripts/build-github-pages.py`, `scripts/check-github-pages.py` |
| Sortie à publier | `docs/` |

Les sources éditoriales comprennent [i-CAC](https://www.i-cac.fr/artiste/lustre-patricia.html), [FINA](https://www.fina-hautjura.fr/edition-2027-patricia-lustre/), [Animal Art Bruxelles](https://animalartbruxelles.com/artiste/lustre-patricia) et [Hebdo39](https://hebdo39.net/rencontre-avec-patricia-lustre-leclosion-dune-artiste/). Les pages Informations et Expositions donnent accès aux références. Les calendriers et coordonnées sont des contenus statiques à actualiser ; les prix et disponibilités doivent être confirmés avec l’artiste.

Le film associe des séquences animées avec Runway et un montage utilisant les reproductions originales de *Vigilance* et *Véraison*. Il s’agit d’une évocation artistique, pas d’un reportage tourné dans l’atelier. Les fichiers `research/` conservent les sources, décisions et contrôles historiques du projet.

Avant une ouverture publique indexable, valider les contenus, les crédits, les mentions d’éditeur et d’hébergeur, l’adresse définitive et les éventuelles redirections. L’export conserve volontairement la désindexation de la préproduction ; un fichier `robots.txt` n’est pas un mécanisme de confidentialité ou de contrôle d’accès.

## Police et licences

**Lustre Atelier Medium** est une fonte personnalisée dérivée de Manrope Medium. Les glyphes P, L, t, r et i ont des terminaisons évoquant le pinceau ; les autres glyphes et les métriques conservent le dessin d’origine. Les deux touches de pigment des i utilisent des couches couleur OpenType COLRv0/CPAL, avec un contour monochrome de repli. Le nom reste du texte natif et accessible dans le H1.

Les fichiers TTF et WOFF, l’attribution et la licence SIL Open Font License 1.1 figurent dans `dist/assets/fonts/lustre-atelier/` et leur copie publiée. La licence complète est aussi intégrée aux fontes. La Manrope originale reste intacte. Le build normal utilise les binaires fournis ; une reconstruction optionnelle requiert `python -m pip install fonttools`, puis `python scripts/build-lustre-font.py`.

Les notices des polices figurent dans `dist/assets/fonts/NOTICE.txt`. Les licences de React, React DOM, Scheduler, Framer Motion, Motion DOM et Motion Utils (MIT), et de tslib (0BSD), sont regroupées avec leurs versions dans `dist/assets/third-party-licenses.txt`. Les bundles conservent leurs mentions légales. esbuild intervient uniquement pendant la compilation.

Les œuvres, photographies, textes et médias conservent les droits de leurs titulaires. La mise à disposition du code dans ce dépôt n’accorde aucune autorisation supplémentaire de reproduire ou réutiliser les œuvres et médias. Aucune licence libre globale n’est ajoutée au projet.

## Vérifications disponibles

- `npm run test:guide` : 32 contrôles du corpus et du dialogue, couvrant les 40 œuvres, la biographie, les parcours et les réponses aux informations inconnues.
- `npm run test:mobile` : 7 contrôles du stockage des favoris, y compris stockage refusé ou corrompu et annulation d’une suppression.
- `npm run test:pages` : contrôle des 57 sorties HTML, de leurs liens et ancres, des médias, des données, du manifeste et de la désindexation ; réponses du guide avec le préfixe réel ; exécution des bundles de transitions et de validation des images sous ce préfixe.

Ces contrôles sont statiques et fonctionnels sans navigateur. Ils ne remplacent pas un essai de lecture vidéo, de partage ou d’installation sur des téléphones physiques. Les contrôles visuels historiques sont consignés dans les fichiers de recherche ; la disponibilité publique doit être vérifiée après le déploiement GitHub Pages.
