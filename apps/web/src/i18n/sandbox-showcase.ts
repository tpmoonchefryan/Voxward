import type { VoxWardLocale } from "./types";

export interface SandboxShowcaseCopy {
  readonly walkthrough: {
    readonly title: string;
    readonly subtitle: (done: number, total: number) => string;
    readonly toggleShow: string;
    readonly toggleHide: string;
    readonly tryBtn: string;
    readonly doneBadge: string;
    readonly pendingBadge: string;
    readonly items: ReadonlyArray<{
      readonly id: string;
      readonly title: string;
      readonly desc: string;
    }>;
  };
  readonly metrics: {
    readonly totalLabel: string;
    readonly fastPassLabel: string;
    readonly aiLabel: string;
    readonly outputLabel: string;
    readonly subTotal: (avgMs: number) => string;
    readonly subFastPass: (noise: number, trust: number, block: number) => string;
    readonly subAi: (degraded: number, manual: number) => string;
    readonly subOutput: (retracted: number) => string;
  };
  readonly feed: {
    readonly heading: string;
    readonly empty: string;
    readonly traceBtn: string;
    readonly sourceLabels: Readonly<Record<string, string>>;
    readonly fastPassReasons: Readonly<Record<string, string>>;
  };
  readonly anatomy: {
    readonly heading: string;
    readonly description: string;
    readonly viewerLabel: string;
    readonly languageLabel: string;
    readonly textLabel: string;
    readonly textPlaceholder: string;
    readonly paidCheckLabel: string;
    readonly inspectBtn: string;
    readonly commitBtn: string;
    readonly presetsLabel: string;
    readonly presets: ReadonlyArray<{
      readonly label: string;
      readonly text: string;
      readonly language: string;
      readonly isPaid?: boolean;
    }>;
    readonly rawLabel: string;
    readonly normalizedLabel: string;
    readonly readingLabel: string;
    readonly noiseLabel: string;
    readonly routeLabel: string;
    readonly truthPlanLabel: string;
    readonly hitsHeading: string;
    readonly whitelistHeading: string;
    readonly noHits: string;
    readonly identityHeading: string;
    readonly identityBtnPrefix: string;
    readonly committedNotice: (corrId: string) => string;
  };
  readonly aiFaults: {
    readonly heading: string;
    readonly description: string;
    readonly aiModeLabel: string;
    readonly platformModeLabel: string;
    readonly applyBtn: string;
    readonly testAmbiguousBtn: string;
    readonly testScBtn: string;
    readonly aiModes: Readonly<Record<string, string>>;
    readonly platformModes: Readonly<Record<string, string>>;
    readonly localPrivateHeading: string;
    readonly outboundPayloadHeading: string;
    readonly rawOutputHeading: string;
    readonly validationHeading: string;
    readonly noInspection: string;
    readonly validPass: string;
    readonly validFailDegraded: string;
  };
  readonly output: {
    readonly heading: string;
    readonly grantsHeading: string;
    readonly activeBadge: string;
    readonly revokedBadge: string;
    readonly revokeBtn: string;
    readonly rotateBtn: string;
    readonly retractBtn: string;
    readonly wsStatusLabel: string;
    readonly wsConnected: string;
    readonly wsDisconnected: string;
    readonly wsRevoked: string;
    readonly nativeFrameHeading: string;
    readonly blivechatFrameHeading: string;
    readonly noFrames: string;
    readonly stageVisitorBanner: string;
  };
  readonly governance: {
    readonly snapshotHeading: string;
    readonly currentVersionLabel: (v: number) => string;
    readonly rollbackBtn: string;
    readonly rolledBackNotice: (v: number) => string;
    readonly csvHeading: string;
    readonly delimiterLabel: string;
    readonly csvLabel: string;
    readonly csvPreviewBtn: string;
    readonly csvImportBtn: string;
    readonly csvResultSummary: (rows: number, errs: number) => string;
    readonly rbacHeading: string;
    readonly rbacDesc: string;
    readonly rbacRolesLabel: string;
    readonly rbacEvalBtn: string;
    readonly rbacColCap: string;
    readonly rbacColEffect: string;
    readonly rbacColRule: string;
    readonly rbacColSources: string;
  };
  readonly labels: {
    readonly languageOptions: Readonly<Record<"en" | "ja" | "zh" | "ko" | "fr", string>>;
    readonly viewerOption: (subjectKey: string, score: number, kind: string | null) => string;
    readonly grantColKind: string;
    readonly grantColCredential: string;
    readonly grantColStatus: string;
    readonly grantColAction: string;
    readonly csvRowsLabel: string;
    readonly csvErrorsLabel: string;
    readonly csvColLine: string;
    readonly csvColTerm: string;
    readonly csvColMatch: string;
    readonly csvColCode: string;
    readonly csvColDetail: string;
    readonly csvNoRows: string;
    readonly csvNoErrors: string;
    readonly delimiterComma: string;
    readonly delimiterSemicolon: string;
    readonly delimiterTab: string;
    readonly versionOption: (version: number, count: number) => string;
    readonly revokedStageNotice: string;
    readonly copyLabel: string;
    readonly dataSubjectHint: string;
    readonly rbacRoleNames: Readonly<Record<"role-moderator-grant" | "role-auditor-deny" | "role-helper-sparse", string>>;
  };
}

export const SANDBOX_SHOWCASE_COPY: Readonly<Record<VoxWardLocale, SandboxShowcaseCopy>> = {
  en: {
    walkthrough: {
      title: "Feature Coverage Checklist",
      subtitle: (done, total) => `${done} of ${total} capabilities explored in this session`,
      toggleShow: "Show Guide",
      toggleHide: "Hide Guide",
      tryBtn: "Try",
      doneBadge: "Verified",
      pendingBadge: "Pending",
      items: [
        { id: "fast-pass", title: "1. Fast-Path Noise & Trust", desc: "Auto-allow noise (www/emoji) and high-trust viewers without AI" },
        { id: "multi-rules", title: "2. Multi-Matcher Rules", desc: "Test exact, normalized, regex, phonetic reading & language-scoped hits" },
        { id: "anatomy", title: "3. Message Anatomy Lab", desc: "Inspect normalization, homophone reading & truth-table routing" },
        { id: "ai-privacy", title: "4. AI item-* Isolation", desc: "Compare pseudonymized outbound AI payloads with redacted local state" },
        { id: "ai-fault", title: "5. AI Fault Degradation", desc: "Inject invalid JSON or timeouts and watch automatic manual-queue fallback" },
        { id: "candidates", title: "6. Candidate Promotion & Rollback", desc: "Promote a candidate term to a new rule version and roll back snapshots" },
        { id: "logs-chain", title: "7. Correlation Chain Logs", desc: "Trace BASE_RULE -> MODEL_CALL -> DELIVER by correlationId" },
        { id: "privacy-2phase", title: "8. Two-Phase Privacy Delete", desc: "Register, verify, and run deletion with an optional score exception" },
        { id: "output-ws", title: "9. Output Protocol & Revoke", desc: "Inspect vw-output.v1 / blivechat frames, WARD_BLOCKED & 4403 revoke" },
        { id: "csv-rbac", title: "10. CSV & Tri-State RBAC", desc: "Dry-run RFC-4180 CSV imports and evaluate Deny > Grant > Not Set RBAC" },
      ],
    },
    metrics: {
      totalLabel: "Pipeline Events",
      fastPassLabel: "Fast-Path Shield",
      aiLabel: "AI Escalations",
      outputLabel: "Stage Deliveries",
      subTotal: (avgMs) => `Avg ${avgMs}ms latency`,
      subFastPass: (n, t, b) => `Noise ${n} · Trust ${t} · Rule Block ${b}`,
      subAi: (deg, man) => `Degraded ${deg} · Manual ${man}`,
      subOutput: (ret) => `WARD_BLOCKED retractions: ${ret}`,
    },
    feed: {
      heading: "Live Backend Pipeline Verdict Feed",
      empty: "Waiting for events from simulator or scenario triggers...",
      traceBtn: "Trace Chain",
      sourceLabels: {
        FAST_PASS: "Fast Pass",
        BASE_RULE: "Base Rule",
        MODEL: "AI Worker",
        MANUAL: "Manual",
        PENDING_REVIEW: "Pending Queue",
      },
      fastPassReasons: {
        NOISE: "Deterministic Noise",
        WHITELIST: "Whitelist",
        TRUST_THRESHOLD: "Trust Score >= 20",
      },
    },
    anatomy: {
      heading: "Interactive Message Anatomy & Identity Transition",
      description: "Type any evasion text, homophone, or SC to inspect exact normalization, reading, span offsets, and truth-table route.",
      viewerLabel: "Viewer",
      languageLabel: "Language Scope",
      textLabel: "Message Text",
      textPlaceholder: "Try: 加薇信领福利 or https://bit.ly/ab12cd or ｗww",
      paidCheckLabel: "Simulate Paid Super Chat ($5.00)",
      inspectBtn: "Dry-Run Anatomy",
      commitBtn: "Commit to Pipeline",
      presetsLabel: "Quick Test Samples",
      presets: [
        { label: "Homophone Evasion", text: "加薇信领福利", language: "zh-Hans" },
        { label: "Bounded Regex", text: "Check mirror https://bit.ly/demo26", language: "en" },
        { label: "Japanese Scoped", text: "高収入 闇バイト募集", language: "ja" },
        { label: "Obfuscated Noise", text: "ｗＷｗ\u200Bｗｗ", language: "ja" },
        { label: "Deduct Spoiler", text: "mild-spoiler-tag ending!", language: "en" },
        { label: "Paid Super Chat", text: "神回ありがとう！", language: "ja", isPaid: true },
      ],
      rawLabel: "Raw Text",
      normalizedLabel: "Normalized",
      readingLabel: "Local Reading",
      noiseLabel: "Noise Check",
      routeLabel: "Base Rule Route",
      truthPlanLabel: "Truth-Table Plan",
      hitsHeading: "Matched Rule Hits & Original Slices",
      whitelistHeading: "Whitelist Matches",
      noHits: "No rule hits",
      identityHeading: "Viewer Identity Transition (Score Delta)",
      identityBtnPrefix: "Set",
      committedNotice: (id) => `Committed to real pipeline (${id})`,
    },
    aiFaults: {
      heading: "AI Fault Injection & item-* Privacy Boundary",
      description: "Verify that AI workers only ever receive temporary item-* IDs and text — never OAuth secrets or stable viewer IDs.",
      aiModeLabel: "Synthetic AI Mode",
      platformModeLabel: "Platform Fault Mode",
      applyBtn: "Apply Fault Modes",
      testAmbiguousBtn: "Send Ambiguous Chat to AI",
      testScBtn: "Send Paid SC to AI",
      aiModes: {
        normal: "Normal (Schema Valid)",
        slow: "Slow Worker (180ms)",
        timeout: "Timeout (Degrades to Queue)",
        "invalid-json": "Invalid Truncated JSON",
        "schema-mismatch": "Enum Schema Mismatch",
        refusal: "Provider Refusal",
      },
      platformModes: {
        normal: "Healthy Platform Stream",
        "quota-warning": "YouTube Quota Warning (92%)",
        "stream-reconnecting": "Stream Reconnecting",
      },
      localPrivateHeading: "Local Server State (Never Sent to AI)",
      outboundPayloadHeading: "Exact Outbound AI Batch (item-* Only)",
      rawOutputHeading: "Raw AI Worker Response",
      validationHeading: "Schema Validator Outcome",
      noInspection: "Send an ambiguous message or Super Chat to inspect live AI boundary payloads.",
      validPass: "Schema Validated OK",
      validFailDegraded: "Blocked by Schema Gate — Degraded to Manual Review",
    },
    output: {
      heading: "Read-Only Output Protocols (vw-output.v1 & blivechat)",
      grantsHeading: "Scoped Output Grants (vwo_...)",
      activeBadge: "ACTIVE",
      revokedBadge: "REVOKED",
      revokeBtn: "Revoke Grant (Close 4403)",
      rotateBtn: "+ Issue New Grant",
      retractBtn: "Retract Latest (WARD_BLOCKED)",
      wsStatusLabel: "Live WS Stream",
      wsConnected: "WS Connected",
      wsDisconnected: "WS Idle / Fallback",
      wsRevoked: "WS Closed (4403 Revoked)",
      nativeFrameHeading: "Latest vw-output.v1 Frame",
      blivechatFrameHeading: "Mapped blivechat-v1.x Frame",
      noFrames: "No output frames recorded yet",
      stageVisitorBanner: "Read-Only OBS Overlay Stage + Clean Danmaku Dock (moderation & admin controls disabled)",
    },
    governance: {
      snapshotHeading: "Wordlist Version Snapshots & Rollback",
      currentVersionLabel: (v) => `Active Rule Version: v${v}`,
      rollbackBtn: "Rollback to this Version",
      rolledBackNotice: (v) => `Restored snapshot as active rule version v${v}`,
      csvHeading: "RFC-4180 Multi-Delimiter CSV Dry-Run & Import",
      delimiterLabel: "Delimiter",
      csvLabel: "CSV Content",
      csvPreviewBtn: "Dry-Run Parse",
      csvImportBtn: "Import Valid Rows",
      csvResultSummary: (rows, errs) => `Parsed ${rows} valid row(s), ${errs} validation error(s)`,
      rbacHeading: "Tri-State RBAC Synthesis Matrix (Deny > Grant > Not Set)",
      rbacDesc: "Toggle preset roles to observe deterministic capability synthesis across multiple assigned roles.",
      rbacRolesLabel: "Assigned Roles",
      rbacEvalBtn: "Evaluate Permissions",
      rbacColCap: "Capability",
      rbacColEffect: "Effective",
      rbacColRule: "Deciding Rule",
      rbacColSources: "Source Roles",
    },
    labels: {
      languageOptions: { en: "English (en)", ja: "Japanese (ja)", zh: "Chinese (zh)", ko: "Korean (ko)", fr: "French (fr)" },
      viewerOption: (key, score, kind) => `${key} · score ${score}${kind ? ` · ${kind}` : ""}`,
      grantColKind: "Output Kind",
      grantColCredential: "Credential",
      grantColStatus: "Status",
      grantColAction: "Action",
      csvRowsLabel: "Parsed Rows",
      csvErrorsLabel: "Validation Errors",
      csvColLine: "Line",
      csvColTerm: "Term",
      csvColMatch: "Match (Language)",
      csvColCode: "Code",
      csvColDetail: "Detail",
      csvNoRows: "No valid rows",
      csvNoErrors: "No validation errors",
      delimiterComma: "Comma (,)",
      delimiterSemicolon: "Semicolon (;)",
      delimiterTab: "Tab (\\t)",
      versionOption: (v, count) => `v${v} · ${count} terms`,
      copyLabel: "Copy",
      revokedStageNotice: "The OBS source grant was revoked and the WebSocket closed with 4403. Issue a new grant to reconnect the stage.",
      dataSubjectHint: "Quick-pick a synthetic viewer to prefill the lookup:",
      rbacRoleNames: {
        "role-moderator-grant": "Moderator (Grant)",
        "role-auditor-deny": "Auditor (Explicit Deny)",
        "role-helper-sparse": "Helper (Not Set)",
      },
    },
  },
  "zh-CN": {
    walkthrough: {
      title: "核心特性体验清单",
      subtitle: (done, total) => `当前会话已体验 ${done} / ${total} 项特性`,
      toggleShow: "展开导览",
      toggleHide: "收起导览",
      tryBtn: "体验",
      doneBadge: "已体验",
      pendingBadge: "待体验",
      items: [
        { id: "fast-pass", title: "1. 噪声与高分快速通道", desc: "纯表情/www 噪声与高信任分观众免 AI 直接放行" },
        { id: "multi-rules", title: "2. 多匹配器规则引擎", desc: "覆盖精确、规范化、有界正则、拼音同音与语种限定词条" },
        { id: "anatomy", title: "3. 消息解析实验台", desc: "逐层查看规范化文本、本地读音、命中切片与真值表路由" },
        { id: "ai-privacy", title: "4. AI item-* 最小权限边界", desc: "对比服务端本地隐私字段与仅含 item-* 临时编号的出站载荷" },
        { id: "ai-fault", title: "5. AI 故障校验与降级", desc: "注入损坏 JSON 或超时故障，验证自动转入人工待审队列" },
        { id: "candidates", title: "6. 候选词晋升与快照回滚", desc: "确认候选词发布新规则版本，并支持历史快照一键回滚" },
        { id: "logs-chain", title: "7. 双向关联日志追踪", desc: "按 correlationId 串联规则、模型调用与下游投递全链路" },
        { id: "privacy-2phase", title: "8. 两阶段数据删除", desc: "真实完成登记、核验与清理执行，验证豁免计分生效" },
        { id: "output-ws", title: "9. 只读输出与授权吊销", desc: "实时查看 vw-output.v1 / blivechat 帧、撤回与 4403 断开" },
        { id: "csv-rbac", title: "10. CSV 预检与三态 RBAC", desc: "测试多分隔符 RFC-4180 导入及显式拒绝优先的权限合成" },
      ],
    },
    metrics: {
      totalLabel: "流水线总事件",
      fastPassLabel: "快速通道放行/拦截",
      aiLabel: "AI 介入处理",
      outputLabel: "舞台投递与撤回",
      subTotal: (avgMs) => `平均耗时 ${avgMs}ms`,
      subFastPass: (n, t, b) => `噪声 ${n} · 高分 ${t} · 规则拦截 ${b}`,
      subAi: (deg, man) => `故障降级 ${deg} · 人工裁决 ${man}`,
      subOutput: (ret) => `WARD_BLOCKED 撤回 ${ret} 次`,
    },
    feed: {
      heading: "后端实时流水线判定流",
      empty: "等待模拟流或预设场景注入消息…",
      traceBtn: "追踪链路",
      sourceLabels: {
        FAST_PASS: "快速通道",
        BASE_RULE: "基础规则",
        MODEL: "AI 判定",
        MANUAL: "人工裁决",
        PENDING_REVIEW: "待审队列",
      },
      fastPassReasons: {
        NOISE: "确定性噪声",
        WHITELIST: "白名单放行",
        TRUST_THRESHOLD: "信任分达标",
      },
    },
    anatomy: {
      heading: "消息解析实验台与观众身份加分演练",
      description: "输入任意变形词、同音词或 Super Chat，查看规范化结果、拼音转写、命中区间与真值表路由原因。",
      viewerLabel: "发言观众",
      languageLabel: "语种作用域",
      textLabel: "测试消息内容",
      textPlaceholder: "试试输入：加薇信领福利 或 https://bit.ly/ab12cd 或 ｗww",
      paidCheckLabel: "模拟付费 Super Chat ($5.00)",
      inspectBtn: "试运行解析（不落库）",
      commitBtn: "提交至真实流水线",
      presetsLabel: "快捷测试样本",
      presets: [
        { label: "同音谐音规避", text: "加薇信领福利", language: "zh-Hans" },
        { label: "有界正则短链", text: "Check mirror https://bit.ly/demo26", language: "en" },
        { label: "日语限定违禁词", text: "高収入 闇バイト募集", language: "ja" },
        { label: "全角/零宽噪声", text: "ｗＷｗ\u200Bｗｗ", language: "ja" },
        { label: "扣分型剧透词", text: "mild-spoiler-tag ending!", language: "en" },
        { label: "付费 Super Chat", text: "神回ありがとう！", language: "ja", isPaid: true },
      ],
      rawLabel: "原始文本",
      normalizedLabel: "NFKC 规范化",
      readingLabel: "本地读音转写",
      noiseLabel: "噪声快速识别",
      routeLabel: "规则引擎结论",
      truthPlanLabel: "真值表路由",
      hitsHeading: "规则命中与原文切片",
      whitelistHeading: "白名单命中",
      noHits: "未命中任何规则",
      identityHeading: "切换观众身份等级（实时重算基础分差额）",
      identityBtnPrefix: "设为",
      committedNotice: (id) => `已写入真实流水线（${id}）`,
    },
    aiFaults: {
      heading: "AI 故障注入与 item-* 最小权限边界",
      description: "直观验证发往模型侧的数据仅含临时 item-* 编号与待审文本，绝不携带 OAuth 凭据或观众稳定 ID。",
      aiModeLabel: "AI 响应模拟模式",
      platformModeLabel: "直播平台状态",
      applyBtn: "应用模拟配置",
      testAmbiguousBtn: "发送模糊弹幕给 AI",
      testScBtn: "发送付费 SC 给 AI",
      aiModes: {
        normal: "正常（契约校验通过）",
        slow: "慢速响应 (180ms)",
        timeout: "请求超时（自动转入待审）",
        "invalid-json": "损坏/截断 JSON",
        "schema-mismatch": "枚举字段越界",
        refusal: "模型拒答降级",
      },
      platformModes: {
        normal: "平台连接正常",
        "quota-warning": "YouTube 配额告警 (92%)",
        "stream-reconnecting": "直播流断线重连中",
      },
      localPrivateHeading: "服务端本地隐私态（不出域）",
      outboundPayloadHeading: "出站 AI 批次载荷（仅含 item-*）",
      rawOutputHeading: "模型原始返回",
      validationHeading: "契约校验结论",
      noInspection: "点击上方按钮发送一条模糊弹幕或付费 SC，即可对比本地隐私态与出站 AI 载荷。",
      validPass: "契约校验通过",
      validFailDegraded: "契约校验拦截 — 已自动降级至人工待审队列",
    },
    output: {
      heading: "只读输出协议（vw-output.v1 与 blivechat）及授权吊销",
      grantsHeading: "受限输出授权（vwo_...）",
      activeBadge: "生效中",
      revokedBadge: "已吊销",
      revokeBtn: "吊销授权 (断开 4403)",
      rotateBtn: "+ 签发新授权",
      retractBtn: "撤回最新舞台条目 (WARD_BLOCKED)",
      wsStatusLabel: "实时 WS 状态",
      wsConnected: "WebSocket 已连接",
      wsDisconnected: "预览态 / 未建连",
      wsRevoked: "WS 已断开 (4403 已吊销)",
      nativeFrameHeading: "最新 vw-output.v1 帧",
      blivechatFrameHeading: "映射 blivechat-v1.x 帧",
      noFrames: "暂无已发出的协议帧",
      stageVisitorBanner: "只读 OBS 舞台预览 + 纯净弹幕姬（后台审核与管理能力已隔离）",
    },
    governance: {
      snapshotHeading: "词库规则版本快照与回滚",
      currentVersionLabel: (v) => `当前生效版本：v${v}`,
      rollbackBtn: "回滚至此版本",
      rolledBackNotice: (v) => `已从历史快照恢复，当前生效版本为 v${v}`,
      csvHeading: "RFC-4180 多分隔符词库 CSV 预检与导入",
      delimiterLabel: "分隔符",
      csvLabel: "CSV 内容",
      csvPreviewBtn: "预检解析",
      csvImportBtn: "导入有效词条",
      csvResultSummary: (rows, errs) => `解析出 ${rows} 条有效词条，${errs} 条格式/正则校验错误`,
      rbacHeading: "三态 RBAC 权限合成矩阵（Deny > Grant > Not Set）",
      rbacDesc: "勾选多个预设角色，实时观察多角色叠加时「显式拒绝优先」的权限合成结果。",
      rbacRolesLabel: "叠加角色",
      rbacEvalBtn: "计算有效权限",
      rbacColCap: "能力项",
      rbacColEffect: "最终结果",
      rbacColRule: "生效规则",
      rbacColSources: "来源角色",
    },
    labels: {
      languageOptions: { en: "英语 (en)", ja: "日语 (ja)", zh: "中文 (zh)", ko: "韩语 (ko)", fr: "法语 (fr)" },
      viewerOption: (key, score, kind) => `${key} · 信任分 ${score}${kind ? ` · ${kind}` : ""}`,
      grantColKind: "输出类型",
      grantColCredential: "凭据",
      grantColStatus: "状态",
      grantColAction: "操作",
      csvRowsLabel: "有效解析行",
      csvErrorsLabel: "校验错误",
      csvColLine: "行号",
      csvColTerm: "词条",
      csvColMatch: "匹配方式（语种）",
      csvColCode: "错误码",
      csvColDetail: "详情",
      csvNoRows: "暂无有效行",
      csvNoErrors: "无校验错误",
      delimiterComma: "逗号 (,)",
      delimiterSemicolon: "分号 (;)",
      delimiterTab: "制表符 (\\t)",
      versionOption: (v, count) => `v${v} · ${count} 条词`,
      copyLabel: "复制",
      revokedStageNotice: "OBS 来源授权已吊销，WebSocket 已以 4403 状态码断开；重新签发新授权即可恢复连接。",
      dataSubjectHint: "点击下方示例观众可快速填入查询框：",
      rbacRoleNames: {
        "role-moderator-grant": "房管（授予）",
        "role-auditor-deny": "审计员（显式拒绝）",
        "role-helper-sparse": "助理（未设置）",
      },
    },
  },
  ja: {
    walkthrough: {
      title: "機能カバレッジチェックリスト",
      subtitle: (done, total) => `このセッションで ${done} / ${total} 機能を検証済み`,
      toggleShow: "ガイドを表示",
      toggleHide: "ガイドを隠す",
      tryBtn: "試す",
      doneBadge: "検証済",
      pendingBadge: "未検証",
      items: [
        { id: "fast-pass", title: "1. ノイズ・高スコア高速通過", desc: "ノイズや高信頼視聴者を AI なしで即時許可" },
        { id: "multi-rules", title: "2. マルチマッチャールール", desc: "完全一致・正規化・正規表現・読み・言語指定ルール" },
        { id: "anatomy", title: "3. メッセージ解剖ラボ", desc: "正規化・読み変換・スパン位置・真理値表ルートを表示" },
        { id: "ai-privacy", title: "4. AI item-* 隔離境界", desc: "仮名化ペイロードとローカル機密情報の分離を確認" },
        { id: "ai-fault", title: "5. AI 障害フォールバック", desc: "不正 JSON やタイムアウト時の人手審査への安全な縮退" },
        { id: "candidates", title: "6. 候補語昇格＆ロールバック", desc: "候補語のルール確定とスナップショットの復元" },
        { id: "logs-chain", title: "7. 相関チェーンログ", desc: "correlationId で全処理ステージを双方向トレース" },
        { id: "privacy-2phase", title: "8. 二段階データ削除", desc: "登録・確認・削除実行とスコア例外による採点停止" },
        { id: "output-ws", title: "9. 出力プロトコル＆失効", desc: "vw-output.v1 / blivechat、WARD_BLOCKED、4403 切断" },
        { id: "csv-rbac", title: "10. CSV 検証＆三値 RBAC", desc: "RFC-4180 CSV 解析と Deny > Grant > Not Set 合成" },
      ],
    },
    metrics: {
      totalLabel: "処理イベント",
      fastPassLabel: "高速パス防御",
      aiLabel: "AI エスカレーション",
      outputLabel: "ステージ配信",
      subTotal: (avgMs) => `平均 ${avgMs}ms`,
      subFastPass: (n, t, b) => `ノイズ ${n} · 高信頼 ${t} · 遮断 ${b}`,
      subAi: (deg, man) => `縮退 ${deg} · 手動 ${man}`,
      subOutput: (ret) => `WARD_BLOCKED 撤回: ${ret}`,
    },
    feed: {
      heading: "リアルタイム判定フィード",
      empty: "シミュレーターまたはシナリオのイベントを待機中…",
      traceBtn: "トレース",
      sourceLabels: {
        FAST_PASS: "高速通過",
        BASE_RULE: "基本ルール",
        MODEL: "AI 判定",
        MANUAL: "手動判定",
        PENDING_REVIEW: "審査待ち",
      },
      fastPassReasons: {
        NOISE: "確定ノイズ",
        WHITELIST: "ホワイトリスト",
        TRUST_THRESHOLD: "信頼スコア >= 20",
      },
    },
    anatomy: {
      heading: "メッセージ解析ラボ＆視聴者ステータス遷移",
      description: "任意の文字列で正規化、読み変換、正規表現・同音語ヒット位置、真理値表ルートを確認できます。",
      viewerLabel: "視聴者",
      languageLabel: "言語スコープ",
      textLabel: "テストメッセージ",
      textPlaceholder: "例: 加薇信领福利 / https://bit.ly/ab12cd / ｗww",
      paidCheckLabel: "有料 Super Chat ($5.00) として評価",
      inspectBtn: "ドライラン解析（保存なし）",
      commitBtn: "実パイプラインへ送信",
      presetsLabel: "サンプル入力",
      presets: [
        { label: "同音回避", text: "加薇信领福利", language: "zh-Hans" },
        { label: "境界付き正規表現", text: "Check mirror https://bit.ly/demo26", language: "en" },
        { label: "日本語ルール", text: "高収入 闇バイト募集", language: "ja" },
        { label: "全角・ゼロ幅ノイズ", text: "ｗＷｗ\u200Bｗｗ", language: "ja" },
        { label: "減点ネタバレ", text: "mild-spoiler-tag ending!", language: "en" },
        { label: "有料 Super Chat", text: "神回ありがとう！", language: "ja", isPaid: true },
      ],
      rawLabel: "原文",
      normalizedLabel: "正規化",
      readingLabel: "ローカル読み",
      noiseLabel: "ノイズ判定",
      routeLabel: "基本ルール結果",
      truthPlanLabel: "真理値表ルート",
      hitsHeading: "ルール一致箇所",
      whitelistHeading: "ホワイトリスト一致",
      noHits: "一致なし",
      identityHeading: "視聴者ステータス変更（基礎スコア差分）",
      identityBtnPrefix: "切替:",
      committedNotice: (id) => `パイプラインへ送信済み (${id})`,
    },
    aiFaults: {
      heading: "AI 障害注入＆ item-* 最小権限ペイロード",
      description: "AI ワーカーには一時的な item-* ID と本文のみが渡され、OAuth や視聴者 ID は渡されません。",
      aiModeLabel: "AI モード",
      platformModeLabel: "プラットフォーム障害",
      applyBtn: "障害設定を適用",
      testAmbiguousBtn: "曖昧メッセージを AI へ送信",
      testScBtn: "有料 SC を AI へ送信",
      aiModes: {
        normal: "正常 (Schema 適合)",
        slow: "低速応答 (180ms)",
        timeout: "タイムアウト (手動へ縮退)",
        "invalid-json": "不正 JSON 出力",
        "schema-mismatch": "列挙型スキーマ違反",
        refusal: "モデル拒否応答",
      },
      platformModes: {
        normal: "配信接続正常",
        "quota-warning": "YouTube クォータ警告 (92%)",
        "stream-reconnecting": "ストリーム再接続中",
      },
      localPrivateHeading: "ローカル保持情報 (AI へ非送信)",
      outboundPayloadHeading: "AI 送信ペイロード (item-* のみ)",
      rawOutputHeading: "AI 生応答",
      validationHeading: "Schema 検証結果",
      noInspection: "上のボタンから曖昧なコメントまたは SC を送信してください。",
      validPass: "スキーマ検証成功",
      validFailDegraded: "スキーマ検証で拒否 — 手動審査キューへ自動フォールバック",
    },
    output: {
      heading: "読み取り専用出力プロトコル (vw-output.v1 / blivechat)",
      grantsHeading: "スコープ付き出力グラント (vwo_...)",
      activeBadge: "有効",
      revokedBadge: "失効済",
      revokeBtn: "失効させる (4403 切断)",
      rotateBtn: "+ 新規発行",
      retractBtn: "最新配信を撤回 (WARD_BLOCKED)",
      wsStatusLabel: "WS 接続状態",
      wsConnected: "WS 接続中",
      wsDisconnected: "プレビュー / 待機中",
      wsRevoked: "WS 切断 (4403 失効)",
      nativeFrameHeading: "最新 vw-output.v1 フレーム",
      blivechatFrameHeading: "変換後 blivechat フレーム",
      noFrames: "出力フレームはまだありません",
      stageVisitorBanner: "読み取り専用 OBS ステージ＆コメントドック（管理機能は無効化されています）",
    },
    governance: {
      snapshotHeading: "単語リストスナップショット＆ロールバック",
      currentVersionLabel: (v) => `有効ルールバージョン: v${v}`,
      rollbackBtn: "このバージョンへ復元",
      rolledBackNotice: (v) => `スナップショットから復元しました（現在の有効バージョン: v${v}）`,
      csvHeading: "RFC-4180 CSV プレビュー＆一括インポート",
      delimiterLabel: "区切り文字",
      csvLabel: "CSV テキスト",
      csvPreviewBtn: "解析プレビュー",
      csvImportBtn: "有効行をインポート",
      csvResultSummary: (rows, errs) => `有効行 ${rows} 件、エラー ${errs} 件`,
      rbacHeading: "三値 RBAC 合成マトリクス (Deny > Grant > Not Set)",
      rbacDesc: "ロールの組み合わせを切り替えて有効権限の合成結果を確認します。",
      rbacRolesLabel: "割り当てロール",
      rbacEvalBtn: "権限を計算",
      rbacColCap: "権限",
      rbacColEffect: "結果",
      rbacColRule: "適用ルール",
      rbacColSources: "対象ロール",
    },
    labels: {
      languageOptions: { en: "英語 (en)", ja: "日本語 (ja)", zh: "中国語 (zh)", ko: "韓国語 (ko)", fr: "フランス語 (fr)" },
      viewerOption: (key, score, kind) => `${key} · スコア ${score}${kind ? ` · ${kind}` : ""}`,
      grantColKind: "出力種別",
      grantColCredential: "資格情報",
      grantColStatus: "状態",
      grantColAction: "操作",
      csvRowsLabel: "解析済み行",
      csvErrorsLabel: "検証エラー",
      csvColLine: "行",
      csvColTerm: "語句",
      csvColMatch: "一致方式（言語）",
      csvColCode: "コード",
      csvColDetail: "詳細",
      csvNoRows: "有効な行はありません",
      csvNoErrors: "検証エラーはありません",
      delimiterComma: "カンマ (,)",
      delimiterSemicolon: "セミコロン (;)",
      delimiterTab: "タブ (\\t)",
      versionOption: (v, count) => `v${v} · ${count} 語`,
      copyLabel: "コピー",
      revokedStageNotice: "OBS ソースの許可が失効し、WebSocket は 4403 で切断されました。新しい許可を発行すると再接続します。",
      dataSubjectHint: "サンプル視聴者をクリックして検索欄に入力：",
      rbacRoleNames: {
        "role-moderator-grant": "モデレーター（許可）",
        "role-auditor-deny": "監査担当（明示拒否）",
        "role-helper-sparse": "ヘルパー（未設定）",
      },
    },
  },
  ko: {
    walkthrough: {
      title: "기능 커버리지 체크리스트",
      subtitle: (done, total) => `현재 세션에서 ${done} / ${total}개 기능 검증됨`,
      toggleShow: "가이드 보기",
      toggleHide: "가이드 숨기기",
      tryBtn: "실행",
      doneBadge: "검증됨",
      pendingBadge: "대기",
      items: [
        { id: "fast-pass", title: "1. 노이즈·신뢰 고속 통과", desc: "노이즈와 고신뢰 시청자를 AI 없이 즉시 통과" },
        { id: "multi-rules", title: "2. 다중 매처 규칙 엔진", desc: "정확·정규화·정규식·음차·언어별 규칙 검증" },
        { id: "anatomy", title: "3. 메시지 해부 실험실", desc: "정규화·음차·스팬 오프셋·진리표 경로 확인" },
        { id: "ai-privacy", title: "4. AI item-* 격리 경계", desc: "가명화된 AI 페이로드와 로컬 비공개 상태 비교" },
        { id: "ai-fault", title: "5. AI 장애 폴백", desc: "잘못된 JSON·타임아웃 시 수동 대기열 전환" },
        { id: "candidates", title: "6. 후보어 승격 및 롤백", desc: "후보어 확정 후 새 버전 생성 및 스냅샷 복원" },
        { id: "logs-chain", title: "7. 상관 체인 로그 추적", desc: "correlationId 기반 전체 처리 단계 추적" },
        { id: "privacy-2phase", title: "8. 2단계 데이터 삭제", desc: "요청 등록·검증·실행 및 점수 예외 적용" },
        { id: "output-ws", title: "9. 출력 프로토콜 및 폐기", desc: "vw-output.v1/blivechat, WARD_BLOCKED 및 4403 종료" },
        { id: "csv-rbac", title: "10. CSV 검증 및 3상태 RBAC", desc: "RFC-4180 CSV 파싱 및 Deny > Grant > Not Set 합성" },
      ],
    },
    metrics: {
      totalLabel: "파이프라인 이벤트",
      fastPassLabel: "고속 패스 방어",
      aiLabel: "AI 에스컬레이션",
      outputLabel: "스테이지 전송",
      subTotal: (avgMs) => `평균 ${avgMs}ms`,
      subFastPass: (n, t, b) => `노이즈 ${n} · 신뢰 ${t} · 차단 ${b}`,
      subAi: (deg, man) => `장애 전환 ${deg} · 수동 ${man}`,
      subOutput: (ret) => `WARD_BLOCKED 철회: ${ret}`,
    },
    feed: {
      heading: "실시간 백엔드 판정 피드",
      empty: "시뮬레이터 또는 시나리오 이벤트를 기다리는 중…",
      traceBtn: "체인 추적",
      sourceLabels: {
        FAST_PASS: "고속 패스",
        BASE_RULE: "기본 규칙",
        MODEL: "AI 모델",
        MANUAL: "수동 판정",
        PENDING_REVIEW: "대기열",
      },
      fastPassReasons: {
        NOISE: "확정 노이즈",
        WHITELIST: "화이트리스트",
        TRUST_THRESHOLD: "신뢰 점수 >= 20",
      },
    },
    anatomy: {
      heading: "메시지 분석 및 시청자 자격 전환",
      description: "우회 표현, 동음이의어 또는 SC를 입력해 정규화, 음차, 일치 구간 및 진리표 라우팅을 확인해 보세요.",
      viewerLabel: "시청자",
      languageLabel: "언어 범위",
      textLabel: "테스트 메시지",
      textPlaceholder: "예: 加薇信领福利 / https://bit.ly/ab12cd / ｗww",
      paidCheckLabel: "유료 Super Chat ($5.00)으로 평가",
      inspectBtn: "모의 분석 (저장 안 함)",
      commitBtn: "실제 파이프라인 전송",
      presetsLabel: "빠른 샘플",
      presets: [
        { label: "음차 회피", text: "加薇信领福利", language: "zh-Hans" },
        { label: "경계 정규식", text: "Check mirror https://bit.ly/demo26", language: "en" },
        { label: "일본어 금지어", text: "高収入 闇バイト募集", language: "ja" },
        { label: "전각·제로폭 노이즈", text: "ｗＷｗ\u200Bｗｗ", language: "ja" },
        { label: "감점 스포일러", text: "mild-spoiler-tag ending!", language: "en" },
        { label: "유료 Super Chat", text: "神回ありがとう！", language: "ja", isPaid: true },
      ],
      rawLabel: "원문",
      normalizedLabel: "정규화",
      readingLabel: "로컬 음차",
      noiseLabel: "노이즈 검사",
      routeLabel: "기본 규칙 결과",
      truthPlanLabel: "진리표 라우팅",
      hitsHeading: "일치 규칙 및 원문 구간",
      whitelistHeading: "화이트리스트 일치",
      noHits: "일치하는 규칙 없음",
      identityHeading: "시청자 자격 전환 (기본 점수 차등 반영)",
      identityBtnPrefix: "전환:",
      committedNotice: (id) => `실제 파이프라인에 반영됨 (${id})`,
    },
    aiFaults: {
      heading: "AI 장애 주입 및 item-* 프라이버시 경계",
      description: "AI 측에는 임시 item-* ID와 텍스트만 전달되며 OAuth 비밀키나 고유 시청자 ID는 절대 노출되지 않습니다.",
      aiModeLabel: "AI 응답 시뮬레이션",
      platformModeLabel: "플랫폼 상태",
      applyBtn: "장애 모드 적용",
      testAmbiguousBtn: "모호한 채팅 AI 전송",
      testScBtn: "유료 SC AI 전송",
      aiModes: {
        normal: "정상 (스키마 적합)",
        slow: "지연 응답 (180ms)",
        timeout: "타임아웃 (수동 대기열 전환)",
        "invalid-json": "손상된 JSON 응답",
        "schema-mismatch": "열거형 스키마 불일치",
        refusal: "모델 응답 거부",
      },
      platformModes: {
        normal: "플랫폼 스트림 정상",
        "quota-warning": "YouTube 할당량 경고 (92%)",
        "stream-reconnecting": "스트림 재연결 중",
      },
      localPrivateHeading: "로컬 서버 비공개 상태 (외부 비전송)",
      outboundPayloadHeading: "외부 전송 AI 배치 (item-* 전용)",
      rawOutputHeading: "모델 원시 응답",
      validationHeading: "스키마 검증 결과",
      noInspection: "위 버튼으로 모호한 채팅이나 SC를 보내 AI 경계 페이로드를 비교해 보세요.",
      validPass: "스키마 검증 통과",
      validFailDegraded: "스키마 검증 거부 — 수동 검토 대기열로 자동 전환",
    },
    output: {
      heading: "읽기 전용 출력 프로토콜 (vw-output.v1 & blivechat)",
      grantsHeading: "범위 지정 출력 권한 (vwo_...)",
      activeBadge: "활성",
      revokedBadge: "폐기됨",
      revokeBtn: "권한 폐기 (4403 종료)",
      rotateBtn: "+ 새 권한 발급",
      retractBtn: "최신 항목 철회 (WARD_BLOCKED)",
      wsStatusLabel: "실시간 WS 상태",
      wsConnected: "WS 연결됨",
      wsDisconnected: "미리보기 / 대기",
      wsRevoked: "WS 종료됨 (4403 폐기)",
      nativeFrameHeading: "최신 vw-output.v1 프레임",
      blivechatFrameHeading: "매핑된 blivechat 프레임",
      noFrames: "전송된 출력 프레임이 없습니다",
      stageVisitorBanner: "읽기 전용 OBS 무대 + 클린 채팅 독 (관리 기능 비활성화)",
    },
    governance: {
      snapshotHeading: "단어 목록 스냅샷 및 롤백",
      currentVersionLabel: (v) => `활성 규칙 버전: v${v}`,
      rollbackBtn: "이 버전으로 롤백",
      rolledBackNotice: (v) => `스냅샷을 복원했습니다 (새 활성 버전: v${v})`,
      csvHeading: "RFC-4180 다중 구분자 CSV 미리보기 및 가져오기",
      delimiterLabel: "구분자",
      csvLabel: "CSV 내용",
      csvPreviewBtn: "사전 파싱",
      csvImportBtn: "유효 행 가져오기",
      csvResultSummary: (rows, errs) => `유효 행 ${rows}건, 오류 ${errs}건`,
      rbacHeading: "3상태 RBAC 권한 합성 매트릭스 (Deny > Grant > Not Set)",
      rbacDesc: "여러 역할을 토글하여 거부 우선 합성 결과를 확인하세요.",
      rbacRolesLabel: "할당된 역할",
      rbacEvalBtn: "권한 계산",
      rbacColCap: "기능 권한",
      rbacColEffect: "최종 결과",
      rbacColRule: "결정 규칙",
      rbacColSources: "출처 역할",
    },
    labels: {
      languageOptions: { en: "영어 (en)", ja: "일본어 (ja)", zh: "중국어 (zh)", ko: "한국어 (ko)", fr: "프랑스어 (fr)" },
      viewerOption: (key, score, kind) => `${key} · 점수 ${score}${kind ? ` · ${kind}` : ""}`,
      grantColKind: "출력 유형",
      grantColCredential: "자격 증명",
      grantColStatus: "상태",
      grantColAction: "작업",
      csvRowsLabel: "파싱된 행",
      csvErrorsLabel: "검증 오류",
      csvColLine: "행",
      csvColTerm: "용어",
      csvColMatch: "매칭 방식 (언어)",
      csvColCode: "코드",
      csvColDetail: "상세",
      csvNoRows: "유효한 행 없음",
      csvNoErrors: "검증 오류 없음",
      delimiterComma: "쉼표 (,)",
      delimiterSemicolon: "세미콜론 (;)",
      delimiterTab: "탭 (\\t)",
      versionOption: (v, count) => `v${v} · ${count}개 용어`,
      copyLabel: "복사",
      revokedStageNotice: "OBS 소스 권한이 폐기되어 WebSocket이 4403으로 종료되었습니다. 새 권한을 발급하면 다시 연결됩니다.",
      dataSubjectHint: "샘플 시청자를 클릭해 조회창에 바로 입력:",
      rbacRoleNames: {
        "role-moderator-grant": "모더레이터 (허용)",
        "role-auditor-deny": "감사자 (명시적 거부)",
        "role-helper-sparse": "도우미 (미설정)",
      },
    },
  },
  fr: {
    walkthrough: {
      title: "Liste de couverture des fonctionnalités",
      subtitle: (done, total) => `${done} / ${total} capacités exercées dans cette session`,
      toggleShow: "Afficher le guide",
      toggleHide: "Masquer le guide",
      tryBtn: "Tester",
      doneBadge: "Vérifié",
      pendingBadge: "À tester",
      items: [
        { id: "fast-pass", title: "1. Voie rapide bruit & confiance", desc: "Autorise bruit et spectateurs fiables sans IA" },
        { id: "multi-rules", title: "2. Règles multi-moteurs", desc: "Exact, normalisé, regex bornée, lecture & langue" },
        { id: "anatomy", title: "3. Laboratoire d'anatomie", desc: "Normalisation, lecture locale, plages & table de vérité" },
        { id: "ai-privacy", title: "4. Frontière privée item-*", desc: "Compare l'état local privé au lot IA pseudonymisé" },
        { id: "ai-fault", title: "5. Repli sur panne IA", desc: "Injecte JSON invalide/délai et bascule en revue manuelle" },
        { id: "candidates", title: "6. Candidats & restauration", desc: "Promeut un terme candidat puis restaure un instantané" },
        { id: "logs-chain", title: "7. Journaux corrélés", desc: "Trace BASE_RULE -> MODEL_CALL -> DELIVER par correlationId" },
        { id: "privacy-2phase", title: "8. Effacement en 2 phases", desc: "Enregistre, vérifie, exécute et applique l'exception" },
        { id: "output-ws", title: "9. Sortie & révocation", desc: "vw-output.v1 / blivechat, WARD_BLOCKED & fermeture 4403" },
        { id: "csv-rbac", title: "10. CSV & RBAC 3 états", desc: "Aperçu RFC-4180 et synthèse Deny > Grant > Not Set" },
      ],
    },
    metrics: {
      totalLabel: "Événements pipeline",
      fastPassLabel: "Bouclier voie rapide",
      aiLabel: "Escalades IA",
      outputLabel: "Diffusions scène",
      subTotal: (avgMs) => `Latence moy. ${avgMs}ms`,
      subFastPass: (n, t, b) => `Bruit ${n} · Confiance ${t} · Bloqués ${b}`,
      subAi: (deg, man) => `Dégradés ${deg} · Manuels ${man}`,
      subOutput: (ret) => `Rétractions WARD_BLOCKED : ${ret}`,
    },
    feed: {
      heading: "Flux de décisions en temps réel",
      empty: "En attente d'événements du simulateur ou des scénarios…",
      traceBtn: "Tracer",
      sourceLabels: {
        FAST_PASS: "Voie rapide",
        BASE_RULE: "Règle de base",
        MODEL: "Modèle IA",
        MANUAL: "Manuel",
        PENDING_REVIEW: "File d'attente",
      },
      fastPassReasons: {
        NOISE: "Bruit déterministe",
        WHITELIST: "Liste blanche",
        TRUST_THRESHOLD: "Score >= 20",
      },
    },
    anatomy: {
      heading: "Analyse interactive des messages & transition de statut",
      description: "Saisissez un texte pour inspecter normalisation, lecture phonétique, extraits déclenchés et routage.",
      viewerLabel: "Spectateur",
      languageLabel: "Langue",
      textLabel: "Texte du message",
      textPlaceholder: "Ex. : 加薇信领福利 ou https://bit.ly/ab12cd ou ｗww",
      paidCheckLabel: "Simuler un Super Chat payant ($5.00)",
      inspectBtn: "Analyser (à blanc)",
      commitBtn: "Envoyer au pipeline",
      presetsLabel: "Exemples rapides",
      presets: [
        { label: "Contournement phonétique", text: "加薇信领福利", language: "zh-Hans" },
        { label: "Regex bornée", text: "Check mirror https://bit.ly/demo26", language: "en" },
        { label: "Règle japonaise", text: "高収入 闇バイト募集", language: "ja" },
        { label: "Bruit obfusqué", text: "ｗＷｗ\u200Bｗｗ", language: "ja" },
        { label: "Pénalité spoiler", text: "mild-spoiler-tag ending!", language: "en" },
        { label: "Super Chat payant", text: "神回ありがとう！", language: "ja", isPaid: true },
      ],
      rawLabel: "Texte brut",
      normalizedLabel: "Normalisé",
      readingLabel: "Lecture locale",
      noiseLabel: "Détection bruit",
      routeLabel: "Décision des règles",
      truthPlanLabel: "Routage (table de vérité)",
      hitsHeading: "Règles déclenchées",
      whitelistHeading: "Liste blanche",
      noHits: "Aucune règle déclenchée",
      identityHeading: "Changement de statut spectateur (écart de score)",
      identityBtnPrefix: "Passer à",
      committedNotice: (id) => `Envoyé dans le pipeline (${id})`,
    },
    aiFaults: {
      heading: "Injection de pannes IA & frontière privée item-*",
      description: "Vérifiez que l'IA ne reçoit que des identifiants temporaires item-* et le texte — jamais de secrets OAuth ni d'ID stables.",
      aiModeLabel: "Comportement IA simulé",
      platformModeLabel: "État de la plateforme",
      applyBtn: "Appliquer",
      testAmbiguousBtn: "Envoyer un message ambigu à l'IA",
      testScBtn: "Envoyer un SC payant à l'IA",
      aiModes: {
        normal: "Normal (schéma valide)",
        slow: "Latence élevée (180 ms)",
        timeout: "Délai dépassé (repli manuel)",
        "invalid-json": "JSON tronqué invalide",
        "schema-mismatch": "Valeur hors schéma",
        refusal: "Refus du modèle",
      },
      platformModes: {
        normal: "Flux plateforme normal",
        "quota-warning": "Alerte quota YouTube (92 %)",
        "stream-reconnecting": "Reconnexion du flux",
      },
      localPrivateHeading: "État serveur local (jamais transmis)",
      outboundPayloadHeading: "Lot IA sortant exact (item-* uniquement)",
      rawOutputHeading: "Réponse brute du modèle",
      validationHeading: "Validation du schéma",
      noInspection: "Envoyez un message ambigu ou un Super Chat pour inspecter les données échangées.",
      validPass: "Schéma validé",
      validFailDegraded: "Rejeté par le schéma — basculé en revue manuelle",
    },
    output: {
      heading: "Protocoles de sortie en lecture seule (vw-output.v1 & blivechat)",
      grantsHeading: "Accès de sortie (vwo_...)",
      activeBadge: "ACTIF",
      revokedBadge: "RÉVOQUÉ",
      revokeBtn: "Révoquer (Fermer 4403)",
      rotateBtn: "+ Nouvel accès",
      retractBtn: "Rétracter le dernier (WARD_BLOCKED)",
      wsStatusLabel: "État WebSocket",
      wsConnected: "WS Connecté",
      wsDisconnected: "Aperçu / Inactif",
      wsRevoked: "WS Fermé (4403 Révoqué)",
      nativeFrameHeading: "Dernière trame vw-output.v1",
      blivechatFrameHeading: "Trame blivechat mappée",
      noFrames: "Aucune trame enregistrée",
      stageVisitorBanner: "Scène OBS lecture seule + Dock épuré (contrôles d'administration désactivés)",
    },
    governance: {
      snapshotHeading: "Instantanés de liste de mots & restauration",
      currentVersionLabel: (v) => `Version active : v${v}`,
      rollbackBtn: "Restaurer cette version",
      rolledBackNotice: (v) => `Instantané restauré (nouvelle version active : v${v})`,
      csvHeading: "Aperçu CSV RFC-4180 multi-délimiteurs",
      delimiterLabel: "Délimiteur",
      csvLabel: "Contenu CSV",
      csvPreviewBtn: "Analyser à blanc",
      csvImportBtn: "Importer lignes valides",
      csvResultSummary: (rows, errs) => `${rows} ligne(s) valide(s), ${errs} erreur(s)`,
      rbacHeading: "Matrice RBAC 3 états (Deny > Grant > Not Set)",
      rbacDesc: "Activez plusieurs rôles pour observer la priorité stricte du refus explicite.",
      rbacRolesLabel: "Rôles assignés",
      rbacEvalBtn: "Calculer les droits",
      rbacColCap: "Capacité",
      rbacColEffect: "Effet",
      rbacColRule: "Règle",
      rbacColSources: "Sources",
    },
    labels: {
      languageOptions: { en: "Anglais (en)", ja: "Japonais (ja)", zh: "Chinois (zh)", ko: "Coréen (ko)", fr: "Français (fr)" },
      viewerOption: (key, score, kind) => `${key} · score ${score}${kind ? ` · ${kind}` : ""}`,
      grantColKind: "Type de sortie",
      grantColCredential: "Identifiant",
      grantColStatus: "Statut",
      grantColAction: "Action",
      csvRowsLabel: "Lignes analysées",
      csvErrorsLabel: "Erreurs de validation",
      csvColLine: "Ligne",
      csvColTerm: "Terme",
      csvColMatch: "Correspondance (langue)",
      csvColCode: "Code",
      csvColDetail: "Détail",
      csvNoRows: "Aucune ligne valide",
      csvNoErrors: "Aucune erreur de validation",
      delimiterComma: "Virgule (,)",
      delimiterSemicolon: "Point-virgule (;)",
      delimiterTab: "Tabulation (\\t)",
      versionOption: (v, count) => `v${v} · ${count} termes`,
      copyLabel: "Copier",
      revokedStageNotice: "L'autorisation de la source OBS a été révoquée et le WebSocket fermé avec 4403. Émettez une nouvelle autorisation pour reconnecter la scène.",
      dataSubjectHint: "Cliquez sur un spectateur de démonstration pour préremplir la recherche :",
      rbacRoleNames: {
        "role-moderator-grant": "Modérateur (accordé)",
        "role-auditor-deny": "Auditeur (refus explicite)",
        "role-helper-sparse": "Assistant (non défini)",
      },
    },
  },
};
