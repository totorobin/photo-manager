# Photo Manager

Application de bureau et mobile (Windows, Linux, Android) pour gérer des albums de photos
directement sur un serveur **FTP** : création d'albums, édition de leurs informations,
import de photos avec redimensionnement, compression et suppression.

Le projet est construit avec **Tauri 2** (backend Rust), **Vue 3**, **Pinia** et **Vite**.

## Fonctionnalités

- Gestion de plusieurs serveurs FTP enregistrés, avec reconnexion automatique au démarrage.
- Navigation dans les albums et sous-albums (arborescence de dossiers).
- Création d'albums (dossier + fichier `_info.md`).
- Édition des informations d'un album : titre, date, auteur, lieu, photo de couverture.
- Import de photos par glisser-déposer ou sélection, avec file d'attente et redimensionnement
  (dimensions max 2560 px, conversion en WebP ou JPEG, ou envoi sans traitement ; EXIF conservé).
- Visualisation en plein écran (lightbox), compression et suppression des photos.

## Démarrage rapide

### Prérequis

- [Node.js](https://nodejs.org/) 22 et [pnpm](https://pnpm.io/) 9.12
- [Rust](https://rustup.rs/) (toolchain stable)
- Les dépendances système de Tauri pour votre OS (sous Ubuntu : `libwebkit2gtk-4.1-dev`,
  `libappindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `patchelf`)
- Pour Android : Android SDK, NDK et Java 17
- Pour les tests desktop : Docker, [tauri-driver](https://v2.tauri.app/develop/tests/webdriver/)
  (`cargo install tauri-driver`) et, sous Linux, `webkit2gtk-driver` et `xvfb`

### Installation et lancement

```bash
pnpm install       # installe les dépendances du workspace (frontend, tests)
pnpm dev           # lance l'application desktop en mode développement (pnpm tauri dev)
```

### Construction

```bash
pnpm build                 # binaires desktop (dossier src-tauri/target/release/bundle)
pnpm build:android         # APK Android
pnpm build:android:debug   # APK Android en mode debug
```

### Tests et vérifications

```bash
pnpm typecheck                # vérification TypeScript du frontend
pnpm --filter @photo-manager/frontend run lint   # ESLint (TypeScript + Vue)

pnpm test:unit                # Vitest : stores et utilitaires
pnpm test:e2e                 # Playwright + Gherkin, Tauri mocké dans le navigateur

pnpm ftp:up                   # serveur FTP de test (ProFTPD dans Docker, port 2121)
pnpm test:desktop             # WebdriverIO : application Tauri réelle + FTP réel
pnpm ftp:down
```

Les tests `test:e2e` utilisent Chrome installé (`PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e`) ou le
navigateur fourni par Playwright (`pnpm --filter @photo-manager/frontend exec playwright install chromium`).

## Intégration continue

Le workflow `.github/workflows/tests.yml` s'exécute à chaque push et à chaque pull request :

| Job | Contenu |
|---|---|
| `unit` | typecheck, lint, tests Vitest |
| `e2e` | Playwright (Tauri mocké, Chromium) |
| `desktop` | WebdriverIO sur le binaire Tauri, avec le serveur FTP de test (Docker) |
| `android-smoke` | **Manuel uniquement** (onglet Actions, « Run workflow ») : APK debug sur émulateur Android, Appium, smoke test |

### Rapports

- **Par test** : chaque job publie ses résultats en check GitHub (onglet *Checks* du run et de la PR).
- **Couverture** : résumé dans la page du run (frontend : Vitest ; Rust : `cargo llvm-cov`). Le job `rust` échoue sous 10 % de lignes (`--fail-under-lines` dans `tests.yml`).
- **Rapports HTML** : Playwright (captures, traces) et couverture frontend sont disponibles en artefacts du run.
- **Couverture globale** : le job `coverage` fusionne la couverture unitaire, E2E (instrumentation Istanbul) et Rust, et calcule un pourcentage global de lignes. Il échoue sous **60 %** de lignes (seuil fixé dans `tests.yml`, job `coverage`). Le rapport fusionné (HTML, LCOV) est en artefact `coverage-global`.
- **En local** : `E2E_COVERAGE=1 pnpm test:e2e` puis `pnpm test:unit`, puis `node frontend/scripts/coverage-merge.mjs --out coverage-all --unit frontend/coverage/coverage-final.json --e2e frontend/coverage-e2e/raw`.

## Documentation

La documentation complète d'utilisation (connexion, organisation des albums, import, dépannage,
bonnes pratiques) se trouve dans **[docs/GUIDE_UTILISATEUR.md](docs/GUIDE_UTILISATEUR.md)**.

## Structure du projet

```
photo-manager/
├── src-tauri/       Backend Rust : commandes Tauri, client FTP, pool de connexions
├── frontend/        Interface Vue 3 + tests
│   ├── src/tests/   Tests unitaires Vitest (stores, utilitaires)
│   ├── e2e/         Scénarios Gherkin + Playwright, Tauri mocké (mocks IPC)
│   └── e2e-desktop/ Scénarios Gherkin + WebdriverIO, application Tauri réelle
├── docker/          Serveur FTP de test (ProFTPD, proche de la production OVH)
├── docs/            Documentation d'utilisation
└── .github/         Pipeline CI (builds Windows, Linux, Android)
```

> **Note** : l'interface communique avec le backend **Rust** via les commandes Tauri
> (`invoke`) : il n'y a pas de serveur HTTP à lancer.

## Licence

Projet privé (`"private": true`). Aucune licence n'est définie à ce jour.
