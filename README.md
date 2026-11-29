<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/voxward-icon-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/voxward-icon.svg">
  <img alt="VoxWard" src="./docs/assets/voxward-icon.svg" width="88" height="88">
</picture>

# VoxWard

Cross-language livestream danmaku & chat moderation, channel-scoped trust scoring, and Super Chat translation middleware for VTuber broadcasts.

**English** · [简体中文](./README.zh-CN.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md) · [Français](./README.fr.md)

[![release](https://img.shields.io/badge/release-rc0.1.2-orange?style=flat-square)](https://github.com/tpmoonchefryan/Voxward/releases/tag/rc0.1.2)
[![live-sandbox](https://img.shields.io/badge/Live%20Demo-Online%20Sandbox-f58a33?style=flat-square)](https://voxward.tcrn-platform.com/sandbox)
[![license](https://img.shields.io/badge/license-Apache--2.0-lightgrey?style=flat-square)](./LICENSE)
[![kiroween](https://img.shields.io/badge/Kiroween%202026-Frankenstein-6f42c1?style=flat-square)](./docs/KIROWEEN.md)
[![discussions](https://img.shields.io/badge/Discussions-Streamer%20Pilots-0b6b65?style=flat-square)](https://github.com/tpmoonchefryan/Voxward/discussions)

[Previews](#interface-preview) · [Judge Quickstart](#kiroween-2026-judge-quickstart) · [Architecture](#frankenstein-architecture) · [Self-Hosting](#self-hosted-deployment) · [Roadmap](#roadmap-toward-v10) · [Documentation](#documentation-index)

</div>

> [!NOTE]
> Built by **tpmoonchefryan** for **Kiroween 2026 (Frankenstein Track)** under **Apache-2.0**. The default experience ships in **Halloween theme + English (`en`)** with live 5-language switching (`English`, `简体中文`, `日本語`, `한국어`, `Français`).

> [!IMPORTANT]
> **Pre-Release Notice**: `rc0.1.2` is a **pre-release candidate** and has **not yet been validated in live broadcast production**. Streamers or VTuber channels interested in real-world deployment are warmly encouraged to contact the maintainer via [**GitHub Discussions**](https://github.com/tpmoonchefryan/Voxward/discussions) — real streamer demand will guide a future production-validated release.

---

## Why VoxWard

Live VTuber streams mix fast, noisy multilingual chat with high-value paid messages (Super Chats) that hosts need to read quickly and safely. Existing tools force hosts to pick between brittle keyword blacklists or heavyweight CRM bots.

VoxWard separates concerns cleanly into a self-hosted middleware:

- **Trusted fast path**: Deterministic matching (exact, substring, normalized, homophone hints, bounded regex) + channel-scoped SQLite WAL trust scores handle high-volume chat immediately.
- **Selective AI escalation**: Ambiguous chat and paid Super Chats route to isolated one-shot AI workers with temporary item IDs (`item-*`) and structured JSON schema validation — never exposing OAuth secrets or stable user IDs to prompts.
- **Read-only downstream displays**: Pure Danmaku Dock (`/dock/:channelId`) and transparent OBS Overlay (`/overlay/:channelId#cred=vwo_...`) receive strictly `ALLOW` / `WARD_BLOCKED` events with zero moderation buttons or internal scores.

---

## Interface Preview

![VoxWard Interactive Sandbox Moderation Workbench](./docs/assets/preview-sandbox-desk.png)

*Interactive Sandbox Moderation Desk in default Halloween theme + English: live stream simulator, split pending queue, pinned countdown Super Chat bar, and bilingual SC translation cards.*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/preview-login-halloween.png" alt="VoxWard Halloween Login Screen">
      <br>
      <sub><b>Default Login (<code>/login</code>)</b> · Halloween theme + 5-language selector</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/preview-sandbox-stage.png" alt="VoxWard OBS Overlay Stage Preview">
      <br>
      <sub><b>Read-Only OBS Overlay Stage</b> · Clean multilingual danmaku &amp; SC stream</sub>
    </td>
  </tr>
</table>

---

## Kiroween 2026 Judge Quickstart

> **Live Online Sandbox (Zero Setup)**: Open **[https://voxward.tcrn-platform.com/sandbox](https://voxward.tcrn-platform.com/sandbox)** directly in your browser (no login, YouTube key, or LLM key required).

- **Runtime Prerequisites**: `Node.js >= 24`, `pnpm 12.18` (zero external database needed — embedded SQLite WAL).
- **Tech Stack**: TypeScript, Fastify 5, React 19, Vite, Drizzle ORM + `better-sqlite3`, WebSocket (`ws`), `@tcrn/ui-react@4.2.0`, Docker & k3s (`local-path` + Traefik).

Reviewers can also run the complete frontend + backend pipeline locally in **zero-credential Sandbox mode** (no YouTube API key or LLM API key required; the launcher fails closed if real production secrets are present):

```bash
pnpm install --frozen-lockfile
pnpm build
node deploy/sandbox/start-sandbox.mjs
```

Open **`http://127.0.0.1:3100/sandbox`** in your browser:

1. Starts in **Halloween** theme + **English (`en`)** by default; use the top-right user menu to switch across **5 languages** (`en`, `zh-CN`, `ja`, `ko`, `fr`) and **3 themes** (`halloween`, `light`, `dark`).
2. Watch the visitor-isolated **Live Stream Simulator** feed synthetic multilingual chat and Super Chats through the full backend moderation/output pipeline (or trigger `+ Push SC Now` and follow the 10-step **Feature Coverage Checklist**).
3. Switch across **`Streamer View`**, **`Moderator View`**, **`Data Auditor`**, and **`Stage Visitor`** to inspect Moderation & Candidate Snapshot Rollback, **Message Anatomy Lab**, **OBS Stage & `vw-output.v1` / `blivechat` Protocol**, **Audit & Trace Logs**, **AI Faults & `item-*` Isolation**, **Two-Phase Data Compliance**, and **CSV & Tri-State RBAC**.

To host your own online judge demo on k3s, apply the stateless [`deploy/k3s/sandbox/`](./deploy/k3s/sandbox/) overlay (see [`deploy/k3s/README.md`](./deploy/k3s/README.md)).

For full contest notes, see [Kiroween 2026 Submission Guide](./docs/KIROWEEN.md).

---

## Frankenstein Architecture

```mermaid
flowchart LR
    YT["YouTube Live Chat v3 / Synthetic Stream"] --> IN["Channel Ingestion & Dedup"]
    IN --> BASE["Deterministic Rules (Exact / Substring / Normalized / Regex)"]
    BASE -->|Blocked| STORE["SQLite WAL Ledger & Review Queue"]
    BASE -->|Passed| ROUTE{"Score Threshold / Exception / Paid SC"}
    ROUTE -->|Fast Allow| OUT["Read-Only Output Port (output-native-v1)"]
    ROUTE -->|AI Classify / Translate| AI["Isolated AI Adapter (Synthetic / Kiro CLI / OpenAI / Anthropic)"]
    AI -->|Schema-Validated JSON| STORE
    STORE -->|DELIVER / WARD_BLOCKED| OUT
    UI["Multi-Operator Web Console"] <-->|Session + CSRF + RBAC| STORE
    OUT -->|Read-Only WS (vw-output.v1 / blivechat)| STAGE["OBS Transparent Overlay & blivechat Client"]
    STORE -->|Session HTTP Polling| DOCK["Pure Danmaku Dock (/dock/:channelId)"]
```

---

## Core Capabilities

| Area | Highlight | Key Paths |
| --- | --- | --- |
| **Multilingual & Themeable UI** | Halloween default on `/login`, `/sandbox`, and fresh accounts; live switching across `en`, `zh-CN` (`zh-Hans`), `ja`, `ko`, `fr` with typed structured status formatting | [`apps/web/src/i18n/`](./apps/web/src/i18n/), [`VoxWardShell.tsx`](./apps/web/src/shell/VoxWardShell.tsx) |
| **Live Moderation & Queue** | Split-view review workbench, bulk verdicts, candidate keyword promotion, score rejudgement, multi-target SC translations | [`ModerationPage.tsx`](./apps/web/src/pages/moderation/ModerationPage.tsx) |
| **Pure Dock & OBS Overlay** | Standalone clean chat + paid `ScPayment` pills (`/dock/:channelId`) and `#cred=vwo_...` OBS WebSocket stage (`/overlay/:channelId`) with scoped `OBS_OVERLAY`/`BLIVECHAT` grants | [`DockPage.tsx`](./apps/web/src/pages/dock/DockPage.tsx), [`Stage.tsx`](./apps/web/src/pages/overlay/Stage.tsx), [`output-native-v1.en.md`](./docs/protocol/output-native-v1.en.md) |
| **Wordlists & CSV Workflows** | Unified language-scoped `rule_terms` + snapshot rollback, append-only categories, bounded regex, RFC-4180 CSV import (multi-encoding/delimiter preview) | [`AdminPage.tsx`](./apps/web/src/pages/admin/AdminPage.tsx), [`term-csv.ts`](./apps/server/src/auth/term-csv.ts) |
| **Tri-State RBAC & Audit Chain** | `Deny > Grant > Not Set` multi-role permission synthesis, structured `change_logs` (`summary_code`) & bidirectional log trace with `<bdi>` isolation | [`UsersPage.tsx`](./apps/web/src/pages/users/UsersPage.tsx), [`LogViewer.tsx`](./apps/web/src/pages/logs/LogViewer.tsx) |
| **Data Compliance & Privacy** | Subject lookup, `DELETE_DATA_ONLY` / `DELETE_AND_EXCEPT` async cleanup registration, verification, and execution wiring | [`DataPanel.tsx`](./apps/web/src/pages/data/DataPanel.tsx) |

---

## Built with Kiro

This repository preserves its Kiro development artifacts in-tree:

- **Steering Rules**: [`.kiro/steering/`](./.kiro/steering/)
- **Incremental Specs & Acceptance Evidence**: [`.kiro/specs/`](./.kiro/specs/)
- **Local Skills & Harness Metadata**: [`.kiro/skills/mana-orchestrate/`](./.kiro/skills/mana-orchestrate/), [`.kiro/README.md`](./.kiro/README.md)

## Repository Structure

```text
Voxward/
├── apps/server/        # Fastify 5 REST/WS server, SQLite WAL & AI adapters
├── apps/web/           # React 19 + Vite console, pure dock & OBS overlay
├── packages/contracts/ # Shared verdicts, task states & protocol schemas
├── deploy/             # Zero-secret sandbox, k3s manifests & Linux templates
├── docs/               # Deployment guides, OBS/YouTube setup, i18n & assets
└── .kiro/              # Steering rules, incremental specs & harness config
```

---

## Self-Hosted Deployment

Production deployment targets self-hosted Linux servers behind an HTTPS reverse proxy (such as Caddy) bound to loopback (`127.0.0.1:3000`) or single-node **k3s** clusters via the multi-stage [`Dockerfile`](./Dockerfile) and Kustomize manifests under [`deploy/k3s/`](./deploy/k3s/) (`replicas: 1` + `Recreate` + `local-path` RWO for SQLite WAL, `enableServiceLinks: false`, Traefik HTTPS/WSS, strict `HttpOnly; Secure; SameSite=Strict` cookies, and one-time owner bootstrap).

- Linux systemd & reverse-proxy templates: [`deploy/server/README.md`](./deploy/server/README.md)
- k3s container & manifests (`/sandbox` + production): [`deploy/k3s/README.md`](./deploy/k3s/README.md)
- Detailed remote deploy runbook: [`docs/deployment/remote-deploy.md`](./docs/deployment/remote-deploy.md)
- OBS & YouTube setup: [`docs/obs/setup.en.md`](./docs/obs/setup.en.md) ([zh-CN](./docs/obs/setup.md)), [`docs/deployment/youtube-credentials.en.md`](./docs/deployment/youtube-credentials.en.md) ([zh-CN](./docs/deployment/youtube-credentials.md))

### Current Verification & External Boundaries

Local engineering gates enforced in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml): `pnpm check:deps`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm check:ds`, `node scripts/deploy-check.mjs --env-file deploy/server/server.env.example`, and `node scripts/verify-provenance.mjs`. End-to-end browser verification runs locally against built VoxWard assets using Playwright Chromium (not packaged as a mandatory CI browser matrix job).

Containerized deployment checks verified live: the multi-stage [`Dockerfile`](./Dockerfile) builds cleanly and the k3s `/sandbox` overlay is live over HTTPS at **[https://voxward.tcrn-platform.com/sandbox](https://voxward.tcrn-platform.com/sandbox)**.

External dependencies explicitly outside local/synthetic verification (see [`docs/deployment/troubleshooting-and-quotas.md`](./docs/deployment/troubleshooting-and-quotas.md) and [`deploy/kiro-runtime/README.md`](./deploy/kiro-runtime/README.md)):

- Real desktop third-party client compatibility spot-checks (desktop OBS Studio, blivechat, OneComme, VTube Studio) beyond loopback/WebSocket protocol drills.
- Operator-owned Google Cloud OAuth verification, Production app review, and YouTube Data API v3 live broadcast quota/policy confirmation for channel-scoped scoring.
- Self-hosted production k3s deployment ([`deploy/k3s/production/`](./deploy/k3s/production/) with `local-path` RWO PVC and one-time owner bootstrap) must be validated on the operator's target cluster.

## Roadmap Toward v1.0

1. **Live YouTube Broadcast & OAuth Verification**: Complete operator-owned Google Cloud OAuth verification and stress-test sustained live ingestion under production API quotas.
2. **Real AI & Host Runtime Benchmarks**: Measure end-to-end latency and cost across isolated `kiro-cli` (`VW-S029-KIRO-REAL`) and hosted LLM providers (`VOXWARD-SUB-050`).
3. **Streamer Pilot & Production Hardening**: Partner with early broadcasters via [**GitHub Discussions**](https://github.com/tpmoonchefryan/Voxward/discussions) to validate real-stream reliability and deliver a production-verified v1.0 release.

---

## Documentation Index

| Document | Scope | Languages |
| --- | --- | --- |
| [`docs/KIROWEEN.md`](./docs/KIROWEEN.md) | Kiroween 2026 Frankenstein pitch, walkthrough & Kiro mapping | English |
| [`docs/multilingual.md`](./docs/multilingual.md) | BCP 47 content languages, SC v2 translation, CSV & typed i18n | English |
| [`docs/protocol/output-native-v1.en.md`](./docs/protocol/output-native-v1.en.md) | Native read-only output WebSocket protocol (`vw-output.v1`) | [EN](./docs/protocol/output-native-v1.en.md) · [zh-CN](./docs/protocol/output-native-v1.md) |
| [`docs/obs/setup.en.md`](./docs/obs/setup.en.md) | OBS Browser Source (`#cred`) & Custom Dock setup guide | [EN](./docs/obs/setup.en.md) · [zh-CN](./docs/obs/setup.md) |
| [`docs/deployment/youtube-credentials.en.md`](./docs/deployment/youtube-credentials.en.md) | YouTube API OAuth scopes, callback rules & quota troubleshooting | [EN](./docs/deployment/youtube-credentials.en.md) · [zh-CN](./docs/deployment/youtube-credentials.md) / [Troubleshooting (EN)](./docs/deployment/troubleshooting-and-quotas.en.md) |
| [`docs/integrations/support-matrix.en.md`](./docs/integrations/support-matrix.en.md) | Downstream integration support & loopback boundaries | [EN](./docs/integrations/support-matrix.en.md) · [zh-CN](./docs/integrations/support-matrix.md) |
| [`SECURITY.md`](./SECURITY.md) | Supported versions, Private Vulnerability Reporting & trust boundaries | [EN](./SECURITY.md) · [zh-CN](./docs/i18n/zh-CN/SECURITY.md) · [JA](./docs/i18n/ja/SECURITY.md) · [KO](./docs/i18n/ko/SECURITY.md) · [FR](./docs/i18n/fr/SECURITY.md) |
| [`PRIVACY.md`](./PRIVACY.md) | Self-hosted data flow, AI minimization & platform copy boundaries | [EN](./PRIVACY.md) · [zh-CN](./docs/i18n/zh-CN/PRIVACY.md) · [JA](./docs/i18n/ja/PRIVACY.md) · [KO](./docs/i18n/ko/PRIVACY.md) · [FR](./docs/i18n/fr/PRIVACY.md) |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | Local workflow, DS/deps gates & five-language sync rules | [EN](./CONTRIBUTING.md) · [zh-CN](./docs/i18n/zh-CN/CONTRIBUTING.md) · [JA](./docs/i18n/ja/CONTRIBUTING.md) · [KO](./docs/i18n/ko/CONTRIBUTING.md) · [FR](./docs/i18n/fr/CONTRIBUTING.md) |
| [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) | Community standards & confidential reporting | [EN](./CODE_OF_CONDUCT.md) · [zh-CN](./docs/i18n/zh-CN/CODE_OF_CONDUCT.md) · [JA](./docs/i18n/ja/CODE_OF_CONDUCT.md) · [KO](./docs/i18n/ko/CODE_OF_CONDUCT.md) · [FR](./docs/i18n/fr/CODE_OF_CONDUCT.md) |
| [`CHANGELOG.md`](./CHANGELOG.md) | Release history (`rc0.1.2`) | English |
| [`deploy/k3s/README.md`](./deploy/k3s/README.md) | k3s container build, online `/sandbox` & self-hosted production manifests | English |
| [`LICENSE`](./LICENSE) & [`NOTICE`](./NOTICE) | Apache-2.0 license, third-party & bundled SIL OFL 1.1 font notices | English (authoritative) |
