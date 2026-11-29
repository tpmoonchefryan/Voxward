> Remarque : la [version anglaise](./README.md) fait foi · `synced-to: 161bb8a43779e9bcc64b0f8db59d51800e86c390406dd2d84c6284d0961bf0e4`

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/voxward-icon-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/voxward-icon.svg">
  <img alt="VoxWard" src="./docs/assets/voxward-icon.svg" width="88" height="88">
</picture>

# VoxWard

Intergiciel auto-hébergé de modération de chat et danmaku en direct, notation de confiance par chaîne et traduction de Super Chats pour les diffusions VTuber multilingues.

[English](./README.md) · [简体中文](./README.zh-CN.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md) · **Français**

[![release](https://img.shields.io/badge/release-rc0.1.2-orange?style=flat-square)](https://github.com/tpmoonchefryan/Voxward/releases/tag/rc0.1.2)
[![live-sandbox](https://img.shields.io/badge/Live%20Demo-Bac%20%C3%A0%20sable%20en%20ligne-f58a33?style=flat-square)](https://voxward.tcrn-platform.com/sandbox)
[![license](https://img.shields.io/badge/license-Apache--2.0-lightgrey?style=flat-square)](./LICENSE)
[![kiroween](https://img.shields.io/badge/Kiroween%202026-Frankenstein-6f42c1?style=flat-square)](./docs/KIROWEEN.md)
[![discussions](https://img.shields.io/badge/Discussions-Pilotes%20Streamers-0b6b65?style=flat-square)](https://github.com/tpmoonchefryan/Voxward/discussions)

[Aperçus](#aperçu-de-linterface) · [Démarrage Jury](#démarrage-rapide-jury-kiroween-2026) · [Architecture](#architecture-frankenstein) · [Auto-hébergement](#déploiement-auto-hébergé) · [Feuille de route](#feuille-de-route-vers-la-v10) · [Documentation](#index-de-la-documentation)

</div>

> [!NOTE]
> Développé par **tpmoonchefryan** sous licence **Apache-2.0** pour **Kiroween 2026 (Catégorie Frankenstein)**. L'interface démarre par défaut en **thème Halloween + anglais (`en`)** avec bascule dynamique en **5 langues** (`English`, `简体中文`, `日本語`, `한국어`, `Français`).

> [!IMPORTANT]
> **Avis de pré-version** : cette version (`rc0.1.2`) est une **pré-version** qui n'a **pas encore été testée en conditions réelles de diffusion en production**. Si vous êtes streamer ou équipe VTuber intéressé(e) par une utilisation réelle, contactez directement le mainteneur via [**GitHub Discussions**](https://github.com/tpmoonchefryan/Voxward/discussions) — les retours d'usage guideront la livraison d'une version validée en production.

---

## Pourquoi VoxWard

Les diffusions VTuber multilingues combinent un chat rapide et bruyant avec des messages payants (Super Chats) critiques. Les solutions courantes obligent à choisir entre de simples listes noires par mots-clés ou des bots CRM lourds.

VoxWard sépare proprement les responsabilités dans un intergiciel auto-hébergé :

- **Voie rapide déterministe** : correspondance exacte, sous-chaîne, normalisation, indices phonétiques multilingues et regex bornées combinés à un grand livre de score par chaîne en SQLite WAL.
- **Escalade IA isolée** : les messages ambigus et Super Chats sont envoyés à des tâches IA isolées avec identifiants temporaires (`item-*`) et validation JSON stricte — sans jamais exposer les jetons OAuth ni les identifiants utilisateurs stables aux prompts.
- **Sorties en lecture seule** : le dock épuré (`/dock/:channelId`) et la scène OBS transparente (`/overlay/:channelId#cred=vwo_...`) reçoivent uniquement des trames `ALLOW` / `WARD_BLOCKED`, sans scores internes ni contrôles de modération.

---

## Aperçu de l'interface

![Bureau de modération du bac à sable interactif VoxWard](./docs/assets/preview-sandbox-desk.png)

*Bureau de modération du bac à sable interactif en thème Halloween + anglais par défaut : simulateur de flux en direct, file d'attente scindée, barre de Super Chats épinglés avec compte à rebours et cartes bilingues.*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/preview-login-halloween.png" alt="Écran de connexion Halloween VoxWard">
      <br>
      <sub><b>Connexion par défaut (<code>/login</code>)</b> · Thème Halloween + sélecteur 5 langues</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/preview-sandbox-stage.png" alt="Aperçu Scène OBS VoxWard">
      <br>
      <sub><b>Scène OBS en lecture seule</b> · Flux danmaku multilingue &amp; Super Chats</sub>
    </td>
  </tr>
</table>

---

## Démarrage rapide Jury Kiroween 2026

> **Bac à sable en ligne (sans installation)** : ouvrez directement **[https://voxward.tcrn-platform.com/sandbox](https://voxward.tcrn-platform.com/sandbox)** dans votre navigateur (aucune connexion, clé YouTube ou clé LLM requise).

- **Prérequis d'exécution** : `Node.js >= 24`, `pnpm 12.18` (aucune base de données externe requise — SQLite WAL embarqué).
- **Pile technique** : TypeScript, Fastify 5, React 19, Vite, Drizzle ORM + `better-sqlite3`, WebSocket (`ws`), `@tcrn/ui-react@4.2.0`, Docker & k3s (`local-path` + Traefik).

Vous pouvez également lancer le même bac à sable synthétique localement (il échoue en sécurité / fail-closed si des secrets de production sont détectés) :

```bash
pnpm install --frozen-lockfile
pnpm build
node deploy/sandbox/start-sandbox.mjs
```

Ouvrez ensuite **`http://127.0.0.1:3100/sandbox`** dans votre navigateur :

1. Démarre en **Halloween + anglais (`en`)** ; le menu utilisateur en haut à droite permet de changer instantanément entre **5 langues** et **3 thèmes** (`halloween`, `light`, `dark`).
2. Observez le **Simulateur de flux en direct** isolé par session visiteur injecter des messages multilingues et Super Chats dans le pipeline réel du backend, guidé par la **liste de couverture en 10 étapes**.
3. Basculez entre **`Streamer View`**, **`Moderator View`**, **`Data Auditor`** et **`Stage Visitor`** pour tester modération et restauration d'instantanés, **Message Anatomy Lab**, **scène OBS et protocole `vw-output.v1` / `blivechat`**, **journaux de corrélation**, **injection de pannes IA et frontière `item-*`**, **conformité des données en 2 phases** et **CSV / RBAC tri-état**.

Pour héberger votre propre démo jury en ligne sur k3s, appliquez le recouvrement sans état [`deploy/k3s/sandbox/`](./deploy/k3s/sandbox/) (voir [`deploy/k3s/README.md`](./deploy/k3s/README.md)).

Voir le guide dédié : [Kiroween 2026 Submission Guide](./docs/KIROWEEN.md).

---

## Architecture Frankenstein

```mermaid
flowchart LR
    YT["YouTube Live Chat v3 / Flux synthétique"] --> IN["Ingestion et déduplication"]
    IN --> BASE["Règles déterministes (Exact / Contient / Normalisé / Regex bornée)"]
    BASE -->|Bloqué| STORE["SQLite WAL & File de révision"]
    BASE -->|Accepté| ROUTE{"Seuil de score / Exception / SC payant"}
    ROUTE -->|Autorisation rapide| OUT["Port de sortie lecture seule (output-native-v1)"]
    ROUTE -->|Classification / Traduction IA| AI["Adaptateur IA isolé (Synthetic / Kiro CLI / OpenAI / Anthropic)"]
    AI -->|JSON validé uniquement| STORE
    STORE -->|DELIVER / WARD_BLOCKED| OUT
    UI["Console Web multi-opérateurs"] <-->|Session + CSRF + RBAC| STORE
    OUT -->|WS / SSE lecture seule| DOCK["Pure Danmaku Dock & Scène OBS transparente"]
```

---

## Fonctionnalités principales

| Domaine | Points clés | Emplacements |
| --- | --- | --- |
| **Interface 5 langues & thèmes** | Thème `halloween` + `en` par défaut ; balise `zh-Hans` et formateurs strictement typés en 5 langues | [`apps/web/src/i18n/`](./apps/web/src/i18n/), [`VoxWardShell.tsx`](./apps/web/src/shell/VoxWardShell.tsx) |
| **Modération en direct** | Vue scindée, verdicts groupés, promotion de mots-clés candidats, réévaluation et traductions SC multilingues | [`ModerationPage.tsx`](./apps/web/src/pages/moderation/ModerationPage.tsx) |
| **Dock pur & Overlay OBS** | Flux avec paiements `ScPayment` (`/dock/:channelId`) et scène OBS `/overlay/:channelId` isolée par type (`OBS_OVERLAY`/`BLIVECHAT`) | [`DockPage.tsx`](./apps/web/src/pages/dock/DockPage.tsx), [`Stage.tsx`](./apps/web/src/pages/overlay/Stage.tsx), [`output-native-v1.en.md`](./docs/protocol/output-native-v1.en.md) |
| **Listes & Import CSV** | `rule_terms` scopé par langue + rollback de snapshot, catégories ajout seul, import CSV RFC-4180 multi-encodage/séparateur | [`AdminPage.tsx`](./apps/web/src/pages/admin/AdminPage.tsx), [`term-csv.ts`](./apps/server/src/auth/term-csv.ts) |
| **RBAC tri-état & Journaux** | Synthèse `Deny > Grant > Not Set`, `change_logs` structurés (`summary_code`) et isolation `<bdi>` des textes non fiables | [`UsersPage.tsx`](./apps/web/src/pages/users/UsersPage.tsx), [`LogViewer.tsx`](./apps/web/src/pages/logs/LogViewer.tsx) |
| **Conformité & Suppression** | Recherche par sujet, enregistrement `DELETE_DATA_ONLY` / `DELETE_AND_EXCEPT`, vérification et exécution asynchrone | [`DataPanel.tsx`](./apps/web/src/pages/data/DataPanel.tsx) |

---

## Built with Kiro

Ce dépôt conserve ses artefacts de développement Kiro :

- **Règles Steering** : [`.kiro/steering/`](./.kiro/steering/)
- **Spécifications et preuves d'acceptation** : [`.kiro/specs/`](./.kiro/specs/)
- **Skill local et harnais** : [`.kiro/skills/mana-orchestrate/`](./.kiro/skills/mana-orchestrate/), [`.kiro/README.md`](./.kiro/README.md)

## Structure du dépôt

```text
Voxward/
├── apps/server/        # Serveur Fastify 5 REST/WS, SQLite WAL & adaptateurs IA
├── apps/web/           # Console React 19 + Vite, Pure Dock & overlay OBS
├── packages/contracts/ # Verdicts partagés, états de tâches & schémas protocole
├── deploy/             # Bac à sable sans secrets, manifestes k3s & modèles Linux
├── docs/               # Guides de déploiement, OBS/YouTube, traductions & médias
└── .kiro/              # Règles Steering, spécifications et configuration harnais
```

---

## Déploiement auto-hébergé

Le déploiement en production cible un serveur Linux derrière un proxy inverse HTTPS (ex. Caddy) sur interface locale (`127.0.0.1:3000`) ou un cluster **k3s** mono-nœud via le [`Dockerfile`](./Dockerfile) multi-étapes et les manifestes Kustomize [`deploy/k3s/`](./deploy/k3s/) (`replicas: 1` + `Recreate` + volume `local-path` RWO pour SQLite WAL, `enableServiceLinks: false`, Traefik HTTPS/WSS, cookies `HttpOnly; Secure; SameSite=Strict` et amorçage unique du propriétaire).

- Modèles Linux systemd & proxy inverse : [`deploy/server/README.md`](./deploy/server/README.md)
- Conteneur & manifestes k3s (`/sandbox` + production) : [`deploy/k3s/README.md`](./deploy/k3s/README.md)
- Guide de déploiement complet : [`docs/deployment/remote-deploy.md`](./docs/deployment/remote-deploy.md)
- Configuration OBS & YouTube : [`docs/obs/setup.en.md`](./docs/obs/setup.en.md) ([zh-CN](./docs/obs/setup.md)), [`docs/deployment/youtube-credentials.en.md`](./docs/deployment/youtube-credentials.en.md) ([zh-CN](./docs/deployment/youtube-credentials.md))

### Vérifications et limites externes

Pour `rc0.1.2` : `pnpm check:deps`, `pnpm check:ds`, `pnpm typecheck`, `pnpm build`, `node scripts/deploy-check.mjs --env-file deploy/server/server.env.example`, `node scripts/verify-provenance.mjs`, `pnpm test -- --run` (202 fichiers / 2 084 tests) et tests Playwright E2E ont tous réussi.

Déploiement conteneurisé vérifié en direct : le [`Dockerfile`](./Dockerfile) multi-étapes compile avec succès sur Cloud Build et la configuration k3s `/sandbox` est en ligne et vérifiée en HTTPS + Playwright E2E sur **[https://voxward.tcrn-platform.com/sandbox](https://voxward.tcrn-platform.com/sandbox)**.

Éléments hors périmètre de vérification synthétique (voir [`docs/deployment/troubleshooting-and-quotas.md`](./docs/deployment/troubleshooting-and-quotas.md) et [`deploy/kiro-runtime/README.md`](./deploy/kiro-runtime/README.md)) :

- Exécution réelle de `kiro-cli` sous compte Linux dédié (`VW-S029-KIRO-REAL`) et mesures de latence/coût réelles (`VOXWARD-SUB-050`).
- Vérification OAuth Google Cloud et confirmation des quotas/règles YouTube pour le scoring par chaîne auprès de la plateforme.
- La configuration k3s de production auto-hébergée ([`deploy/k3s/production/`](./deploy/k3s/production/), incluant le volume `local-path` RWO et l'amorçage unique) est validée statiquement (YAML et invariants) et doit être vérifiée sur votre cluster cible.

## Feuille de route vers la v1.0

1. **Diffusions YouTube réelles & OAuth** : finaliser la vérification OAuth Google Cloud côté opérateur et tester l'ingestion continue sous quotas de production.
2. **Benchmarks IA en conditions réelles** : mesurer la latence et le coût de bout en bout avec `kiro-cli` isolé (`VW-S029-KIRO-REAL`) et des fournisseurs LLM hébergés (`VOXWARD-SUB-050`).
3. **Pilotes streamers & durcissement** : collaborer avec les premiers créateurs via [**GitHub Discussions**](https://github.com/tpmoonchefryan/Voxward/discussions) afin de valider la fiabilité en direct et publier une v1.0 vérifiée en production.

---

## Index de la documentation

| Document | Portée | Langues |
| --- | --- | --- |
| [`docs/KIROWEEN.md`](./docs/KIROWEEN.md) | Dossier Kiroween 2026 Frankenstein et intégration Kiro | English |
| [`docs/multilingual.md`](./docs/multilingual.md) | Balises BCP 47, traduction SC v2, import CSV & i18n typé | English |
| [`docs/protocol/output-native-v1.en.md`](./docs/protocol/output-native-v1.en.md) | Protocole WebSocket de sortie lecture seule (`vw-output.v1`) | [EN](./docs/protocol/output-native-v1.en.md) · [zh-CN](./docs/protocol/output-native-v1.md) |
| [`docs/obs/setup.en.md`](./docs/obs/setup.en.md) | Guide OBS Browser Source (`#cred`) & Custom Dock | [EN](./docs/obs/setup.en.md) · [zh-CN](./docs/obs/setup.md) |
| [`docs/deployment/youtube-credentials.en.md`](./docs/deployment/youtube-credentials.en.md) | Portées OAuth YouTube API, URI de redirection & quotas | [EN](./docs/deployment/youtube-credentials.en.md) · [zh-CN](./docs/deployment/youtube-credentials.md) / [Troubleshooting (EN)](./docs/deployment/troubleshooting-and-quotas.en.md) |
| [`docs/integrations/support-matrix.en.md`](./docs/integrations/support-matrix.en.md) | Matrice de support et limites de boucle locale | [EN](./docs/integrations/support-matrix.en.md) · [zh-CN](./docs/integrations/support-matrix.md) |
| [`SECURITY.md`](./SECURITY.md) | Versions supportées, signalement privé des failles et frontières de confiance | [EN](./SECURITY.md) · [zh-CN](./docs/i18n/zh-CN/SECURITY.md) · [JA](./docs/i18n/ja/SECURITY.md) · [KO](./docs/i18n/ko/SECURITY.md) · [FR](./docs/i18n/fr/SECURITY.md) |
| [`PRIVACY.md`](./PRIVACY.md) | Flux de données auto-hébergés, minimisation IA et copies externes | [EN](./PRIVACY.md) · [zh-CN](./docs/i18n/zh-CN/PRIVACY.md) · [JA](./docs/i18n/ja/PRIVACY.md) · [KO](./docs/i18n/ko/PRIVACY.md) · [FR](./docs/i18n/fr/PRIVACY.md) |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | Prérequis, portes de validation et synchronisation multilingue | [EN](./CONTRIBUTING.md) · [zh-CN](./docs/i18n/zh-CN/CONTRIBUTING.md) · [JA](./docs/i18n/ja/CONTRIBUTING.md) · [KO](./docs/i18n/ko/CONTRIBUTING.md) · [FR](./docs/i18n/fr/CONTRIBUTING.md) |
| [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) | Code de conduite et signalement confidentiel | [EN](./CODE_OF_CONDUCT.md) · [zh-CN](./docs/i18n/zh-CN/CODE_OF_CONDUCT.md) · [JA](./docs/i18n/ja/CODE_OF_CONDUCT.md) · [KO](./docs/i18n/ko/CODE_OF_CONDUCT.md) · [FR](./docs/i18n/fr/CODE_OF_CONDUCT.md) |
| [`CHANGELOG.md`](./CHANGELOG.md) | Historique des versions (`rc0.1.2`) | English |
| [`deploy/k3s/README.md`](./deploy/k3s/README.md) | Build conteneur k3s, manifestes `/sandbox` en ligne et production auto-hébergée | English |
| [`LICENSE`](./LICENSE) & [`NOTICE`](./NOTICE) | Licence Apache-2.0 et mentions tierces (incluant polices SIL OFL 1.1) | English (authoritative) |
