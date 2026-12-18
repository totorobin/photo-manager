# Guide d'utilisation — Photo Manager

Ce guide explique comment installer, configurer et utiliser Photo Manager pour gérer vos albums
de photos sur un serveur FTP.

## Sommaire

1. [Présentation](#1-présentation)
2. [Installation et lancement](#2-installation-et-lancement)
3. [Connexion à un serveur FTP](#3-connexion-à-un-serveur-ftp)
4. [Organisation des albums sur le serveur](#4-organisation-des-albums-sur-le-serveur)
5. [Parcourir les albums](#5-parcourir-les-albums)
6. [Créer un album](#6-créer-un-album)
7. [Modifier les informations d'un album](#7-modifier-les-informations-dun-album)
8. [Importer des photos](#8-importer-des-photos)
9. [Options de redimensionnement](#9-options-de-redimensionnement)
10. [Gérer les photos existantes](#10-gérer-les-photos-existantes)
11. [Dépannage](#11-dépannage)
12. [Sécurité et bonnes pratiques](#12-sécurité-et-bonnes-pratiques)
13. [Pour les développeurs](#13-pour-les-développeurs)
14. [Limitations connues](#14-limitations-connues)

---

## 1. Présentation

Photo Manager ne stocke aucune photo localement : tout est lu et écrit directement sur un
**serveur FTP**. L'application organise les photos en **dossiers** (les albums) et enregistre
les informations de chaque album dans un petit fichier texte `_info.md` placé dans le dossier.

Fonctions principales :

| Fonction | Description |
|---|---|
| Serveurs | Enregistrer plusieurs serveurs FTP et basculer de l'un à l'autre |
| Albums | Parcourir, créer des albums et des sous-albums |
| Informations | Modifier le titre, la date, l'auteur, le lieu et la photo de couverture |
| Import | Envoyer des photos par lot, avec redimensionnement et file d'attente |
| Photos | Agrandir, compresser ou supprimer une photo |

Plateformes : Windows, Linux (AppImage, deb, rpm) et Android (APK).

---

## 2. Installation et lancement

### 2.1 Prérequis

- Node.js 22 et pnpm 9.12
- Rust (toolchain stable), via [rustup](https://rustup.rs/)
- Dépendances système Tauri. Sous Ubuntu 22.04 :

  ```bash
  sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev \
    libxdo-dev patchelf file
  ```

- Pour Android : Android SDK, NDK `27.0.11902837` et Java 17.

### 2.2 Installer les dépendances

À la racine du projet :

```bash
pnpm install
```

### 2.3 Lancer en mode développement

```bash
pnpm dev
```

Cette commande lance `pnpm tauri dev` : Vite démarre sur `http://localhost:5173` (port fixe) puis
la fenêtre Tauri s'ouvre (1280 × 800, redimensionnable).

### 2.4 Construire l'application

| Cible | Commande | Résultat |
|---|---|---|
| Desktop (Windows / Linux) | `pnpm build` | Installeurs dans `src-tauri/target/release/bundle/` |
| Android (APK signé) | `pnpm build:android` | APK généré par Tauri |
| Android (debug) | `pnpm build:android:debug` | APK debug |

La CI GitHub (`.github/workflows/build.yml`) produit ces artefacts automatiquement. Sur un tag
`v*`, un brouillon de release GitHub est créé avec tous les binaires.

> **Signature Android** : sans les secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS` et
> `ANDROID_KEY_PASSWORD`, la CI signe avec une clé jetable. L'APK s'installe, mais chaque build a
> une signature différente : il faut désinstaller la version précédente avant de mettre à jour.

---

## 3. Connexion à un serveur FTP

Au premier lancement, l'écran **FTP servers** s'affiche (ou directement le formulaire **New FTP
server** si aucun serveur n'est enregistré).

### 3.1 Renseigner un serveur

| Champ | Obligatoire | Exemple | Remarque |
|---|---|---|---|
| Name | Non | `Photos maison` | Nom affiché dans la liste. Par défaut : `utilisateur@hôte` |
| Host | Oui | `ftp.exemple.fr` | Nom d'hôte ou adresse IP |
| Port | Non | `21` | Port FTP par défaut |
| User | Oui | `www-data` | Identifiant FTP |
| Password | Oui | | Mot de passe FTP (voir [section 12](#12-sécurité-et-bonnes-pratiques)) |
| Root path | Oui | `/var/www/html/photos` | Dossier racine qui contient les albums |

### 3.2 Boutons du formulaire

- **Connect** : teste la connexion, enregistre le serveur **si elle réussit**, puis ouvre la liste
  des albums.
- **Save** : enregistre le serveur **sans le connecter** (utile pour préparer plusieurs serveurs).
- **Cancel** : revient à la liste (disponible seulement si un serveur existe déjà).

En cas d'échec, le message d'erreur s'affiche au-dessus du formulaire, par exemple
`FTP connection failed: …`, et vous restez sur la page.

### 3.3 Gérer les serveurs

L'écran **FTP servers** liste les serveurs enregistrés, du plus récemment utilisé au moins récent.
Pour chacun :

- **Connect** / **Disconnect** : ouvre ou ferme la connexion. Le serveur actif porte le badge
  *Connected*.
- ✎ **Edit** : modifie les paramètres.
- 🗑 **Delete** : supprime le serveur enregistré (après confirmation). Si c'est le serveur actif,
  la connexion est fermée.

Le bouton **+ Add server** ouvre un nouveau formulaire.

### 3.4 Menu de statut (en-tête)

Le badge en haut à droite indique l'état courant : *Connecting…*, *Connected — nom du serveur*
ou *Disconnected*. Cliquer dessus ouvre un menu :

- **Switch server** : bascule vers un autre serveur enregistré (les données affichées sont
  rechargées).
- **Manage servers…** : ouvre la liste des serveurs.
- **Disconnect** : ferme la connexion et revient à l'écran de connexion.

### 3.5 Reconnexion automatique

Au lancement, l'application tente de reconnecter le **dernier serveur utilisé**. Cette tentative
n'a lieu qu'une fois par session. Une déconnexion volontaire (*Disconnect*) désactive cette
reconnexion pour le lancement suivant.

Toutes les pages (sauf la page de connexion) exigent une connexion active : sans connexion, vous
êtes redirigé vers l'écran de connexion.

---

## 4. Organisation des albums sur le serveur

### 4.1 Arborescence

Chaque **album** est un dossier situé sous le *Root path*. Un sous-dossier est un **sous-album**,
à n'importe quelle profondeur. L'identifiant d'un album est son chemin relatif à la racine :

```
/var/www/html/photos/            ← Root path
├── vacances_2024/               ← album "vacances_2024"
│   ├── _info.md
│   ├── IMG_0001.jpg
│   ├── couverture.jpg
│   ├── thumbs/                  ← miniatures (optionnel)
│   │   ├── IMG_0001.jpg
│   │   └── couverture.jpg
│   └── plage/                   ← sous-album "vacances_2024/plage"
│       ├── _info.md
│       └── DSC_0042.jpg
└── mariage/
    └── _info.md
```

Règles :

- Le dossier **`thumbs`** est réservé aux miniatures : il n'apparaît jamais comme album.
- Seuls les fichiers d'image sont listés comme photos : `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`,
  `.bmp`, `.svg` (insensible à la casse).
- Les noms de dossiers doivent être sans espaces lorsque vous les créez depuis l'application
  (voir [section 6](#6-créer-un-album)).

### 4.2 Le fichier `_info.md`

Chaque album possède un fichier `_info.md` (le fichier `info.md` est aussi lu s'il n'existe pas de
`_info.md`). Format généré par l'application :

```markdown
# Vacances 2024

- **Date** : 20 Juin 2020
- **Auteur** : Bob
- **Lieu** : Paris
- **thumbnail** : couverture.jpg

```

| Ligne | Rôle |
|---|---|
| `# Titre` | Titre affiché de l'album. Si absent, le nom du dossier est utilisé |
| `**Date**` | Texte libre |
| `**Auteur**` | Texte libre |
| `**Lieu**` | Texte libre |
| `**thumbnail**` | Photo de couverture : nom de fichier (`photo.jpg`) ou chemin relatif (`plage/DSC_0042.jpg`) |

Si `_info.md` est absent lors de l'affichage d'un album, un fichier par défaut est créé
automatiquement.

### 4.3 Photo de couverture

L'image de couverture est, dans l'ordre :

1. la photo désignée par `thumbnail` (dans l'album, ou dans un sous-album s'il s'agit d'un chemin
   relatif) ;
2. à défaut, la première photo de l'album ;
3. à défaut, la première photo d'un sous-album.

### 4.4 Miniatures

Si un dossier `thumbs/` contient une version réduite portant le **même nom** qu'une photo, cette
miniature est utilisée à l'affichage (grille, liste, sélecteur de couverture). Sinon, la photo
originale est affichée.

> Photo Manager **ne génère pas** les miniatures : elles doivent être créées par un autre outil
> (script, traitement par lot) ou manuellement. Lors de l'import, seule la photo est envoyée.

---

## 5. Parcourir les albums

L'écran d'accueil (`/`) affiche les **albums racines**, sous forme de cartes. Chaque carte montre
la couverture, le titre et les informations de l'album.

En cliquant sur un album, vous ouvrez sa page (`/album/<identifiant>`) qui comprend :

- **En-tête** : lien *← Albums*, titre de l'album et bouton **+ Upload photos**.
- **Sub-albums** : cartes des sous-albums directs (affichées au-dessus des photos).
- **Photos (n)** : grille des photos de l'album. Cliquer sur une photo l'ouvre en plein écran.
- **Album info** : panneau d'édition des informations (colonne de droite ; passe sous la grille sur
  les écrans étroits, moins de 900 px).

### 5.1 Lightbox (visionneuse)

- Flèches **‹** et **›** pour passer à la photo précédente ou suivante (les photos voisines sont
  préchargées).
- Légende : nom du fichier et position (ex. `IMG_0001.jpg (3 / 25)`).
- Fermer : bouton **✕**, clic en dehors de l'image, ou touche **Échap**.

---

## 6. Créer un album

1. Sur l'accueil, cliquez sur **+ New album**.
2. Renseignez :
   - **Folder name (no spaces)** : nom du dossier. Caractères autorisés : lettres sans accent,
     chiffres, `_` et `-` (ex. `mon_album_2024`). Champ obligatoire.
   - **Title** : titre affiché. Champ obligatoire.
   - **Parent album (optional)** : pour créer un sous-album, choisissez l'album parent. Laissez
     « None » pour un album racine.
3. Cliquez sur **Create**.

L'application crée le dossier sur le serveur et y écrit un `_info.md` avec le titre donné, puis
rafraîchit la liste.

> Si un dossier de même nom existe déjà, la création **réécrit** son `_info.md` (le titre est
> remplacé). Les photos déjà présentes ne sont pas supprimées.

Pour supprimer un album, ouvrez-le et cliquez sur **Delete album** dans son en-tête. Après
confirmation, le dossier est effacé du serveur **avec toutes ses photos, ses miniatures et ses
sous-albums**. Cette suppression est définitive.

---

## 7. Modifier les informations d'un album

Le panneau **Album info** de la page album contient :

| Champ | Usage |
|---|---|
| Title | Titre de l'album |
| Date | Texte libre (ex. `20 Juin 2020`) |
| Author | Auteur |
| Location | Lieu |
| Thumbnail | Photo de couverture (champ en lecture seule, rempli via **Choose**) |

### 7.1 Choisir la couverture

Cliquez sur **Choose** pour ouvrir le sélecteur de couverture. Il liste les photos de l'album,
groupées par dossier (l'album courant puis chaque sous-album). Cliquez sur une photo pour la
sélectionner : la fenêtre se ferme et le champ *Thumbnail* est mis à jour.

### 7.2 Enregistrer

- Une modification affiche l'indicateur **Unsaved changes**.
- **Reset** annule les modifications non enregistrées.
- **Save** écrit `_info.md` sur le serveur. Le message *Saved successfully* apparaît pendant
  3 secondes.

Le bouton **Save** est désactivé tant qu'il n'y a aucune modification.

---

## 8. Importer des photos

### 8.1 Ajouter des fichiers à la file

1. Depuis la page d'un album, cliquez sur **+ Upload photos** (ou ouvrez
   `/album/<identifiant>/upload`).
2. Glissez-déposez des images dans la zone prévue, ou cliquez dessus pour choisir des fichiers
   (sélection multiple possible).

Formats acceptés : JPEG, PNG, WebP, GIF, BMP, SVG. Les fichiers qui ne sont pas des images sont
ignorés au dépôt.

### 8.2 Préparer le lot

Une fois les fichiers sélectionnés, la page affiche :

- le nombre de fichiers sélectionnés, avec **Clear all** (vider la liste) et **Upload all** ;
- le bloc **Default resize options**, appliqué à tous les fichiers du lot (voir
  [section 9](#9-options-de-redimensionnement)) ;
- une prévisualisation par fichier, avec ses propres options de redimensionnement et un bouton
  pour le retirer du lot.

Modifier les options d'une photo dans sa prévisualisation ne modifie pas les autres.

### 8.3 Lancer l'envoi

Cliquez sur **Upload all**. Les fichiers passent dans la **file d'attente** (panneau en bas de
l'écran) et sont traités **un par un** :

1. **Redimensionnement** (dans un worker, l'interface reste fluide) ;
2. **Envoi** vers le dossier de l'album, avec une barre de progression ;
3. **Terminé** : la liste de l'album est rafraîchie.

Le panneau **Upload queue** affiche le compteur *pending*, *done* et *errors*. Pour chaque tâche,
il indique la taille d'origine et, une fois redimensionnée, la taille finale (ex. `4.2 MB → 980 KB`).

| Action | Effet |
|---|---|
| Clic sur l'en-tête du panneau | Replie ou déploie la liste |
| **Retry** (tâche en erreur) | Relance la tâche |
| ✕ (tâche terminée ou en erreur) | Retire la tâche de la liste |
| **Clear completed** | Retire toutes les tâches terminées |

Le panneau disparaît lorsque la file est vide.

> **Attention — écrasement** : si un fichier porte déjà le même nom dans l'album, il est
> **remplacé** sans demande de confirmation. Renommez vos fichiers avant l'import si vous voulez
> les conserver.

> **Attention — persistance** : la file vit en mémoire de l'interface. Si vous fermez
> l'application ou rechargez la page avant la fin, les tâches non terminées sont perdues ; vérifiez
> alors les photos déjà envoyées.

---

## 9. Options de redimensionnement

Ces options apparaissent à l'import (valeurs par défaut globales) et lors de la compression d'une
photo. Elles s'appliquent à chaque fichier **avant** l'envoi.

| Option | Valeurs | Défaut (import et compression) | Description |
|---|---|---|---|
| Format | WebP, JPEG, Sans traitement | WebP | Format de sortie (voir ci-dessous) |
| Max width (px) | 100 – 10 000 | 2560 | Largeur maximale ; l'image est réduite proportionnellement |
| Max height (px) | 100 – 10 000 | 2560 | Hauteur maximale ; même principe |
| Quality | 10 % – 100 % | 82 % | Qualité de compression (WebP ou JPEG) |

Comportement :

- Une image plus petite que les limites n'est **pas agrandie**.
- Le ratio d'origine est conservé. Une photo de 6000 × 4000 px devient 2560 × 1707 px, une photo
  verticale 4000 × 6000 px devient 1707 × 2560 px : la taille 2560 px couvre un affichage plein écran.
- Format **WebP** (recommandé) : la photo est convertie en WebP et reçoit l'extension `.webp`
  (ex. `IMG_0001.jpg` devient `IMG_0001.webp`). La réduction est faite en plusieurs étapes et une
  légère netteté compense le flou de la réduction.
- Format **JPEG** : la photo est convertie en JPEG et reçoit l'extension `.jpg`
  (ex. `IMG_0001.png` devient `IMG_0001.jpg`). Le JPEG est lu par tous les logiciels et appareils,
  mais à qualité égale le fichier est en général plus lourd qu'en WebP. La réduction et la netteté
  sont les mêmes qu'en WebP.
- Les métadonnées EXIF (date de prise de vue, appareil, réglages, et GPS s'il existe) sont
  conservées dans le WebP ou le JPEG, sauf l'orientation qui est remise à « normal » car l'image est
  déjà redressée.
- Format **Sans traitement** : le fichier est envoyé tel quel, sans conversion ni redimensionnement.
  Le nom de fichier est inchangé. Les options de taille et de qualité sont masquées.

---

## 10. Gérer les photos existantes

En survolant une photo dans la grille de l'album, deux boutons apparaissent :

- **⚡** (Compresser) : ouvre la fenêtre de compression ;
- **✕** (Delete) : supprime la photo.

Cliquer sur l'image elle-même ouvre la lightbox.

### 10.1 Supprimer une photo

Cliquez sur **✕**, puis confirmez. Le fichier est effacé du serveur et l'album est rafraîchi.

> Seule la photo est supprimée. Une éventuelle miniature `thumbs/<nom>` n'est pas effacée par
> l'application. Si la photo était la couverture de l'album, mettez à jour la couverture dans le
> panneau *Album info*.

### 10.2 Compresser une photo

Cliquez sur **⚡** pour ouvrir la fenêtre **Compresser <nom>** :

1. Un aperçu et la taille actuelle s'affichent.
2. Réglez les options de redimensionnement (valeurs par défaut : WebP, 2560 × 2560, qualité 82 %).
3. Cliquez sur **Compresser**. L'application télécharge la photo, la redimensionne, puis envoie la
   version compressée.
4. Si le nom change (passage à WebP ou JPEG, ou extension différente), l'original est supprimé.
   Sinon, la version compressée **remplace** l'original.
5. Le résultat affiche la nouvelle taille et son pourcentage par rapport à l'original.

> **Attention** : la compression est **irréversible** et ne crée pas de sauvegarde. Gardez une copie
> locale de vos originaux avant de compresser.

---

## 11. Dépannage

| Message ou symptôme | Cause probable | Solution |
|---|---|---|
| `FTP connection failed: …` | Hôte, port, réseau ou pare-feu | Vérifiez l'hôte et le port, testez l'accès depuis le même réseau |
| `FTP login failed: …` | Identifiant ou mot de passe incorrect | Corrigez les identifiants (✎ Edit) |
| `FTP chdir to root '…' failed` | *Root path* inexistant ou inaccessible | Vérifiez le chemin racine sur le serveur |
| `Not connected to FTP` | Aucune connexion active | Reconnectez-vous depuis l'écran des serveurs |
| `Album not found: …` | Dossier supprimé, renommé, ou lien ancien | Retournez à l'accueil et rafraîchissez la liste |
| Album vide ou photos absentes | Extension non reconnue, ou photos dans un autre dossier | Vérifiez l'extension et le dossier sur le serveur |
| Miniatures non affichées | Pas de dossier `thumbs/` ou nom différent | Créez les miniatures avec le même nom que les photos |
| Tâche en erreur dans la file | Réseau coupé, serveur saturé, fichier illisible | Cliquez sur **Retry** |
| Serveur FTP refuse plusieurs connexions | Hébergeur limitant les connexions simultanées | L'application en utilise au maximum 3 ; patientez puis réessayez |
| `FTP upload incomplete for …: N bytes sent, … stored` | Le serveur n'a pas reçu tout le fichier : le flux a été coupé en route, souvent par un VPN, un antivirus ou un DNS privé actif sur le téléphone | Désactivez le VPN ou le filtrage réseau sur l'appareil, puis cliquez sur **Retry** (le nouvel envoi remplace le fichier partiel si le serveur autorise l'écrasement) |

**Erreur de connexion sous Windows avec `localhost`** : l'application essaie d'abord l'IPv4, puis
l'IPv6. Si la connexion échoue, indiquez explicitement `127.0.0.1` comme hôte.

---

## 12. Sécurité et bonnes pratiques

- **Mots de passe stockés en clair** : les serveurs enregistrés (hôte, identifiant, **mot de
  passe**) sont conservés dans le stockage local de l'application (`localStorage`, clé
  `photo-manager-servers`). N'utilisez l'application que sur un poste de confiance, et préférez un
  compte FTP dédié, limité au dossier des photos.
- **FTP non chiffré** : l'application ne chiffre pas les échanges (pas de FTPS). Les identifiants et
  les photos transitent en clair sur le réseau. Utilisez un réseau de confiance ou un tunnel
  (VPN).
- **Pas de sauvegarde automatique** : la suppression, l'écrasement (import d'un nom existant) et la
  compression sont définitifs. Conservez une copie de vos photos d'origine.
- **Noms de fichiers** : évitez les caractères spéciaux et les espaces dans les noms d'albums et de
  photos pour éviter les problèmes d'affichage et d'URL.
- **Redimensionnement** : les valeurs par défaut (WebP, 2560 px, qualité 82 %) gardent une bonne
  netteté en plein écran. Utilisez **Sans traitement** pour conserver un fichier d'origine.

---

## 13. Pour les développeurs

### 13.1 Architecture

```
┌───────────────────────────┐   invoke()    ┌──────────────────────────┐   FTP   ┌─────────────┐
│ Frontend (Vue 3 / Pinia)  │ ────────────▶ │ Backend Rust (Tauri)     │ ──────▶ │ Serveur FTP │
│ frontend/src              │ ◀──────────── │ src-tauri/src            │ ◀────── │             │
└───────────────────────────┘   résultats   └──────────────────────────┘         └─────────────┘
           │
           └── Worker (OffscreenCanvas) : redimensionnement des images
```

- **Frontend** (`frontend/src`) : `views/` (pages), `components/` (interface), `stores/` (état
  Pinia : connexion, albums, éditeur d'informations, file d'attente), `api/` (appels Tauri),
  `workers/imageResize.worker.ts` (redimensionnement).
- **Backend Rust** (`src-tauri/src`) : commandes Tauri dans `commands/` (`ftp_connect`,
  `list_albums`, `create_album`, `get_info`, `save_info`, `upload_photo`, `read_photo`,
  `delete_photo`…), logique FTP dans `ftp/service.rs`, pool de connexions limité à 3 dans
  `ftp/client.rs`.

### 13.2 Tests

| Commande | Contenu |
|---|---|
| `pnpm typecheck` | Vérification TypeScript (`vue-tsc`) du frontend |
| `pnpm --filter @photo-manager/frontend run lint` | ESLint (TypeScript + Vue) |
| `pnpm test:unit` | Tests Vitest des stores (connexion, albums, file d'attente, informations) et des utilitaires |
| `pnpm test:e2e` | Scénarios Gherkin (`frontend/e2e/features`) exécutés par Playwright, Tauri mocké |
| `pnpm test:desktop` | Scénarios Gherkin (`frontend/e2e-desktop/features`) exécutés par WebdriverIO sur le binaire Tauri, avec le serveur FTP de test |

#### Tests end-to-end

- **`test:e2e`** : l'interface tourne dans Chromium, et les commandes Tauri (`invoke`) sont
  remplacées par un FTP simulé en mémoire (`frontend/e2e/support/tauri-mock.ts`). Rapide, sans Rust.
- **`test:desktop`** : `pnpm tauri build --debug --no-bundle` compile l'application, puis
  WebdriverIO la pilote via `tauri-driver`. Le FTP est réel : il faut démarrer le conteneur avant
  (`pnpm ftp:up`).

#### Serveur FTP de test

`docker/compose.yaml` démarre un serveur **ProFTPD** sur Debian stable, le logiciel le plus proche
de l'hébergement mutualisé OVH en production. Le jeu de données est recréé à chaque démarrage :

| Paramètre | Valeur |
|---|---|
| Hôte / port | `127.0.0.1` / `2121` |
| Utilisateur / mot de passe | `www-data` / `ftppass` |
| Racine | `/var/www/html/photos` |
| Albums | `demo_1` (2 photos, sous-album `voyage`), `demo_2` (vide) |
| Ports passifs | `30000` à `30009` |

Le serveur de production n'étant pas documenté publiquement, vérifiez sa bannière
(`nc <hote_prod> 21`) et adaptez `docker/ftp/Dockerfile` si nécessaire.

### 13.3 Commandes utiles

```bash
pnpm dev                          # application desktop en développement
pnpm --filter @photo-manager/frontend run dev   # frontend seul (Vite, port 5173)
pnpm --filter @photo-manager/frontend run lint  # ESLint
```

### 13.4 Ajouter une commande Tauri

1. Ajouter la fonction `#[tauri::command]` dans `src-tauri/src/commands/`.
2. L'enregistrer dans `generate_handler![…]` dans `src-tauri/src/lib.rs`.
3. Ajouter l'appel `invoke('nom_de_la_commande', { … })` dans `frontend/src/api/`.

---

## 14. Limitations connues

- **Pas de génération de miniatures** : le dossier `thumbs/` doit être alimenté par un autre outil.
- **File d'attente non persistante** : elle est gardée en mémoire et perdue au rechargement de la page.
- **Suppression partielle** : la miniature associée à une photo n'est pas supprimée avec elle.
- **Écrasement silencieux** : un import ou une compression remplace un fichier de même nom sans
  avertissement.
- **Tests desktop non vérifiés sur tous les systèmes** : `test:desktop` a été écrit sans pouvoir
  être exécuté dans l'environnement de rédaction (pas de Rust ni de `webkit2gtk-driver`). Le conteneur
  FTP n'a pas pu être construit non plus (`deb.debian.org` injoignable).
- **Dossier `tests/` résiduel** : après le déplacement des tests vers `frontend/e2e/`, il ne contient
  plus que des `node_modules` (ignorés par git) et peut être supprimé.
- **Connexion FTP non chiffrée** : voir la [section 12](#12-sécurité-et-bonnes-pratiques).
