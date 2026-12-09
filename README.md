# Mochi : mon assistant perso avec sa mascotte

Une app installable (téléphone + PC) avec une mascotte qui change d'expression selon ses réponses, branchée sur Claude et sur tes notes.

```
docs/           La PWA (publiée gratuitement avec GitHub Pages)
  mascotte/     Une image par émotion (à remplacer par les tiennes)
  config.js     Nom, extension des images, vitesse du texte…
worker/         Le backend Cloudflare : garde ta clé API, lit tes notes, appelle Claude
  personnalite.md   Le caractère de ta mascotte (modifiable à volonté)
notes-exemple/  Modèles de notes (à copier dans TON dépôt privé, voir étape 4)
```

## Comment ça marche

1. Tu écris dans la PWA. Elle envoie la conversation au worker avec ton jeton d'accès.
2. Le worker (qui seul connaît ta clé API) ajoute la personnalité et tes notes, puis appelle Claude.
3. Claude répond en JSON : `{ "emotion": "content", "texte": "..." }`.
4. La PWA affiche l'image `mascotte/content.svg`, anime la bouche pendant que le texte s'écrit, et peut lire la réponse à voix haute.

## Mise en route

### 1. Déployer le worker

Prérequis : un compte [Cloudflare](https://dash.cloudflare.com/sign-up) gratuit, Node.js, et une clé API sur [console.anthropic.com](https://console.anthropic.com).

```bash
cd worker
# Ouvre wrangler.toml et remplace TON-PSEUDO (ALLOWED_ORIGIN et NOTES_REPO)
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY   # ta clé API
npx wrangler secret put APP_TOKEN           # un long mot de passe aléatoire, ex. : openssl rand -hex 24
npx wrangler deploy
```

Wrangler affiche l'adresse du worker (`https://mascotte-assistant.xxx.workers.dev`). Garde-la.

### 2. Publier la PWA

1. Mets ce dépôt sur GitHub.
2. **Settings → Pages → Deploy from a branch**, branche `main`, dossier **`/docs`**.
3. Ouvre l'adresse `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/`.
4. Dans l'app, la fenêtre de réglages s'ouvre : colle l'adresse du worker et ton `APP_TOKEN`.

### 3. L'installer

- **Android (Chrome)** : menu ⋮ → « Installer l'application ».
- **iPhone (Safari)** : Partager → « Sur l'écran d'accueil ».
- **PC (Chrome/Edge)** : icône d'installation dans la barre d'adresse.

### 4. Connecter tes notes (optionnel mais c'est là que ça devient perso)

> ⚠️ GitHub Pages gratuit exige un dépôt **public**. Ne mets donc **jamais** tes notes dans ce dépôt : crée un **second dépôt privé** (ex. `mes-notes`).

1. Crée le dépôt privé `mes-notes`, avec un dossier `notes/` (copie-y les fichiers de `notes-exemple/`).
2. Crée un [token GitHub à granularité fine](https://github.com/settings/personal-access-tokens/new) limité à ce seul dépôt, avec la permission **Contents : Read and write**.
3. `npx wrangler secret put GITHUB_TOKEN` et colle-le.

Le worker lit alors tous les `.md` et `.txt` de `notes/` (jusqu'à ~40 000 caractères). Quand tu lui confies quelque chose à retenir, il l'ajoute lui-même dans `notes/memoire.md`.

## Mettre les images de ta mascotte

Dépose dans `docs/mascotte/` un fichier par émotion, avec ces noms exacts :

`neutre` · `content` · `reflechit` · `surpris` · `desole` · `parle` (bouche ouverte, utilisée pendant que le texte s'écrit)

Si tes images sont en PNG ou WebP, change `ext` dans `docs/config.js`. Les images actuelles sont des placeholders : il suffit de les écraser.

Pour ajouter une émotion : ajoute-la dans `emotions` (`docs/config.js`) et dans `EMOTIONS` (`worker/index.js`), puis décris quand l'utiliser dans `personnalite.md`.

## Tester en local

```bash
cd worker && cp .dev.vars.example .dev.vars   # remplis les valeurs
npx wrangler dev                              # worker sur http://localhost:8787
```
Dans un autre terminal : `python3 -m http.server -d docs 8080`, puis ouvre `http://localhost:8080` et mets `http://localhost:8787` comme adresse du worker. (En local, laisse `ALLOWED_ORIGIN` vide ou mets `http://localhost:8080`.)

## Sécurité

- La clé API ne quitte jamais le worker. Le jeton d'accès (`APP_TOKEN`) est stocké sur chaque appareil : choisis-en un long et aléatoire, et change-le avec `wrangler secret put APP_TOKEN` s'il fuite.
- Le contenu des notes est traité comme des données, pas comme des instructions.
- Commence avec peu de notes, n'y mets pas de mots de passe, et élargis les sources quand tu es à l'aise.

## Pour aller plus loin

- **Agenda / mails** : ajouter des appels à l'API Google Calendar ou Gmail dans `worker/index.js`, à côté de `chargerNotes`.
- **Notifications, widget de bureau, voix en continu** : à ajouter par-dessus la même base.
