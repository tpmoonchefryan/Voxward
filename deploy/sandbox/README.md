# VoxWard 隔离合成演示沙盒（Sandbox）

本目录提供独立、确定性、可一键重置的 VoxWard 合成数据演示沙盒配置与启动脚本，仅供功能评审与端到端演示使用。

## 安全与隔离保证
- **合成数据专属**：仅使用 `apps/server/src/demo/synthetic-source.ts` 生成的合成观众事件与模拟翻译文本，不包含任何真实观众档案或平台凭据。
- **访客会话隔离与限流**：`session-registry.ts` 按浏览器 `x-sandbox-session` 自动分配独立合成频道（`sandbox-v-*`），支持 bounded LRU/TTL 自动回收并级联清理 SQLite 与缓存数据，同时执行每会话变更速率限制（`429 SANDBOX_RATE_LIMITED`）。
- **Fail-closed 启动守卫**：`sandbox-guard.ts` 在启动时校验环境变量与数据库路径；若检测到 `GOOGLE_CLIENT_SECRET`、`YOUTUBE_CLIENT_SECRET`、`YOUTUBE_REFRESH_TOKEN`、`YOUTUBE_ACCESS_TOKEN` 或非沙盒数据库路径，沙盒将拒绝启动。
- **有限演示角色**：仅支持 `DEMO_STREAMER`、`DEMO_MODERATOR`、`DEMO_PRIVACY_AUDITOR`、`DEMO_STAGE_VIEWER`，严禁一键颁发生产 `CHANNEL_OWNER` 会话；演示令牌在 `/channels/*`、`/auth/*`、`/data/*` 生产路由一律被拒绝。
- **无外部真实调用**：不调用真实 YouTube / Google API、外部 LLM 服务或真实 Kiro CLI。

## 启动与评审步骤
1. 复制环境变量示例并确认无生产密钥：
   ```bash
   cp deploy/sandbox/sandbox.env.example .env.sandbox
   ```
2. 构建服务端与前端：
   ```bash
   pnpm build
   ```
3. 启动隔离沙盒服务（仅在本地演示端口运行；加 `--check-only` 可仅校验配置）：
   ```bash
   node deploy/sandbox/start-sandbox.mjs
   ```
4. 打开 `http://127.0.0.1:3100/sandbox`（或开发态 Vite `/sandbox` 页面），确认页面顶部常驻 `SYNTHETIC SANDBOX · 合成演示环境（非真实平台数据）` 标识。
5. 借助顶部 **特性覆盖导览清单** 与 **核心指标条**，依次体验全链路能力：
   - **真实管线 Live Stream 模拟器与预设场景**：自动向后端注入多语种/多命中类型弹幕与 SC，结合 **正常聊天评分**、**垃圾/毒性拦截**（精确/正则/日语限定/谐音读音/扣分）、**SuperChat 精翻** 及快速路径放行。
   - **Message Anatomy Lab（消息解剖台）**：干跑或提交消息解析，检视 Unicode 规范化、谐音拼音映射、命中区间、Truth-Table 路由决策以及观众身份状态跃迁分差。
   - **审核台与词表快照回滚**：审批/拒绝 `candidateCards` 自动升版规则快照并在 **Wordlist, CSV & RBAC** 页回滚历史版本，还可干跑 RFC-4180 CSV 导入与 Tri-State RBAC（`DENY > GRANT > NOT_SET`）矩阵求值。
   - **AI 故障注入与隐私边界（`AI Faults & Privacy Payload`）**：对比本地脱敏上下文与出站 `item-*` 匿名载荷，注入畸形 JSON / Schema 不匹配 / 超时等故障验证自动降级至人工审核队列。
   - **真实输出协议与吊销（`OBS Overlay Stage Preview`）**：通过 `vw-output.v1` WebSocket 实时推流并展示 `blivechat` 映射帧，测试 `WARD_BLOCKED` 撤回与 grant 即时吊销（`4403`）。
   - **相关性链日志与两阶段隐私删除**：切至 `Audit & Trace Logs` 追踪多阶段 `correlationId` 审计链（`DEMO_PRIVACY_AUDITOR` 自动脱敏）；切至 `Data Compliance Workbench` 完成登记、核验、执行与记分例外保护。
   - **一键重置**：点击“一键重置沙盒”恢复确定性初始基线。
