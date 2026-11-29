import type { DemoRole, ScenarioId } from "../pages/sandbox/api";
import type { VoxWardLocale } from "./types";

export interface SandboxCopy {
  readonly bannerLabel: string;
  readonly bannerStateLabel: string;
  readonly pageTitle: string;
  readonly pageDescription: string;
  readonly workbenchAria: string;
  readonly consoleAria: string;
  readonly consoleHeading: string;
  readonly resetButton: string;
  readonly roleSwitcherAria: string;
  readonly roles: Readonly<Record<DemoRole, string>>;
  readonly scenariosAria: string;
  readonly scenarios: Readonly<Record<ScenarioId, string>>;
  readonly disabledStageViewer: string;
  readonly disabledNoPrivacy: string;
  readonly streamTitle: string;
  readonly streamRunning: string;
  readonly streamPaused: string;
  readonly streamCounts: (chatCount: number, scCount: number) => string;
  readonly nextScCountdown: (sec: number) => string;
  readonly pauseStreamBtn: string;
  readonly resumeStreamBtn: string;
  readonly pushScNowBtn: string;
  readonly chatCadenceLabel: string;
  readonly scIntervalLabel: string;
  readonly chatCadences: Readonly<Record<number, string>>;
  readonly scIntervals: Readonly<Record<number, string>>;
  readonly viewerDeniedTitle: string;
  readonly viewerDeniedDesc: string;
  readonly tabsAria: string;
  readonly tabs: {
    readonly moderation: string;
    readonly dock: string;
    readonly overlay: string;
    readonly data: string;
    readonly subjects: string;
    readonly anatomy: string;
    readonly logs: string;
    readonly ai: string;
    readonly governance: string;
  };
  /** Compact labels for the 9-tab navigation (full titles in `tabs` are used as panel headings and tooltips). */
  readonly tabLabels: SandboxCopy["tabs"];
  readonly dataRoleHintTitle: string;
  readonly dataRoleHintDesc: string;
  readonly dataRoleHintBtn: string;
  readonly noModRoleTitle: string;
  readonly noModRoleDesc: string;
  readonly subjectsHeading: string;
  readonly subjectsTableLabel: string;
  readonly colSubject: string;
  readonly colScore: string;
  readonly colGen: string;
  readonly colException: string;
  readonly exceptionActive: string;
  readonly exceptionNormal: string;
  readonly emptySubjects: string;
  readonly errors: {
    readonly connect: string;
    readonly scenario: string;
    readonly decide: string;
    readonly reset: string;
  };
  readonly dockChannelName: string;
  readonly retentionCategory: string;
}

export const SANDBOX_COPY: Readonly<Record<VoxWardLocale, SandboxCopy>> = {
  en: {
    bannerLabel: "SYNTHETIC SANDBOX · Simulated demo environment (no real platform data)",
    bannerStateLabel: "Synthetic Env",
    pageTitle: "Interactive Sandbox",
    pageDescription:
      "Test live moderation, Super Chat translation, score rejudgement, privacy deletion, and 4-role RBAC right inside the production workbenches.",
    workbenchAria: "Sandbox Workspace",
    consoleAria: "Sandbox Controls",
    consoleHeading: "Role & Scenario Controller",
    resetButton: "Reset Sandbox",
    roleSwitcherAria: "Demo role switcher",
    roles: {
      DEMO_STREAMER: "Streamer View",
      DEMO_MODERATOR: "Moderator View",
      DEMO_PRIVACY_AUDITOR: "Data Auditor",
      DEMO_STAGE_VIEWER: "Stage Visitor",
    },
    scenariosAria: "Preset demo scenarios",
    scenarios: {
      "normal-scoring": "1. Normal Chat Scoring",
      "spam-toxicity-block": "2. Spam & Toxicity Block",
      "superchat-translation": "3. SC Translation & Tiers",
      "manual-review": "4. Queue Manual Review",
      "privacy-delete": "5. Delete Data Request",
      "privacy-delete-and-except": "6. Delete & Score Exception",
    },
    disabledStageViewer: "Stage Visitor role cannot trigger backend scenarios",
    disabledNoPrivacy: "Current demo role lacks data compliance permission",
    streamTitle: "Live Stream Simulator",
    streamRunning: "Stream Running",
    streamPaused: "Stream Paused",
    streamCounts: (c, s) => `Chat ${c} / SC ${s}`,
    nextScCountdown: (sec) => `Next SC in ~${sec}s`,
    pauseStreamBtn: "Pause Stream",
    resumeStreamBtn: "Resume Stream",
    pushScNowBtn: "+ Push SC Now",
    chatCadenceLabel: "Chat Cadence",
    scIntervalLabel: "SC Interval",
    chatCadences: {
      2500: "Calm (every 2.5s)",
      1400: "Standard (every 1.4s)",
      800: "Busy (every 0.8s)",
    },
    scIntervals: {
      5000: "Frequent (every 5s)",
      8000: "Standard (every 8s)",
      15000: "Relaxed (every 15s)",
    },
    viewerDeniedTitle: "Backend modules hidden by Stage Visitor policy",
    viewerDeniedDesc:
      "Stage Visitor has read-only access to the public stage; moderation, data compliance, and scenario triggers are hidden. Switch roles above to explore operator views.",
    tabsAria: "Sandbox formal workbench tabs",
    tabs: {
      moderation: "Moderation Workbench",
      dock: "Pure Danmaku Dock Preview",
      overlay: "OBS Overlay Stage Preview",
      data: "Data Compliance Workbench",
      subjects: "Viewer Trust Scores",
      anatomy: "Message Anatomy Lab",
      logs: "Audit & Trace Logs",
      ai: "AI Faults & Privacy Payload",
      governance: "Wordlist, CSV & RBAC",
    },
    tabLabels: {
      moderation: "Moderation",
      dock: "Danmaku Dock",
      overlay: "OBS & Output",
      data: "Data Deletion",
      subjects: "Viewer Scores",
      anatomy: "Anatomy Lab",
      logs: "Trace Logs",
      ai: "AI & Privacy",
      governance: "Wordlist & RBAC",
    },
    dataRoleHintTitle: "Data deletion runs under the Data Auditor role",
    dataRoleHintDesc:
      "This role does not include data-compliance permissions. Switch to Data Auditor to register, verify, and run a two-phase deletion (with an optional score exception) against the live sandbox backend.",
    dataRoleHintBtn: "Switch to Data Auditor",
    noModRoleTitle: "Moderation unavailable for Data Auditor role",
    noModRoleDesc: "Switch to Streamer View or Moderator View above to use the live moderation workbench.",
    subjectsHeading: "Synthetic Viewer Trust Scores (In-Memory)",
    subjectsTableLabel: "Synthetic viewer scores table",
    colSubject: "Viewer Ref",
    colScore: "Trust Score",
    colGen: "Generation",
    colException: "Exception",
    exceptionActive: "Score Exception Active",
    exceptionNormal: "Normal Scoring",
    emptySubjects: "No synthetic viewers yet",
    errors: {
      connect: "Unable to connect to the local sandbox engine.",
      scenario: "Failed to trigger demo scenario.",
      decide: "Failed to submit sandbox review decision.",
      reset: "Failed to reset sandbox state.",
    },
    dockChannelName: "Synthetic Demo Room",
    retentionCategory: "Sandbox Synthetic Score Ledger",
  },
  "zh-CN": {
    bannerLabel: "SYNTHETIC SANDBOX · 合成演示环境（非真实平台数据）",
    bannerStateLabel: "合成环境",
    pageTitle: "交互演练沙盒",
    pageDescription:
      "在真实工作台中体验实时审核、Super Chat 翻译、拦截重判、两阶段数据删除与四角色权限隔离。",
    workbenchAria: "演示沙盒工作区",
    consoleAria: "沙盒演示控制台",
    consoleHeading: "演示角色与预设场景",
    resetButton: "重置沙盒",
    roleSwitcherAria: "演示角色切换",
    roles: {
      DEMO_STREAMER: "主播视角",
      DEMO_MODERATOR: "房管视角",
      DEMO_PRIVACY_AUDITOR: "数据合规员",
      DEMO_STAGE_VIEWER: "舞台访客",
    },
    scenariosAria: "预设业务演示场景",
    scenarios: {
      "normal-scoring": "1. 正常弹幕加分",
      "spam-toxicity-block": "2. 刷屏与恶意拦截",
      "superchat-translation": "3. SC 翻译与金额档位",
      "manual-review": "4. 送入人工待审队列",
      "privacy-delete": "5. 发起仅删数据请求",
      "privacy-delete-and-except": "6. 删除数据并豁免计分",
    },
    disabledStageViewer: "「舞台访客」为只读角色，无法触发预设场景",
    disabledNoPrivacy: "当前角色无数据合规权限，请先切换为「数据合规员」",
    streamTitle: "实时弹幕流模拟器",
    streamRunning: "弹幕流运行中",
    streamPaused: "弹幕流已暂停",
    streamCounts: (c, s) => `弹幕 ${c} / SC ${s}`,
    nextScCountdown: (sec) => `下一条 SC 约 ${sec} 秒后到达`,
    pauseStreamBtn: "暂停弹幕流",
    resumeStreamBtn: "继续弹幕流",
    pushScNowBtn: "+ 立即发送一条 SC",
    chatCadenceLabel: "弹幕频率",
    scIntervalLabel: "SC 间隔",
    chatCadences: {
      2500: "舒缓（每 2.5 秒）",
      1400: "标准（每 1.4 秒）",
      800: "热闹（每 0.8 秒）",
    },
    scIntervals: {
      5000: "高频（每 5 秒）",
      8000: "标准（每 8 秒）",
      15000: "舒缓（每 15 秒）",
    },
    viewerDeniedTitle: "当前角色仅开放公开舞台视图",
    viewerDeniedDesc:
      "「舞台访客」仅拥有 OBS 投屏与纯净弹幕姬的只读视图，审核裁决、数据合规与场景触发均已隐藏。可在上方切换其他演示角色体验后台功能。",
    tabsAria: "沙盒复用的正式业务工作台",
    tabs: {
      moderation: "实时审核工作台",
      dock: "纯净弹幕姬预览",
      overlay: "OBS 投屏与输出协议",
      data: "数据合规与删除",
      subjects: "观众信任积分",
      anatomy: "消息解析与身份演练",
      logs: "关联日志与链路追踪",
      ai: "AI 故障注入与隐私边界",
      governance: "词库快照、CSV 与权限合成",
    },
    tabLabels: {
      moderation: "审核台",
      dock: "弹幕姬",
      overlay: "OBS 与输出",
      data: "数据删除",
      subjects: "观众积分",
      anatomy: "消息解析",
      logs: "链路日志",
      ai: "AI 与隐私",
      governance: "词库与权限",
    },
    dataRoleHintTitle: "请切换至「数据合规员」执行数据删除",
    dataRoleHintDesc: "当前演示角色没有数据处理权限。切换为「数据合规员」后，可在真实沙盒后端完整体验登记、核验与执行两阶段删除（含可选计分例外）。",
    dataRoleHintBtn: "切换为数据合规员",
    noModRoleTitle: "「数据合规员」不具备实时审核权限",
    noModRoleDesc: "职责分离策略下，数据合规员无法查看或裁决实时待审队列。请在上方切回「主播视角」或「房管视角」。",
    subjectsHeading: "沙盒观众实时信任分（内存态）",
    subjectsTableLabel: "演示观众积分表",
    colSubject: "观众标识",
    colScore: "信任分",
    colGen: "状态版本",
    colException: "例外状态",
    exceptionActive: "已豁免计分",
    exceptionNormal: "正常计分",
    emptySubjects: "暂无演示观众数据",
    errors: {
      connect: "无法连接本地演示沙盒引擎，请确认沙盒服务已运行。",
      scenario: "触发演示场景失败。",
      decide: "演示审阅提交失败。",
      reset: "重置沙盒失败。",
    },
    dockChannelName: "演练虚拟频道",
    retentionCategory: "沙盒合成积分流水",
  },
  ja: {
    bannerLabel: "SYNTHETIC SANDBOX · 合成デモ環境（実プラットフォームデータなし）",
    bannerStateLabel: "合成環境",
    pageTitle: "インタラクティブサンドボックス",
    pageDescription:
      "本番ワークベンチをそのまま使い、モデレーション、SC 翻訳、再判定、データ削除、4 ロール権限制御を検証できます。",
    workbenchAria: "サンドボックスワークスペース",
    consoleAria: "サンドボックス操作パネル",
    consoleHeading: "ロール＆シナリオコントローラー",
    resetButton: "サンドボックスを初期化",
    roleSwitcherAria: "デモロール切り替え",
    roles: {
      DEMO_STREAMER: "配信者ビュー",
      DEMO_MODERATOR: "モデレータービュー",
      DEMO_PRIVACY_AUDITOR: "データ監査担当",
      DEMO_STAGE_VIEWER: "ステージ閲覧者",
    },
    scenariosAria: "プリセットデモシナリオ",
    scenarios: {
      "normal-scoring": "1. 通常コメント加点",
      "spam-toxicity-block": "2. スパム・有害ブロック",
      "superchat-translation": "3. SC 翻訳＆ティア表示",
      "manual-review": "4. 手動審査キューへ追加",
      "privacy-delete": "5. データ削除リクエスト",
      "privacy-delete-and-except": "6. データ削除＋採点例外",
    },
    disabledStageViewer: "ステージ閲覧者ロールはシナリオを実行できません",
    disabledNoPrivacy: "現在のロールにはデータ管理権限がありません",
    streamTitle: "ライブコメントシミュレーター",
    streamRunning: "配信中",
    streamPaused: "一時停止中",
    streamCounts: (c, s) => `チャット ${c} / SC ${s}`,
    nextScCountdown: (sec) => `次の SC まで約 ${sec} 秒`,
    pauseStreamBtn: "ストリーム一時停止",
    resumeStreamBtn: "ストリーム再開",
    pushScNowBtn: "+ 今すぐ SC を追加",
    chatCadenceLabel: "コメント間隔",
    scIntervalLabel: "SC 出現間隔",
    chatCadences: {
      2500: "ゆったり（2.5秒間隔）",
      1400: "標準（1.4秒間隔）",
      800: "活発（0.8秒間隔）",
    },
    scIntervals: {
      5000: "高頻度（5秒間隔）",
      8000: "標準（8秒間隔）",
      15000: "ゆったり（15秒間隔）",
    },
    viewerDeniedTitle: "ステージ閲覧者ポリシーにより管理機能は非表示です",
    viewerDeniedDesc:
      "「ステージ閲覧者」は公開ステージの読み取りのみ許可されています。管理画面を体験するには上部で別ロールを選択してください。",
    tabsAria: "サンドボックス用本番ワークベンチタブ",
    tabs: {
      moderation: "審査ワークベンチ",
      dock: "シンプルコメントビュー",
      overlay: "OBS オーバーレイプレビュー",
      data: "データコンプライアンス",
      subjects: "視聴者信頼スコア",
      anatomy: "メッセージ解析ラボ",
      logs: "監査・相関トレースログ",
      ai: "AI 障害注入＆プライバシー境界",
      governance: "単語リスト・CSV・RBAC",
    },
    tabLabels: {
      moderation: "審査",
      dock: "コメントドック",
      overlay: "OBS・出力",
      data: "データ削除",
      subjects: "視聴者スコア",
      anatomy: "解析ラボ",
      logs: "トレースログ",
      ai: "AI・プライバシー",
      governance: "単語・RBAC",
    },
    dataRoleHintTitle: "データ削除は「データ監査担当」ロールで実行します",
    dataRoleHintDesc:
      "現在のデモロールにはデータ処理権限がありません。データ監査担当に切り替えると、実バックエンドで登録・確認・実行の 2 段階削除（スコア例外を含む）を試せます。",
    dataRoleHintBtn: "データ監査担当に切り替え",
    noModRoleTitle: "「データ監査担当」には審査権限がありません",
    noModRoleDesc: "「配信者ビュー」または「モデレータービュー」に切り替えて審査ワークベンチをお試しください。",
    subjectsHeading: "視聴者信頼スコア（インメモリ）",
    subjectsTableLabel: "視聴者スコア一覧",
    colSubject: "視聴者 ID",
    colScore: "信頼スコア",
    colGen: "処理世代",
    colException: "例外ステータス",
    exceptionActive: "スコア例外適用",
    exceptionNormal: "通常採点",
    emptySubjects: "デモ視聴者データはまだありません",
    errors: {
      connect: "ローカルサンドボックスエンジンに接続できません。",
      scenario: "デモシナリオの実行に失敗しました。",
      decide: "サンドボックス判定の送信に失敗しました。",
      reset: "サンドボックスのリセットに失敗しました。",
    },
    dockChannelName: "サンドボックス仮想チャンネル",
    retentionCategory: "サンドボックス合成スコア台帳",
  },
  ko: {
    bannerLabel: "SYNTHETIC SANDBOX · 합성 데모 환경 (실제 플랫폼 데이터 없음)",
    bannerStateLabel: "합성 환경",
    pageTitle: "인터랙티브 샌드박스",
    pageDescription:
      "실제 운영 워크벤치에서 실시간 검토, Super Chat 번역, 차단 재판정, 2단계 데이터 삭제 및 4가지 역할 권한 분리를 직접 체험해 보세요.",
    workbenchAria: "샌드박스 작업 영역",
    consoleAria: "샌드박스 데모 콘솔",
    consoleHeading: "역할 및 시나리오 제어판",
    resetButton: "샌드박스 초기화",
    roleSwitcherAria: "데모 역할 전환",
    roles: {
      DEMO_STREAMER: "스트리머 뷰",
      DEMO_MODERATOR: "모더레이터 뷰",
      DEMO_PRIVACY_AUDITOR: "데이터 감사자",
      DEMO_STAGE_VIEWER: "스테이지 방문자",
    },
    scenariosAria: "사전 설정 데모 시나리오",
    scenarios: {
      "normal-scoring": "1. 일반 채팅 점수 반영",
      "spam-toxicity-block": "2. 스팸 및 악성 차단",
      "superchat-translation": "3. SC 번역 및 등급 표시",
      "manual-review": "4. 수동 검토 대기열 추가",
      "privacy-delete": "5. 데이터 삭제 요청 등록",
      "privacy-delete-and-except": "6. 삭제 및 점수 예외 등록",
    },
    disabledStageViewer: "스테이지 방문자 역할은 백엔드 시나리오를 실행할 수 없습니다",
    disabledNoPrivacy: "현재 역할에 데이터 컴플라이언스 권한이 없습니다",
    streamTitle: "실시간 채팅 시뮬레이터",
    streamRunning: "실행 중",
    streamPaused: "일시정지됨",
    streamCounts: (c, s) => `채팅 ${c} / SC ${s}`,
    nextScCountdown: (sec) => `다음 SC까지 약 ${sec}초`,
    pauseStreamBtn: "스트림 일시정지",
    resumeStreamBtn: "스트림 재개",
    pushScNowBtn: "+ 즉시 SC 추가",
    chatCadenceLabel: "채팅 빈도",
    scIntervalLabel: "SC 간격",
    chatCadences: {
      2500: "여유 (2.5초마다)",
      1400: "표준 (1.4초마다)",
      800: "활발 (0.8초마다)",
    },
    scIntervals: {
      5000: "고빈도 (5초마다)",
      8000: "표준 (8초마다)",
      15000: "여유 (15초마다)",
    },
    viewerDeniedTitle: "현재 역할 정책에 의해 백엔드 기능이 제한되었습니다",
    viewerDeniedDesc:
      "「스테이지 방문자」는 공개 스테이지 읽기 전용 화면만 볼 수 있습니다. 운영자 화면을 보려면 위에서 역할을 전환하세요.",
    tabsAria: "샌드박스 정식 워크벤치 탭",
    tabs: {
      moderation: "실시간 검토 워크벤치",
      dock: "클린 채팅 독 미리보기",
      overlay: "OBS 오버레이 미리보기",
      data: "데이터 컴플라이언스",
      subjects: "시청자 신뢰 점수",
      anatomy: "메시지 분석 및 자격 전환",
      logs: "감사 및 상관 추적 로그",
      ai: "AI 장애 주입 및 프라이버시 경계",
      governance: "단어 목록·CSV·RBAC",
    },
    tabLabels: {
      moderation: "검토",
      dock: "채팅 독",
      overlay: "OBS·출력",
      data: "데이터 삭제",
      subjects: "시청자 점수",
      anatomy: "메시지 분석",
      logs: "추적 로그",
      ai: "AI·프라이버시",
      governance: "단어·RBAC",
    },
    dataRoleHintTitle: "데이터 삭제는 「데이터 감사자」 역할에서 실행됩니다",
    dataRoleHintDesc:
      "현재 데모 역할에는 데이터 처리 권한이 없습니다. 데이터 감사자로 전환하면 실제 백엔드에서 등록·검증·실행의 2단계 삭제(점수 예외 포함)를 체험할 수 있습니다.",
    dataRoleHintBtn: "데이터 감사자로 전환",
    noModRoleTitle: "「데이터 감사자」 역할에는 검토 권한이 없습니다",
    noModRoleDesc: "실시간 검토 워크벤치를 보려면 「스트리머 뷰」 또는 「모더레이터 뷰」로 전환하세요.",
    subjectsHeading: "시청자 실시간 신뢰 점수 (인메모리)",
    subjectsTableLabel: "시청자 신뢰 점수 표",
    colSubject: "시청자 ID",
    colScore: "신뢰 점수",
    colGen: "처리 세대",
    colException: "예외 상태",
    exceptionActive: "점수 예외 적용됨",
    exceptionNormal: "정상 점수 산정",
    emptySubjects: "시뮬레이션된 시청자 데이터가 없습니다",
    errors: {
      connect: "로컬 샌드박스 엔진에 연결할 수 없습니다.",
      scenario: "데모 시나리오 실행에 실패했습니다.",
      decide: "검토 판정 제출에 실패했습니다.",
      reset: "샌드박스 초기화에 실패했습니다.",
    },
    dockChannelName: "샌드박스 가상 채널",
    retentionCategory: "샌드박스 합성 점수 원장",
  },
  fr: {
    bannerLabel: "SYNTHETIC SANDBOX · Environnement simulé (aucune donnée réelle)",
    bannerStateLabel: "Env. simulé",
    pageTitle: "Bac à sable interactif",
    pageDescription:
      "Testez en conditions réelles la modération en direct, la traduction Super Chat, la réévaluation, l'effacement en 2 phases et les 4 rôles RBAC.",
    workbenchAria: "Espace bac à sable",
    consoleAria: "Console du bac à sable",
    consoleHeading: "Rôle de démonstration et scénarios",
    resetButton: "Réinitialiser",
    roleSwitcherAria: "Sélecteur de rôle démo",
    roles: {
      DEMO_STREAMER: "Vue Streameur",
      DEMO_MODERATOR: "Vue Modérateur",
      DEMO_PRIVACY_AUDITOR: "Auditeur données",
      DEMO_STAGE_VIEWER: "Visiteur scène",
    },
    scenariosAria: "Scénarios prédéfinis",
    scenarios: {
      "normal-scoring": "1. Notation normale",
      "spam-toxicity-block": "2. Blocage spam & toxicité",
      "superchat-translation": "3. Traduction SC & paliers",
      "manual-review": "4. File d'attente manuelle",
      "privacy-delete": "5. Demande d'effacement",
      "privacy-delete-and-except": "6. Effacement & exception",
    },
    disabledStageViewer: "Le rôle Visiteur scène ne peut pas déclencher de scénarios",
    disabledNoPrivacy: "Ce rôle n'inclut pas l'autorisation de conformité des données",
    streamTitle: "Simulateur de flux en direct",
    streamRunning: "Flux actif",
    streamPaused: "Flux en pause",
    streamCounts: (c, s) => `Messages ${c} / SC ${s}`,
    nextScCountdown: (sec) => `Prochain SC dans ~${sec}s`,
    pauseStreamBtn: "Mettre en pause",
    resumeStreamBtn: "Reprendre le flux",
    pushScNowBtn: "+ Envoyer un SC",
    chatCadenceLabel: "Cadence du chat",
    scIntervalLabel: "Intervalle SC",
    chatCadences: {
      2500: "Calme (toutes les 2,5 s)",
      1400: "Standard (toutes les 1,4 s)",
      800: "Intense (toutes les 0,8 s)",
    },
    scIntervals: {
      5000: "Fréquent (5 s)",
      8000: "Standard (8 s)",
      15000: "Espacé (15 s)",
    },
    viewerDeniedTitle: "Outils d'administration masqués pour ce rôle",
    viewerDeniedDesc:
      "Le rôle Visiteur scène ne dispose que de la vue publique en lecture seule. Changez de rôle ci-dessus pour accéder aux vues opérateur.",
    tabsAria: "Vues officielles réutilisées",
    tabs: {
      moderation: "Atelier de modération",
      dock: "Aperçu du Dock épuré",
      overlay: "Aperçu scène OBS & sortie",
      data: "Conformité des données",
      subjects: "Scores de confiance",
      anatomy: "Atelier d'analyse des messages",
      logs: "Journaux d'audit & traçage",
      ai: "Pannes IA & confidentialité",
      governance: "Listes de termes, CSV & RBAC",
    },
    tabLabels: {
      moderation: "Modération",
      dock: "Dock",
      overlay: "OBS & sortie",
      data: "Suppression",
      subjects: "Scores",
      anatomy: "Analyse",
      logs: "Traçage",
      ai: "IA & vie privée",
      governance: "Listes & RBAC",
    },
    dataRoleHintTitle: "L'effacement des données s'effectue avec le rôle Auditeur données",
    dataRoleHintDesc:
      "Ce rôle de démonstration ne permet pas de traiter les données personnelles. Passez à Auditeur données pour enregistrer, vérifier et exécuter un effacement en deux phases (avec exception de score).",
    dataRoleHintBtn: "Passer à Auditeur données",
    noModRoleTitle: "Modération non disponible pour le rôle Auditeur données",
    noModRoleDesc: "Passez à Vue Streameur ou Vue Modérateur ci-dessus pour accéder à l'atelier de modération.",
    subjectsHeading: "Scores de confiance en direct (en mémoire)",
    subjectsTableLabel: "Tableau des scores spectateurs",
    colSubject: "Identifiant spectateur",
    colScore: "Score",
    colGen: "Version",
    colException: "Exception",
    exceptionActive: "Exception active",
    exceptionNormal: "Notation normale",
    emptySubjects: "Aucun spectateur enregistré",
    errors: {
      connect: "Impossible de joindre le moteur de bac à sable local.",
      scenario: "Échec du déclenchement du scénario.",
      decide: "Échec de l'envoi de la décision.",
      reset: "Échec de la réinitialisation du bac à sable.",
    },
    dockChannelName: "Chaîne démo simulée",
    retentionCategory: "Registre de scores simulé",
  },
};
