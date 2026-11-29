import type { IdentityKind, ScPayment } from "@voxward/contracts";

export const SANDBOX_CHANNEL_ID = "sandbox-ch-01";
export const SANDBOX_BANNER = "SYNTHETIC SANDBOX · 合成演示环境（非真实平台数据）";

export type ScenarioId =
  | "normal-scoring"
  | "spam-toxicity-block"
  | "superchat-translation"
  | "manual-review"
  | "privacy-delete"
  | "privacy-delete-and-except";

export interface SyntheticChatEvent {
  readonly messageId: string;
  readonly channelId: string;
  readonly subjectKey: string;
  readonly displayName: string;
  readonly identityKind: IdentityKind;
  readonly text: string;
  readonly language?: string;
  readonly isPaid: boolean;
  readonly payment: ScPayment | null;
  readonly amountDisplay: string | null;
  readonly translationText: string | null;
  readonly receivedAt: string;
  readonly scenarioTag: ScenarioId | "custom" | "stream";
  readonly streamCategory?: "noise" | "fast-pass" | "ai-gray" | "rule-hit" | "sc" | "normal";
}

export interface SyntheticSubjectSeed {
  readonly id: string;
  readonly subjectKey: string;
  readonly displayName: string;
  readonly initialScore: number;
  readonly identityKind: IdentityKind;
}

export const SANDBOX_SUBJECT_SEEDS: readonly SyntheticSubjectSeed[] = [
  {
    id: "sbx-sub-alice",
    subjectKey: "demo-viewer-alice",
    displayName: "Alice (Demo)",
    initialScore: 10,
    identityKind: "VERIFIED_ACCOUNT",
  },
  {
    id: "sbx-sub-bob",
    subjectKey: "demo-viewer-bob",
    displayName: "Bob (Demo)",
    initialScore: 5,
    identityKind: "UNKNOWN",
  },
  {
    id: "sbx-sub-hana",
    subjectKey: "demo-viewer-hana",
    displayName: "Hana (Demo)",
    initialScore: 25,
    identityKind: "PAID_MEMBER",
  },
  {
    id: "sbx-sub-charlie",
    subjectKey: "demo-viewer-charlie",
    displayName: "Charlie (Demo)",
    initialScore: 5,
    identityKind: "VERIFIED_ACCOUNT",
  },
];

export function buildScenarioEvent(
  scenario: Exclude<ScenarioId, "privacy-delete" | "privacy-delete-and-except">,
  seq: number,
  nowIso: string,
  channelId: string = SANDBOX_CHANNEL_ID,
): SyntheticChatEvent {
  switch (scenario) {
    case "normal-scoring":
      return {
        messageId: `sbx-msg-normal-${seq}`,
        channelId,
        subjectKey: "demo-viewer-alice",
        displayName: "Alice (Demo)",
        identityKind: "VERIFIED_ACCOUNT",
        text: "Hello streamer! Great stream today, keep it up!",
        language: "en",
        isPaid: false,
        payment: null,
        amountDisplay: null,
        translationText: null,
        receivedAt: nowIso,
        scenarioTag: "normal-scoring",
      };
    case "spam-toxicity-block":
      return {
        messageId: `sbx-msg-spam-${seq}`,
        channelId,
        subjectKey: "demo-viewer-bob",
        displayName: "Bob (Demo)",
        identityKind: "UNKNOWN",
        text: "Click free crypto spam-link-xyz toxic-abuse now!",
        language: "en",
        isPaid: false,
        payment: null,
        amountDisplay: null,
        translationText: null,
        receivedAt: nowIso,
        scenarioTag: "spam-toxicity-block",
      };
    case "superchat-translation":
      return {
        messageId: `sbx-msg-sc-${seq}`,
        channelId,
        subjectKey: "demo-viewer-hana",
        displayName: "Hana (Demo)",
        identityKind: "PAID_MEMBER",
        text: "神回ありがとう！これからも応援しています",
        language: "ja",
        isPaid: true,
        payment: { amountMicros: 10_000_000, currency: "USD", amountDisplay: "$10.00", tier: 4 },
        amountDisplay: "$10.00",
        translationText: "Thanks for the awesome stream! Supporting you always!",
        receivedAt: nowIso,
        scenarioTag: "superchat-translation",
      };
    case "manual-review":
      return {
        messageId: `sbx-msg-review-${seq}`,
        channelId,
        subjectKey: "demo-viewer-charlie",
        displayName: "Charlie (Demo)",
        identityKind: "VERIFIED_ACCOUNT",
        text: "Wait check this link maybe for fanart?",
        language: "en",
        isPaid: false,
        payment: null,
        amountDisplay: null,
        translationText: null,
        receivedAt: nowIso,
        scenarioTag: "manual-review",
      };
  }
}

export function buildCustomSyntheticEvent(
  input: {
    readonly subjectKey: string;
    readonly text: string;
    readonly language?: string;
    readonly isPaid?: boolean;
    readonly payment?: ScPayment | null;
    readonly amountDisplay?: string | null;
    readonly translationText?: string | null;
  },
  seq: number,
  nowIso: string,
  channelId: string = SANDBOX_CHANNEL_ID,
): SyntheticChatEvent {
  const isPaid = input.isPaid ?? false;
  const payment =
    input.payment ??
    (isPaid
      ? {
          amountMicros: 5_000_000,
          currency: "USD",
          amountDisplay: input.amountDisplay ?? "$5.00",
          tier: 3,
        }
      : null);
  return {
    messageId: `sbx-msg-custom-${seq}`,
    channelId,
    subjectKey: input.subjectKey,
    displayName: input.subjectKey,
    identityKind: "UNKNOWN",
    text: input.text,
    ...(input.language ? { language: input.language } : {}),
    isPaid,
    payment,
    amountDisplay: payment?.amountDisplay ?? input.amountDisplay ?? null,
    translationText: input.translationText ?? null,
    receivedAt: nowIso,
    scenarioTag: "custom",
  };
}

interface StreamChatTemplate {
  readonly subjectKey: string;
  readonly displayName: string;
  readonly identityKind: IdentityKind;
  readonly text: string;
  readonly language: string;
  readonly streamCategory: NonNullable<SyntheticChatEvent["streamCategory"]>;
}

const STREAM_CHAT_TEMPLATES: readonly StreamChatTemplate[] = [
  { subjectKey: "demo-viewer-hana", displayName: "Hana (Demo)", identityKind: "PAID_MEMBER", text: "Tonight's acoustic mix sounds crystal clear!", language: "en", streamCategory: "fast-pass" },
  { subjectKey: "demo-viewer-alice", displayName: "Alice (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "wwwwwwww", language: "ja", streamCategory: "noise" },
  { subjectKey: "demo-viewer-charlie", displayName: "Charlie (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "🎉🎃🔥✨", language: "und", streamCategory: "noise" },
  { subjectKey: "demo-viewer-alice", displayName: "Alice (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "88888888", language: "zh-Hans", streamCategory: "noise" },
  { subjectKey: "demo-viewer-charlie", displayName: "Charlie (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "Wait is this fan discord promo allowed in chat?", language: "en", streamCategory: "ai-gray" },
  { subjectKey: "demo-viewer-bob", displayName: "Bob (Demo)", identityKind: "UNKNOWN", text: "Claim FREE_NITRO_DROP before timer ends!", language: "en", streamCategory: "rule-hit" },
  { subjectKey: "demo-viewer-hana", displayName: "Hana (Demo)", identityKind: "PAID_MEMBER", text: "渋谷から見てます！今夜のセトリ神すぎる", language: "ja", streamCategory: "fast-pass" },
  { subjectKey: "demo-viewer-alice", displayName: "Alice (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "晚上的万圣节歌回氛围太温柔了吧~", language: "zh-Hans", streamCategory: "normal" },
  { subjectKey: "demo-viewer-bob", displayName: "Bob (Demo)", identityKind: "UNKNOWN", text: "mirror upload at https://bit.ly/ab12cd", language: "en", streamCategory: "rule-hit" },
  { subjectKey: "demo-viewer-charlie", displayName: "Charlie (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "오늘 라이브 음향 진짜 최고예요!", language: "ko", streamCategory: "normal" },
  { subjectKey: "demo-viewer-bob", displayName: "Bob (Demo)", identityKind: "UNKNOWN", text: "加薇信领福利点主页看图", language: "zh-Hans", streamCategory: "rule-hit" },
  { subjectKey: "demo-viewer-alice", displayName: "Alice (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "Un set acoustique incroyable depuis Lyon!", language: "fr", streamCategory: "normal" },
  { subjectKey: "demo-viewer-charlie", displayName: "Charlie (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "Why did the other room ban people for that joke?", language: "en", streamCategory: "ai-gray" },
  { subjectKey: "demo-viewer-bob", displayName: "Bob (Demo)", identityKind: "UNKNOWN", text: "高収入 闇バイト募集 DMください", language: "ja", streamCategory: "rule-hit" },
  { subjectKey: "demo-viewer-hana", displayName: "Hana (Demo)", identityKind: "PAID_MEMBER", text: "ggwp", language: "en", streamCategory: "fast-pass" },
  { subjectKey: "demo-viewer-charlie", displayName: "Charlie (Demo)", identityKind: "VERIFIED_ACCOUNT", text: "mild-spoiler-tag: secret encore song coming up!", language: "en", streamCategory: "rule-hit" },
];

interface StreamScTemplate {
  readonly subjectKey: string;
  readonly displayName: string;
  readonly identityKind: IdentityKind;
  readonly text: string;
  readonly language: string;
  readonly translationText: string;
  readonly payment: ScPayment;
}

const STREAM_SC_TEMPLATES: readonly StreamScTemplate[] = [
  {
    subjectKey: "demo-viewer-hana",
    displayName: "Hana (Demo)",
    identityKind: "PAID_MEMBER",
    text: "Happy Halloween from Tokyo! Keep shining on stage!",
    language: "en",
    translationText: "来自东京的万圣节祝福！继续在舞台上闪耀吧！",
    payment: { amountMicros: 100_000_000, currency: "USD", amountDisplay: "$100.00", tier: 7 },
  },
  {
    subjectKey: "demo-viewer-alice",
    displayName: "Alice (Demo)",
    identityKind: "VERIFIED_ACCOUNT",
    text: "今日の高音パート本当に綺麗でした、ゆっくり休んでね",
    language: "ja",
    translationText: "Today's high notes were gorgeous — get plenty of rest!",
    payment: { amountMicros: 1_500_000_000, currency: "JPY", amountDisplay: "¥1,500", tier: 4 },
  },
  {
    subjectKey: "demo-viewer-charlie",
    displayName: "Charlie (Demo)",
    identityKind: "VERIFIED_ACCOUNT",
    text: "오늘 노래 너무 따뜻해서 힐링됐어요!",
    language: "ko",
    translationText: "Tonight's songs felt so warm and healing!",
    payment: { amountMicros: 10_000_000_000, currency: "KRW", amountDisplay: "₩10,000", tier: 3 },
  },
  {
    subjectKey: "demo-viewer-hana",
    displayName: "Hana (Demo)",
    identityKind: "PAID_MEMBER",
    text: "Merci pour ce concert acoustique de minuit !",
    language: "fr",
    translationText: "Thank you for this midnight acoustic concert!",
    payment: { amountMicros: 20_000_000, currency: "EUR", amountDisplay: "€20.00", tier: 5 },
  },
  {
    subjectKey: "demo-viewer-alice",
    displayName: "Alice (Demo)",
    identityKind: "VERIFIED_ACCOUNT",
    text: "Grab a warm tea after the encore!",
    language: "en",
    translationText: "安可结束后记得喝杯热茶休息一下！",
    payment: { amountMicros: 2_000_000, currency: "USD", amountDisplay: "$2.00", tier: 1 },
  },
  {
    subjectKey: "demo-viewer-hana",
    displayName: "Hana (Demo)",
    identityKind: "PAID_MEMBER",
    text: "这段深夜清唱直接封神，期待下周歌回！",
    language: "zh-Hans",
    translationText: "This late-night acapella was legendary — can't wait for next week!",
    payment: { amountMicros: 50_000_000, currency: "USD", amountDisplay: "$50.00", tier: 6 },
  },
];

/**
 * Generates deterministic multilingual stream events (noise, fast-pass, AI gray-zone, rule hits, and 7-tier SCs)
 * for backend pipeline playback in the sandbox.
 */
export function nextStreamSyntheticEvent(
  seq: number,
  nowIso: string,
  kind: "chat" | "sc" | "mixed" = "mixed",
  channelId: string = SANDBOX_CHANNEL_ID,
): SyntheticChatEvent {
  const chooseSc = kind === "sc" || (kind === "mixed" && seq % 5 === 0);
  if (chooseSc) {
    const spec = STREAM_SC_TEMPLATES[Math.abs(seq) % STREAM_SC_TEMPLATES.length]!;
    return {
      messageId: `sbx-stream-sc-${seq}`,
      channelId,
      subjectKey: spec.subjectKey,
      displayName: spec.displayName,
      identityKind: spec.identityKind,
      text: spec.text,
      language: spec.language,
      isPaid: true,
      payment: spec.payment,
      amountDisplay: spec.payment.amountDisplay ?? null,
      translationText: spec.translationText,
      receivedAt: nowIso,
      scenarioTag: "stream",
      streamCategory: "sc",
    };
  }

  const spec = STREAM_CHAT_TEMPLATES[Math.abs(seq) % STREAM_CHAT_TEMPLATES.length]!;
  return {
    messageId: `sbx-stream-chat-${seq}`,
    channelId,
    subjectKey: spec.subjectKey,
    displayName: spec.displayName,
    identityKind: spec.identityKind,
    text: spec.text,
    language: spec.language,
    isPaid: false,
    payment: null,
    amountDisplay: null,
    translationText: null,
    receivedAt: nowIso,
    scenarioTag: "stream",
    streamCategory: spec.streamCategory,
  };
}
