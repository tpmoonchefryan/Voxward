> 说明：本文档以[英文原版](./README.md)为准 · `synced-to: 161bb8a43779e9bcc64b0f8db59d51800e86c390406dd2d84c6284d0961bf0e4`

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/voxward-icon-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/voxward-icon.svg">
  <img alt="VoxWard" src="./docs/assets/voxward-icon.svg" width="88" height="88">
</picture>

# VoxWard

面向跨语种 VTuber 直播的弹幕审核、频道内信任计分与 Super Chat 精翻中间件。

[English](./README.md) · **简体中文** · [日本語](./README.ja.md) · [한국어](./README.ko.md) · [Français](./README.fr.md)

[![release](https://img.shields.io/badge/release-rc0.1.2-orange?style=flat-square)](https://github.com/tpmoonchefryan/Voxward/releases/tag/rc0.1.2)
[![live-sandbox](https://img.shields.io/badge/Live%20Demo-在线沙盒体验-f58a33?style=flat-square)](https://voxward.tcrn-platform.com/sandbox)
[![license](https://img.shields.io/badge/license-Apache--2.0-lightgrey?style=flat-square)](./LICENSE)
[![kiroween](https://img.shields.io/badge/Kiroween%202026-Frankenstein-6f42c1?style=flat-square)](./docs/KIROWEEN.md)
[![discussions](https://img.shields.io/badge/Discussions-主播试点联系-0b6b65?style=flat-square)](https://github.com/tpmoonchefryan/Voxward/discussions)

[界面预览](#界面实景预览) · [评委速览](#kiroween-2026-评委速览) · [系统架构](#frankenstein-架构) · [自托管部署](#自托管部署) · [路线图](#迈向-v10-路线图) · [文档导航](#文档导航)

</div>

> [!NOTE]
> 由 **tpmoonchefryan** 基于 **Apache-2.0** 为 **Kiroween 2026（Frankenstein 赛道）** 构建。默认首屏为 **万圣节（Halloween）主题 + 英文（`en`）**，支持在界面中实时切换 **五种语言**（`English`、`简体中文`、`日本語`、`한국어`、`Français`）。

> [!IMPORTANT]
> **预发布版本声明**：当前 `rc0.1.2` 为**预发布版本**，尚未进行真实直播间生产测试。如果有主播或运营团队希望实际试用，欢迎直接通过 [**GitHub Discussions**](https://github.com/tpmoonchefryan/Voxward/discussions) 联系作者——后续会结合真实使用需求评估并交付经生产验证的正式版本。

---

## 为什么做 VoxWard

跨语种 VTuber 直播需要同时应付高频日常弹幕与高价值的付费醒目留言（Super Chat），既要低延迟放行安全互动，又要拦住骚扰与合规风险。现有工具往往只能在简陋的关键词黑名单或重型 CRM 机器人之间二选一。

VoxWard 将职责拆解为自托管中间件的协同流水线：

- **可信快车道**：确定性规则（精确、子串、归一化、跨语种同音提示、受限正则）配合频道内 SQLite WAL 信任分账本，毫秒级处理普通互动。
- **按需 AI 升级**：边界消息与付费 Super Chat 路由至隔离的一次性 AI 任务，仅发送临时编号（`item-*`）与结构化 JSON 校验契约，绝不向模型暴露 OAuth 密钥或稳定平台用户 ID。
- **只读下游呈现**：纯净弹幕姬（`/dock/:channelId`）与透明 OBS 投屏舞台（`/overlay/:channelId#cred=vwo_...`）只接收 `ALLOW` / `WARD_BLOCKED` 帧，不含内部评分、审核按钮或敏感原文泄露。

---

## 界面实景预览

![VoxWard 交互沙盒审核工作台](./docs/assets/preview-sandbox-desk.png)

*默认万圣节主题 + 英文界面的交互沙盒工作台：顶部实时弹幕流模拟器、左侧待审队列与操作栏、右侧置顶 SC 倒计时胶囊与双语精翻卡片。*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/preview-login-halloween.png" alt="VoxWard 万圣节默认登录页">
      <br>
      <sub><b>默认登录首屏（<code>/login</code>）</b> · Halloween 主题 + 五语选择器</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/preview-sandbox-stage.png" alt="VoxWard OBS 投屏舞台预览">
      <br>
      <sub><b>只读 OBS 投屏舞台预览</b> · 纯净多语弹幕与 Super Chat 流</sub>
    </td>
  </tr>
</table>

---

## Kiroween 2026 评委速览

> **在线零配置沙盒（开箱即用）**：直接在浏览器打开 **[https://voxward.tcrn-platform.com/sandbox](https://voxward.tcrn-platform.com/sandbox)**（无需登录、YouTube 密钥或大模型 API Key）。

- **运行前提**：`Node.js >= 24`、`pnpm 12.18`（无需额外安装外部数据库，内嵌 SQLite WAL）。
- **技术栈**：TypeScript、Fastify 5、React 19、Vite、Drizzle ORM + `better-sqlite3`、WebSocket (`ws`)、`@tcrn/ui-react@4.2.0`、Docker 与 k3s（`local-path` + Traefik）。

评审也可在本地直接启动相同的**零密钥合成演示沙盒**（若环境变量中误配真实密钥，沙盒守卫会自动 fail-closed 拒绝启动）：

```bash
pnpm install --frozen-lockfile
pnpm build
node deploy/sandbox/start-sandbox.mjs
```

随后在浏览器打开 **`http://127.0.0.1:3100/sandbox`**：

1. 默认进入 **Halloween 主题 + 英文（`en`）**；可通过右上角用户头像菜单实时切换 **五国语言**（`en`、`zh-CN`、`ja`、`ko`、`fr`）与 **三种主题**（`halloween`、`light`、`dark`）。
2. 观察按访客隔离的**实时弹幕流模拟器**：持续向完整后端管线注入多语种弹幕与 Super Chat（或配合顶部的 10 项 **特性覆盖导览清单** 与指标条逐步体验）。
3. 在 **`Streamer View`、`Moderator View`、`Data Auditor`、`Stage Visitor`** 四个角色间切换，体验审核与词表快照回滚、**Message Anatomy Lab（消息解剖台）**、**OBS 舞台与 `vw-output.v1` / `blivechat` 协议吊销**、**相关性链审计日志**、**AI 故障注入与 `item-*` 边界**、**两阶段数据合规**以及 **CSV / Tri-State RBAC 演练**。

如需在自己的 k3s 集群上托管在线评审演示，可应用无状态清单 [`deploy/k3s/sandbox/`](./deploy/k3s/sandbox/)（详见 [`deploy/k3s/README.md`](./deploy/k3s/README.md)）。

详细参赛说明见 [Kiroween 2026 提交说明](./docs/KIROWEEN.md)。

---

## Frankenstein 架构

```mermaid
flowchart LR
    YT["YouTube Live Chat v3 / 合成数据源"] --> IN["频道拉流与去重接入"]
    IN --> BASE["确定性规则引擎（精确 / 子串 / 归一化 / 受限正则）"]
    BASE -->|明确拦截| STORE["SQLite WAL 账本与待审队列"]
    BASE -->|通过基础检查| ROUTE{"信任分阈值 / 例外 / 付费 SC"}
    ROUTE -->|快速放行| OUT["只读输出协议端口 (output-native-v1)"]
    ROUTE -->|AI 分类 / 精翻| AI["隔离 AI 适配器 (Synthetic / Kiro CLI / OpenAI / Anthropic)"]
    AI -->|校验后结构化 JSON| STORE
    STORE -->|DELIVER / WARD_BLOCKED| OUT
    UI["多操作员浏览器控制台"] <-->|会话 + CSRF + RBAC| STORE
    OUT -->|只读 WS / SSE| DOCK["纯净弹幕姬与透明 OBS 投屏舞台"]
```

---

## 核心能力

| 模块 | 核心特性 | 主要源码入口 |
| --- | --- | --- |
| **五语与多主题界面** | `/login`、`/sandbox` 与新账号默认 `halloween` + `en`；支持 5 语实时切换（`zh-Hans`）与强类型结构化状态渲染 | [`apps/web/src/i18n/`](./apps/web/src/i18n/), [`VoxWardShell.tsx`](./apps/web/src/shell/VoxWardShell.tsx) |
| **实时审核工作台** | 分栏工作台、批量裁决、AI 候选词确认入库、关联积分重判与多目标 SC 精翻 | [`ModerationPage.tsx`](./apps/web/src/pages/moderation/ModerationPage.tsx) |
| **纯净弹幕姬与 OBS 舞台** | 独立极简弹幕/付费 `ScPayment` 卡片（`/dock/:channelId`）与按 `OBS_OVERLAY`/`BLIVECHAT` 凭据隔离的 OBS 舞台（`/overlay/:channelId`） | [`DockPage.tsx`](./apps/web/src/pages/dock/DockPage.tsx), [`Stage.tsx`](./apps/web/src/pages/overlay/Stage.tsx), [`output-native-v1.md`](./docs/protocol/output-native-v1.md) |
| **词库、CSV 与系统设置** | 统一语言作用域 `rule_terms` + 快照回滚、只增不删分类、RFC-4180 CSV（多编码/分隔符预览）与 SC 语种策略 | [`AdminPage.tsx`](./apps/web/src/pages/admin/AdminPage.tsx), [`term-csv.ts`](./apps/server/src/auth/term-csv.ts) |
| **三态 RBAC 与关联日志** | `Deny > Grant > Not Set` 权限合成；结构化 `change_logs`（`summary_code`）与 `<bdi>` 隔离追踪 | [`UsersPage.tsx`](./apps/web/src/pages/users/UsersPage.tsx), [`LogViewer.tsx`](./apps/web/src/pages/logs/LogViewer.tsx) |
| **数据合规与遗忘权闭环** | 主体档案检索、`DELETE_DATA_ONLY` 与 `DELETE_AND_EXCEPT` 请求登记、核验及异步清理执行 | [`DataPanel.tsx`](./apps/web/src/pages/data/DataPanel.tsx) |

---

## Built with Kiro

仓库完整保留开发阶段的 Kiro 工程产物：

- **Steering 规范**：[`.kiro/steering/`](./.kiro/steering/)
- **分步 Specs 与验收记录**：[`.kiro/specs/`](./.kiro/specs/)
- **项目级 Skill 与本地 Hook 架构**：[`.kiro/skills/mana-orchestrate/`](./.kiro/skills/mana-orchestrate/), [`.kiro/README.md`](./.kiro/README.md)

## 仓库目录速览

```text
Voxward/
├── apps/server/        # Fastify 5 服务、SQLite WAL 账本与隔离 AI 适配器
├── apps/web/           # React 19 + Vite 控制台、纯净弹幕姬与 OBS 舞台
├── packages/contracts/ # 跨前后端共享的裁决枚举、任务状态与契约定义
├── deploy/             # 零密钥沙盒、k3s 清单（生产 + /sandbox）与主机模板
├── docs/               # 运维手册、OBS/YouTube 配置、五语译本与视觉资产
└── .kiro/              # Steering 规则、Specs 验收记录与本地 Harness
```

---

## 自托管部署

生产部署面向主播或运维托管的 Linux 服务器（后端绑定本机回环端口 `127.0.0.1:3000` 并前置 Caddy 等 HTTPS 反代）或单节点 **k3s** 集群——通过多阶段 [`Dockerfile`](./Dockerfile) 与 [`deploy/k3s/`](./deploy/k3s/) Kustomize 清单（`replicas: 1` + `Recreate` + `local-path` RWO 保护 SQLite WAL、`enableServiceLinks: false`、Traefik HTTPS/WSS、`HttpOnly; Secure; SameSite=Strict` Cookie 与一次性所有者引导）。

- Linux systemd 与反代模板：[`deploy/server/README.md`](./deploy/server/README.md)
- k3s 容器与清单（`/sandbox` + 生产）：[`deploy/k3s/README.md`](./deploy/k3s/README.md)
- 完整远端自托管手册：[`docs/deployment/remote-deploy.md`](./docs/deployment/remote-deploy.md)
- OBS 与 YouTube OAuth 配置：[`docs/obs/setup.md`](./docs/obs/setup.md)（[EN](./docs/obs/setup.en.md)）, [`docs/deployment/youtube-credentials.md`](./docs/deployment/youtube-credentials.md)（[EN](./docs/deployment/youtube-credentials.en.md)）

### 已验证范围与外部未验证边界

预发布版本 `rc0.1.2` 已在本地完成 `pnpm check:deps`、`pnpm check:ds`、`pnpm typecheck`、`pnpm build`、`node scripts/deploy-check.mjs --env-file deploy/server/server.env.example`、`node scripts/verify-provenance.mjs`、`pnpm test -- --run`（202 组测试文件、2,084 项测试全过）及 Playwright 全链路 E2E 验证。

容器与在线沙盒已通过实测：多阶段 [`Dockerfile`](./Dockerfile) 已在 Cloud Build 构建通过，k3s `/sandbox` 清单已上线 **[https://voxward.tcrn-platform.com/sandbox](https://voxward.tcrn-platform.com/sandbox)** 并完成公网 HTTPS 与 Playwright E2E 验证。

仍属外部部署前提、未在合成环境下伪造实测结果的边界（详见 [`docs/deployment/troubleshooting-and-quotas.md`](./docs/deployment/troubleshooting-and-quotas.md) 与 [`deploy/kiro-runtime/README.md`](./deploy/kiro-runtime/README.md)）：

- 真实独立 Linux 运行账号下的 `kiro-cli` 调用实测（`VW-S029-KIRO-REAL`）与真实模型延迟/费用基准（`VOXWARD-SUB-050`）。
- 部署方独立 Google Cloud 项目 OAuth 审核及 YouTube API 配额与频道计分用途合规确认。
- 自托管生产版 k3s 清单（[`deploy/k3s/production/`](./deploy/k3s/production/)，含 `local-path` RWO 持久卷与一次性 Owner 引导 Job）已完成 YAML 语法与运行约束静态校验，实际落地需在你的生产集群上执行验证。

## 迈向 v1.0 路线图

1. **真实 YouTube 直播压测与 OAuth 审核**：完成部署侧 Google Cloud OAuth 审核与真实频道配额下的长时拉流压测。
2. **真实 AI 与宿主机基准实测**：补充隔离 `kiro-cli`（`VW-S029-KIRO-REAL`）及商用大模型在实际直播弹幕下的延迟与费用基线（`VOXWARD-SUB-050`）。
3. **主播试点与生产验证交付**：通过 [**GitHub Discussions**](https://github.com/tpmoonchefryan/Voxward/discussions) 对接有意实际使用的主播团队开展试点，结合反馈打磨并交付经过真实直播验证的 v1.0 正式版本。

---

## 文档导航

| 文档 | 内容范围 | 支持语言 |
| --- | --- | --- |
| [`docs/KIROWEEN.md`](./docs/KIROWEEN.md) | Kiroween 2026 参赛说明、架构拼接与 Kiro 清单 | English |
| [`docs/multilingual.md`](./docs/multilingual.md) | BCP 47 内容语言标签、多目标 SC 精翻、RFC-4180 CSV 与结构化 i18n | English |
| [`docs/protocol/output-native-v1.md`](./docs/protocol/output-native-v1.md) | 原生只读 WebSocket 输出协议（`vw-output.v1`） | [EN](./docs/protocol/output-native-v1.en.md) · [zh-CN](./docs/protocol/output-native-v1.md) |
| [`docs/obs/setup.md`](./docs/obs/setup.md) | OBS 浏览器源（`#cred`）与 Custom Dock 接入指引 | [EN](./docs/obs/setup.en.md) · [zh-CN](./docs/obs/setup.md) |
| [`docs/deployment/youtube-credentials.md`](./docs/deployment/youtube-credentials.md) | YouTube API OAuth 权限、回调规则与配额排障 | [EN](./docs/deployment/youtube-credentials.en.md) · [zh-CN](./docs/deployment/youtube-credentials.md) / [Troubleshooting (EN)](./docs/deployment/troubleshooting-and-quotas.en.md) |
| [`docs/integrations/support-matrix.md`](./docs/integrations/support-matrix.md) | 下游集成支持范围与本机回环边界 | [EN](./docs/integrations/support-matrix.en.md) · [zh-CN](./docs/integrations/support-matrix.md) |
| [`SECURITY.md`](./SECURITY.md) | 支持版本、GitHub 私密漏洞披露与安全边界 | [EN](./SECURITY.md) · [zh-CN](./docs/i18n/zh-CN/SECURITY.md) · [JA](./docs/i18n/ja/SECURITY.md) · [KO](./docs/i18n/ko/SECURITY.md) · [FR](./docs/i18n/fr/SECURITY.md) |
| [`PRIVACY.md`](./PRIVACY.md) | 自托管数据流、AI 最小化传入与平台原始副本边界 | [EN](./PRIVACY.md) · [zh-CN](./docs/i18n/zh-CN/PRIVACY.md) · [JA](./docs/i18n/ja/PRIVACY.md) · [KO](./docs/i18n/ko/PRIVACY.md) · [FR](./docs/i18n/fr/PRIVACY.md) |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | 环境要求、校验门禁、开发约定与五语文档同步规范 | [EN](./CONTRIBUTING.md) · [zh-CN](./docs/i18n/zh-CN/CONTRIBUTING.md) · [JA](./docs/i18n/ja/CONTRIBUTING.md) · [KO](./docs/i18n/ko/CONTRIBUTING.md) · [FR](./docs/i18n/fr/CONTRIBUTING.md) |
| [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) | 社区行为准则与私密投诉通道 | [EN](./CODE_OF_CONDUCT.md) · [zh-CN](./docs/i18n/zh-CN/CODE_OF_CONDUCT.md) · [JA](./docs/i18n/ja/CODE_OF_CONDUCT.md) · [KO](./docs/i18n/ko/CODE_OF_CONDUCT.md) · [FR](./docs/i18n/fr/CODE_OF_CONDUCT.md) |
| [`CHANGELOG.md`](./CHANGELOG.md) | 版本变更日志（`rc0.1.2`） | English |
| [`deploy/k3s/README.md`](./deploy/k3s/README.md) | k3s 容器构建、在线 `/sandbox` 与自托管生产部署清单 | English |
| [`LICENSE`](./LICENSE) & [`NOTICE`](./NOTICE) | Apache-2.0 许可证、第三方包与 SIL OFL 1.1 字体声明 | English (authoritative) |
