import { randomUUID } from "node:crypto";
import {
  CONTRACT_VERSION,
  toDownstreamVerdict,
  type ChannelEvent,
  type IdentityKind,
  type InternalClassification,
  type LogViewer,
  type OutputGrantKind,
  type OutputSubscriberRegistry,
  type ScPayment,
  type SubjectCacheHub,
  type Verdict,
} from "@voxward/contracts";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { CsvDelimiter, ParseTermCsvResult } from "../../auth/term-csv.js";
import type { RbacEffectiveEntry, RbacRoleDefinition } from "../../auth/permissions.js";
import { createAuditLogPort } from "../../db/audit-log.js";
import { readDockAndModerationFeed } from "../../db/channel-panel-read.js";
import {
  appendIntegrationLog,
  publishConfirmedCandidateTerm,
  publishTermList,
  readIntegrationLogs,
  readLatestRuleVersion,
  readTermCategories,
  readTermEntries,
  readTermListVersions,
  type ExtendedTermEntry,
  type IntegrationLogRecord,
  type TermCategoryItem,
  type TermListVersion,
} from "../../db/channel-settings-store.js";
import type { VoxwardDatabase } from "../../db/client.js";
import { createDataRequestPort } from "../../db/data-request-store.js";
import { createDecisionStorePort } from "../../db/decision-store.js";
import { createApprovedContentPort } from "../../db/output-store.js";
import { EventPaymentStore } from "../../db/repository.js";
import {
  channelEvents,
  deliveries,
  scoreExceptions,
  subjectIdentities,
  subjectScores,
  subjects,
  tasks,
  technicalLogs,
  verdicts,
} from "../../db/schema/index.js";
import { createScoringLedgerPort } from "../../db/scoring-ledger.js";
import { createSubjectCleanupPort } from "../../db/subject-cleanup.js";
import { createSubjectReadPort } from "../../db/subject-read.js";
import { runShortTransaction } from "../../db/transaction.js";
import { parseRuleSetJson } from "../../db/wordlist-rules.js";
import { RETENTION_DAYS } from "../../modules/audit-store/content-policy.js";
import {
  CERTIFICATE_SUMMARY,
  createInvalidationBus,
  createLogViewer,
  createViewerCache,
} from "../../modules/audit-store/index.js";
import {
  createDataRoutes,
  executeRequest,
  startDeletionRequest,
  type DataActor,
  type DataDeps,
  type DataRoutes,
} from "../../modules/data-lifecycle-service/index.js";
import { createDecisionService, DEFAULT_DECISION_LIMITS } from "../../modules/decision-service/index.js";
import {
  createCandidateStore,
  createChannelModerationCache,
  type CandidateCard,
  type CandidateStore,
} from "../../modules/moderation-engine/index.js";
import { classifyDeterministicNoise } from "../../modules/moderation-engine/routing/classification.js";
import { planRoute } from "../../modules/moderation-engine/routing/truth-table.js";
import type { RuleSetInput } from "../../modules/moderation-engine/rules/groups.js";
import { createScoringEngine, createScoringPlanner } from "../../modules/scoring-engine/index.js";
import { purgeSandboxChannel, resetSandboxState, SANDBOX_RULE_SET } from "../reset.js";
import { createSandboxTransliterator } from "../sandbox-transliterator.js";
import {
  buildCustomSyntheticEvent,
  buildScenarioEvent,
  nextStreamSyntheticEvent,
  SANDBOX_BANNER,
  SANDBOX_CHANNEL_ID,
  type ScenarioId,
  type SyntheticChatEvent,
} from "../synthetic-source.js";
import {
  buildFaultBanners,
  buildProtocolSample,
  issueExtraSandboxGrant,
  revokeSandboxGrantInDb,
  runSyntheticAiEvaluation,
  seedSandboxOutputGrants,
  type AiFaultMode,
  type AiInspectionRecord,
  type OutputFrameSample,
  type OutputGrantView,
  type PlatformFaultMode,
  type SandboxFaultState,
  type SandboxOutputState,
} from "./ai-and-output.js";
import {
  inspectMessageAnatomy,
  previewSandboxCsv,
  previewSandboxRbac,
  type MessageAnatomyResult,
} from "./governance-and-anatomy.js";

export type {
  AiFaultMode,
  AiInspectionRecord,
  MessageAnatomyResult,
  OutputFrameSample,
  OutputGrantView,
  PlatformFaultMode,
  SandboxFaultState,
  SandboxOutputState,
};

export interface SandboxSubjectView {
  readonly subjectId: string;
  readonly subjectKey: string;
  readonly currentScore: number;
  readonly processingGeneration: number;
  readonly hasException: boolean;
  readonly identityKind?: IdentityKind;
}

export interface SandboxApprovedStageItem {
  readonly eventId: string;
  readonly correlationId: string;
  readonly subjectKey: string;
  readonly text: string;
  readonly payment: ScPayment | null;
  readonly amountDisplay: string | null;
  readonly translation: string | null;
  readonly decidedAt: string;
}

export type DecisionSourceTag = "FAST_PASS" | "BASE_RULE" | "MODEL" | "MANUAL" | "PENDING_REVIEW";

export interface SandboxRecentEvent {
  readonly eventId: string;
  readonly correlationId: string;
  readonly subjectKey: string;
  readonly text: string;
  readonly translation: string | null;
  readonly isPaid: boolean;
  readonly amountDisplay: string | null;
  readonly classification: InternalClassification | "PENDING_REVIEW";
  readonly decisionSource: DecisionSourceTag;
  readonly fastPassReason: "NOISE" | "WHITELIST" | "TRUST_THRESHOLD" | null;
  readonly matchedRuleIds: readonly string[];
  readonly scoreDelta: number;
  readonly latencyMs: number;
  readonly decidedAt: string;
}

export interface SandboxMetrics {
  readonly totalEvents: number;
  readonly fastPassNoiseCount: number;
  readonly fastPassScoreCount: number;
  readonly baseRuleBlockCount: number;
  readonly aiEscalatedCount: number;
  readonly aiDegradedCount: number;
  readonly manualDecidedCount: number;
  readonly deliveredCount: number;
  readonly retractedCount: number;
  readonly avgLatencyMs: number;
}

export interface SandboxSnapshot {
  readonly banner: string;
  readonly syntheticOnly: true;
  readonly channelId: string;
  readonly subjects: readonly SandboxSubjectView[];
  readonly reviewQueue: ReturnType<typeof readDockAndModerationFeed>["reviewQueue"];
  readonly blockedItems: ReturnType<typeof readDockAndModerationFeed>["blockedItems"];
  readonly approvedStage: readonly SandboxApprovedStageItem[];
  readonly changeLogs: ReturnType<ReturnType<typeof createAuditLogPort>["pageChangeLogs"]>;
  readonly technicalLogs: ReturnType<ReturnType<typeof createAuditLogPort>["pageTechnicalLogs"]>;
  readonly dataRequests: ReturnType<ReturnType<typeof createDataRequestPort>["listRequests"]>;
  readonly candidateCards: readonly CandidateCard[];
  readonly cacheEntryCount: number;
  readonly recentEvents?: readonly SandboxRecentEvent[];
  readonly faults?: SandboxFaultState;
  readonly modelIssues?: readonly string[];
  readonly lastAiInspection?: AiInspectionRecord | null;
  readonly metrics?: SandboxMetrics;
  readonly wordlistVersion?: number;
  readonly outputState?: SandboxOutputState;
}

export interface SandboxRuntimeOptions {
  readonly channelId?: string;
  readonly now?: () => Date;
  readonly outputSubscribers?: OutputSubscriberRegistry;
}

export interface SandboxRuntime {
  readonly channelId: string;
  readonly database: VoxwardDatabase;
  readonly subjectCaches: SubjectCacheHub;
  readonly candidateStore: CandidateStore;
  readonly logViewer: LogViewer;
  readonly dataRoutes: DataRoutes;
  dispose(): void;
  reset(): { readonly resetAt: string };
  runScenario(
    scenario: ScenarioId,
    options?: { readonly subjectKey?: string },
  ): Promise<{ readonly scenario: ScenarioId; readonly correlationId?: string; readonly requestId?: string }>;
  ingestStreamTick(kind?: "chat" | "sc" | "mixed"): Promise<{
    readonly correlationId: string;
    readonly classification: InternalClassification | "PENDING_REVIEW";
  }>;
  ingestCustom(input: {
    readonly subjectKey: string;
    readonly text: string;
    readonly language?: string;
    readonly isPaid?: boolean;
    readonly amountDisplay?: string | null;
    readonly translationText?: string | null;
  }): Promise<{ readonly correlationId: string; readonly classification: InternalClassification | "PENDING_REVIEW" }>;
  decideReview(
    taskId: string,
    classification: InternalClassification,
  ): Promise<{ readonly status: number; readonly body: unknown }>;
  inspectAnatomy(input: {
    readonly subjectKey: string;
    readonly text: string;
    readonly language?: string;
    readonly isPaid?: boolean;
    readonly amountDisplay?: string | null;
    readonly commit?: boolean;
  }): Promise<MessageAnatomyResult>;
  transitionIdentity(input: {
    readonly subjectKey: string;
    readonly toKind: IdentityKind;
  }): Promise<{
    readonly subjectKey: string;
    readonly previousKind: IdentityKind;
    readonly nextKind: IdentityKind;
    readonly delta: number;
    readonly currentScore: number;
  }>;
  confirmCandidate(
    candidateId: string,
    action?: "BLOCK" | "REVIEW",
  ): { readonly ok: true; readonly ruleVersion: number } | { readonly ok: false; readonly status: number; readonly error: string };
  rejectCandidate(
    candidateId: string,
  ): { readonly ok: true } | { readonly ok: false; readonly status: number; readonly error: string };
  listWordlist(): {
    readonly ruleVersion: number;
    readonly entries: readonly ExtendedTermEntry[];
    readonly versions: readonly TermListVersion[];
    readonly categories: readonly TermCategoryItem[];
  };
  appendWordlistTerm(input: {
    readonly term: string;
    readonly listKind: "BLACKLIST" | "WHITELIST";
    readonly matchKind: ExtendedTermEntry["matchKind"];
    readonly categoryCode: string;
    readonly language?: string;
    readonly action?: "BLOCK" | "REVIEW";
  }): { readonly ruleVersion: number; readonly entries: readonly ExtendedTermEntry[] };
  rollbackWordlist(
    version: number,
  ): { readonly ok: true; readonly ruleVersion: number; readonly entries: readonly ExtendedTermEntry[] } | { readonly ok: false };
  resolveSubjectId(ref: string): string;
  readIntegrationLogs(): IntegrationLogRecord[];
  setFaultConfig(input: { readonly aiMode?: AiFaultMode; readonly platformMode?: PlatformFaultMode }): SandboxFaultState;
  getOutputState(): SandboxOutputState;
  revokeOutputGrant(grantId: string): { readonly ok: boolean };
  rotateOutputGrant(outputKind?: OutputGrantKind): OutputGrantView;
  retractDelivery(eventId: string): Promise<{ readonly ok: true } | { readonly ok: false; readonly status: number; readonly error: string }>;
  previewCsv(input: {
    readonly csvText: string;
    readonly delimiter?: CsvDelimiter;
    readonly listKind?: "BLACKLIST" | "WHITELIST";
    readonly defaultCategoryCode?: string;
    readonly commit?: boolean;
  }): ParseTermCsvResult & { readonly ruleVersion?: number };
  previewRbac(roles: readonly RbacRoleDefinition[]): readonly RbacEffectiveEntry[];
  snapshot(): SandboxSnapshot;
}

const FAST_PASS_SCORE_THRESHOLD = 20;
const MAX_RECENT_EVENTS = 60;
const MAX_OUTPUT_FRAMES = 25;

export function createSandboxRuntime(
  database: VoxwardDatabase,
  optionsOrNow: (() => Date) | SandboxRuntimeOptions = () => new Date(),
): SandboxRuntime {
  const opts: SandboxRuntimeOptions =
    typeof optionsOrNow === "function" ? { now: optionsOrNow } : optionsOrNow;
  const channelId = opts.channelId ?? SANDBOX_CHANNEL_ID;
  const now = opts.now ?? (() => new Date());
  const outputSubscribers = opts.outputSubscribers;

  let seq = 0;
  const nextSeq = () => ++seq;
  const inProcessSubjectCache = new Map<string, { readonly lastText: string; readonly updatedAt: string }>();

  let aiMode: AiFaultMode = "normal";
  let platformMode: PlatformFaultMode = "normal";
  let lastAiInspection: AiInspectionRecord | null = null;
  let recentEvents: SandboxRecentEvent[] = [];
  let recentFrames: OutputFrameSample[] = [];
  let issuedGrants: OutputGrantView[] = [];
  let deliverySequence = 0;
  let metricsState = {
    totalEvents: 0,
    fastPassNoiseCount: 0,
    fastPassScoreCount: 0,
    baseRuleBlockCount: 0,
    aiEscalatedCount: 0,
    aiDegradedCount: 0,
    manualDecidedCount: 0,
    deliveredCount: 0,
    retractedCount: 0,
    latencySumMs: 0,
  };

  const candidateStore = createCandidateStore({
    newId: () => randomUUID(),
    now,
    rules: {
      publishConfirmedTerm: (input) => publishConfirmedCandidateTerm(database, input),
    },
  });

  const auditLog = createAuditLogPort(database);

  const subjectCaches: SubjectCacheHub = {
    names: ["sandbox-subject-cache", "sandbox-candidate-cards"],
    forgetSubject(name, cid, platformSubjectKey, correlationIds) {
      let removed = 0;
      if (name === "sandbox-subject-cache") {
        const cacheKey = `${cid}:${platformSubjectKey}`;
        if (inProcessSubjectCache.delete(cacheKey)) removed += 1;
      }
      if (name === "sandbox-candidate-cards" && correlationIds.length > 0) {
        removed += candidateStore.removeBySourceCorrelations(cid, correlationIds);
      }
      return removed;
    },
  };

  const transliterator = createSandboxTransliterator();
  const checker = createChannelModerationCache({
    loadRuleSet(cid) {
      const latest = readLatestRuleVersion(database, cid);
      if (latest === null) return null;
      return { version: latest.version, ruleSet: parseRuleSetJson(latest.ruleJson) as RuleSetInput };
    },
    fallbackRuleSet: SANDBOX_RULE_SET,
    transliterator,
    nicknames: {
      displayNicknameOf: async (event) => event.sender.senderRef,
    },
  });

  const scoringConfigOverrides = {
    enabled: true,
    rewardCooldownMs: 0,
    identityBaseScores: {
      CHANNEL_OWNER: 40,
      MODERATOR: 30,
      PAID_MEMBER: 25,
      VERIFIED_ACCOUNT: 10,
      UNKNOWN: 0,
    },
  };

  const scoring = createScoringEngine({
    ledger: createScoringLedgerPort(database),
    config: scoringConfigOverrides,
    clock: now,
  });

  const decisionStore = createDecisionStorePort(database, {
    planner: createScoringPlanner(scoringConfigOverrides),
    changeLogExpiresAt: (occurredAt) =>
      new Date(Date.parse(occurredAt) + RETENTION_DAYS.metadata * 86_400_000).toISOString(),
  });

  const decisionService = createDecisionService({
    store: decisionStore,
    newId: () => randomUUID(),
    now,
    limits: DEFAULT_DECISION_LIMITS,
  });

  const approvedContent = createApprovedContentPort(database);
  const requestsPort = createDataRequestPort(database);
  const bus = createInvalidationBus();
  const viewerCache = createViewerCache(bus);

  const logViewer = createLogViewer({
    port: auditLog,
    cache: viewerCache,
    clock: now,
    access: {
      capabilitiesFor(actorRef, cid) {
        if (cid !== channelId) return new Set();
        // Actor ref carries sandbox capability hint (`role:DEMO_*`).
        if (actorRef.includes("DEMO_STAGE_VIEWER")) return new Set();
        if (actorRef.includes("DEMO_PRIVACY_AUDITOR")) {
          return new Set(["logs.view", "subject.evidence"]);
        }
        return new Set(["logs.view", "message.original", "subject.evidence"]);
      },
    },
  });

  const dataDeps: DataDeps = {
    requests: requestsPort,
    subjects: createSubjectReadPort(database),
    logs: auditLog,
    cleanup: createSubjectCleanupPort(database),
    caches: subjectCaches,
    publishInvalidation: (event) => bus.publish(event),
    certificateSummary: CERTIFICATE_SUMMARY,
    newId: () => randomUUID(),
    now,
    retentionDays: RETENTION_DAYS,
    tombstones: {
      record: () => {},
    },
  };
  const dataRoutes = createDataRoutes(dataDeps);

  function recordRecentEvent(item: SandboxRecentEvent): void {
    recentEvents = [item, ...recentEvents].slice(0, MAX_RECENT_EVENTS);
  }

  function recordOutputFrame(frame: OutputFrameSample): void {
    recentFrames = [frame, ...recentFrames].slice(0, MAX_OUTPUT_FRAMES);
  }

  function closeChannelGrants(): void {
    if (!outputSubscribers) return;
    for (const g of issuedGrants) {
      if (g.status === "ACTIVE") {
        outputSubscribers.closeGrant(g.grantId);
      }
    }
  }

  function ensureSubject(
    subjectKey: string,
    nowIso: string,
  ): {
    readonly id: string;
    readonly processingGeneration: number;
    readonly hasException: boolean;
    readonly currentScore: number;
    readonly identityKind: IdentityKind;
  } {
    const existing = database.orm
      .select({ id: subjects.id, processingGeneration: subjects.processingGeneration })
      .from(subjects)
      .where(and(eq(subjects.channelId, channelId), eq(subjects.platformSubjectKey, subjectKey)))
      .get();

    if (existing !== undefined) {
      const exc = database.orm
        .select({ id: scoreExceptions.id })
        .from(scoreExceptions)
        .where(
          and(
            eq(scoreExceptions.channelId, channelId),
            eq(scoreExceptions.subjectId, existing.id),
            isNull(scoreExceptions.removedAt),
          ),
        )
        .get();
      const scoreRow = database.orm
        .select({ currentScore: subjectScores.currentScore })
        .from(subjectScores)
        .where(eq(subjectScores.subjectId, existing.id))
        .get();
      const idRow = database.orm
        .select({ identityKind: subjectIdentities.identityKind })
        .from(subjectIdentities)
        .where(eq(subjectIdentities.subjectId, existing.id))
        .orderBy(desc(subjectIdentities.effectiveFrom), desc(subjectIdentities.id))
        .limit(1)
        .get();
      return {
        id: existing.id,
        processingGeneration: existing.processingGeneration,
        hasException: exc !== undefined,
        currentScore: scoreRow?.currentScore ?? 0,
        identityKind: (idRow?.identityKind as IdentityKind | undefined) ?? "UNKNOWN",
      };
    }

    const id = `sbx-sub-${randomUUID().slice(0, 8)}`;
    runShortTransaction(database, (tx) => {
      tx.insert(subjects)
        .values({
          id,
          channelId,
          platformSubjectKey: subjectKey,
          processingGeneration: 0,
          createdAt: nowIso,
        })
        .run();
      tx.insert(subjectScores)
        .values({
          subjectId: id,
          identityBaseScore: 0,
          behaviorAdjustTotal: 0,
          currentScore: 0,
          version: 0,
          lastRewardAt: null,
          updatedAt: nowIso,
        })
        .run();
      tx.insert(subjectIdentities)
        .values({
          id: `sbx-id-${randomUUID().slice(0, 8)}`,
          subjectId: id,
          identityKind: "UNKNOWN",
          sourceEventRef: `${channelId}:auto:${id}`,
          effectiveFrom: nowIso,
          effectiveTo: null,
          observedAt: nowIso,
        })
        .run();
    });
    return {
      id,
      processingGeneration: 0,
      hasException: false,
      currentScore: 0,
      identityKind: "UNKNOWN",
    };
  }

  function resolveSubjectId(ref: string): string {
    const byId = database.orm
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.channelId, channelId), eq(subjects.id, ref)))
      .get();
    if (byId !== undefined) return byId.id;
    const byKey = database.orm
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.channelId, channelId), eq(subjects.platformSubjectKey, ref)))
      .get();
    return byKey?.id ?? ref;
  }

  function queuePendingReview(input: {
    readonly eventId: string;
    readonly correlationId: string;
    readonly ev: SyntheticChatEvent;
    readonly processingGeneration: number;
    readonly nowIso: string;
    readonly proposeTerm: string | null;
    readonly proposeNote: string | null;
    readonly latencyMs: number;
    readonly matchedRuleIds: readonly string[];
  }): { readonly correlationId: string; readonly classification: "PENDING_REVIEW" } {
    const taskId = `sbx-task-${randomUUID().slice(0, 8)}`;
    const deadlineAt = new Date(Date.parse(input.nowIso) + 300_000).toISOString();
    runShortTransaction(database, (tx) => {
      tx.insert(tasks)
        .values({
          id: taskId,
          eventId: input.eventId,
          channelId,
          kind: input.ev.isPaid ? "PAID_TEXT_REVIEW" : "REALTIME_REVIEW",
          status: "PENDING_REVIEW",
          eventVersion: 1,
          processingGeneration: input.processingGeneration,
          deadlineAt,
          createdAt: input.nowIso,
          updatedAt: input.nowIso,
        })
        .run();
    });

    if (input.proposeTerm !== null) {
      candidateStore.propose({
        channelId,
        term: input.proposeTerm,
        note: input.proposeNote ?? "Synthetic demo candidate term",
        ...(input.ev.language ? { language: input.ev.language } : {}),
        sourceCorrelationId: input.correlationId,
        sourceTaskId: taskId,
      });
    }

    recordRecentEvent({
      eventId: input.eventId,
      correlationId: input.correlationId,
      subjectKey: input.ev.subjectKey,
      text: input.ev.text,
      translation: input.ev.translationText,
      isPaid: input.ev.isPaid,
      amountDisplay: input.ev.amountDisplay,
      classification: "PENDING_REVIEW",
      decisionSource: "PENDING_REVIEW",
      fastPassReason: null,
      matchedRuleIds: input.matchedRuleIds,
      scoreDelta: 0,
      latencyMs: input.latencyMs,
      decidedAt: input.nowIso,
    });
    return { correlationId: input.correlationId, classification: "PENDING_REVIEW" };
  }

  async function processSyntheticEvent(
    ev: SyntheticChatEvent,
  ): Promise<{ readonly correlationId: string; readonly classification: InternalClassification | "PENDING_REVIEW" }> {
    const nowIso = now().toISOString();
    const expiresAt = new Date(Date.parse(nowIso) + 7 * 86_400_000).toISOString();
    const subject = ensureSubject(ev.subjectKey, nowIso);
    const eventId = `sbx-ev-${randomUUID().slice(0, 8)}`;
    const correlationId = `sbx-corr-${randomUUID().slice(0, 8)}`;
    const order = nextSeq();

    inProcessSubjectCache.set(`${channelId}:${ev.subjectKey}`, {
      lastText: ev.text,
      updatedAt: nowIso,
    });

    const channelEvent: ChannelEvent = {
      contractVersion: CONTRACT_VERSION,
      channelId,
      platform: "youtube",
      platformMessageId: ev.messageId,
      platformOrder: order,
      receivedAt: ev.receivedAt,
      correlationId,
      body: ev.text,
      ...(ev.language ? { language: ev.language } : {}),
      sender: {
        contractVersion: CONTRACT_VERSION,
        senderRef: ev.subjectKey,
      },
    };

    const mod = await checker.check(channelEvent, ev.language ? { language: ev.language } : undefined);
    const matchedRuleIds = mod.hits.map((h) => h.ruleId);
    const whitelisted = (mod.whitelistMatches?.length ?? 0) > 0;
    const isNoise = classifyDeterministicNoise(ev.text) === "NOISE";
    const plan = planRoute({
      baseRoute: mod.route,
      exceptionMarked: subject.hasException,
      paidText: ev.isPaid,
      whitelisted,
      noise: isNoise,
      scoreReachesFastPass: subject.currentScore >= FAST_PASS_SCORE_THRESHOLD,
    });

    runShortTransaction(database, (tx) => {
      tx.insert(channelEvents)
        .values({
          id: eventId,
          channelId,
          subjectId: subject.id,
          platformMessageRef: ev.messageId,
          platformOrder: order,
          receivedAt: ev.receivedAt,
          correlationId,
          eventVersion: 1,
          settlementState: plan.kind === "FINAL" ? plan.settlement : "NONE",
          exceptionMarked: subject.hasException ? 1 : 0,
          createdAt: nowIso,
        })
        .run();
      if (ev.payment !== null) {
        EventPaymentStore.record(tx, {
          eventId,
          channelId,
          payment: ev.payment,
          createdAt: nowIso,
        });
      }
    });

    const evidence: { id: string; kind: "MESSAGE_TEXT" | "TRANSLATION"; payload: string; expiresAt: string }[] = [
      { id: `sbx-evid-${randomUUID().slice(0, 8)}`, kind: "MESSAGE_TEXT", payload: ev.text, expiresAt },
    ];
    if (ev.translationText !== null && ev.translationText.length > 0) {
      evidence.push({
        id: `sbx-evid-${randomUUID().slice(0, 8)}`,
        kind: "TRANSLATION",
        payload: ev.translationText,
        expiresAt,
      });
    }

    auditLog.insertTechnicalLog(
      {
        id: `sbx-tlog-${randomUUID().slice(0, 8)}`,
        channelId,
        correlationId,
        batchId: null,
        taskId: null,
        attempt: 1,
        level: mod.route === "BLOCK" ? "WARN" : "INFO",
        data: {
          scenarioTag: ev.scenarioTag,
          route: mod.route,
          planReason: plan.reason,
          matchedRuleIds: matchedRuleIds.length > 0 ? matchedRuleIds.join(",") : "none",
          isPaid: ev.isPaid,
          ...(ev.amountDisplay !== null ? { amountDisplay: ev.amountDisplay } : {}),
        },
        stage: "BASE_RULE",
        status: "OK",
        errorCode: null,
        providerRef: "moderation-engine",
        modelRef: mod.ruleVersion ?? "1",
        ruleTemplateVersion: mod.ruleVersion ?? "1",
        latencyMs: 1,
        subjectId: subject.id,
        createdAt: nowIso,
        expiresAt,
      },
      evidence,
    );

    metricsState.totalEvents += 1;

    // 1. Exception or deterministic base-rule REVIEW goes directly to human review queue
    if (
      plan.kind === "REVIEW" &&
      (plan.reason === "EXCEPTION" || plan.reason === "BASE_REVIEW" || ev.scenarioTag === "manual-review")
    ) {
      const proposeTerm =
        ev.scenarioTag === "manual-review"
          ? "check this link"
          : mod.hits.some((h) => h.ruleId.includes("reading"))
            ? "jiaweixin"
            : null;
      const proposeNote =
        ev.scenarioTag === "manual-review"
          ? "Synthetic demo candidate term from manual review"
          : proposeTerm !== null
            ? "Detected via local homophone transliteration rule"
            : null;
      metricsState.latencySumMs += 1;
      return queuePendingReview({
        eventId,
        correlationId,
        ev,
        processingGeneration: subject.processingGeneration,
        nowIso,
        proposeTerm,
        proposeNote,
        latencyMs: 1,
        matchedRuleIds,
      });
    }

    let classification: InternalClassification;
    let verdictSource: "BASE_RULE" | "FAST_PASS" | "MODEL";
    let fastPassReason: SandboxRecentEvent["fastPassReason"] = null;
    let translatedText: string | null = ev.translationText;
    let latencyMs = 1;

    // 2. Decide whether AI Worker runs (paid SC, stream gray-zone / normal when not fast-passed, or normal custom)
    const shouldRunAi =
      plan.kind === "REVIEW" &&
      (plan.reason === "PAID_TEXT" || (plan.reason === "NORMAL" && ev.scenarioTag !== "normal-scoring"));

    if (shouldRunAi) {
      const batchId = `sbx-batch-${randomUUID().slice(0, 8)}`;
      const aiResult = await runSyntheticAiEvaluation({
        event: ev,
        subjectId: subject.id,
        currentScore: subject.currentScore,
        correlationId,
        batchId,
        nowIso,
        aiMode,
        checker,
      });
      lastAiInspection = aiResult.inspection;
      latencyMs += aiResult.latencyMs;
      metricsState.aiEscalatedCount += 1;

      auditLog.insertTechnicalLog(
        {
          id: `sbx-tlog-${randomUUID().slice(0, 8)}`,
          channelId,
          correlationId,
          batchId,
          taskId: null,
          attempt: 1,
          level: aiResult.ok ? "INFO" : "WARN",
          data: {
            mode: aiMode,
            taskKind: aiResult.inspection.taskKind,
            itemId: "item-1",
            validated: aiResult.ok,
          },
          stage: "MODEL_CALL",
          status: aiResult.ok ? "OK" : aiMode === "timeout" ? "TIMED_OUT" : "FAILED",
          errorCode: aiResult.errorCode,
          providerRef: "synthetic-ai-worker",
          modelRef: "synthetic-demo-v1",
          ruleTemplateVersion: mod.ruleVersion ?? "1",
          latencyMs: aiResult.latencyMs,
          subjectId: subject.id,
          createdAt: nowIso,
          expiresAt,
        },
        aiResult.translatedText
          ? [
              {
                id: `sbx-evid-${randomUUID().slice(0, 8)}`,
                kind: "TRANSLATION",
                payload: aiResult.translatedText,
                expiresAt,
              },
            ]
          : [],
      );

      appendIntegrationLog(
        database,
        channelId,
        {
          id: `sbx-ilog-${randomUUID().slice(0, 8)}`,
          correlationId,
          adapterId: "synthetic-ai",
          adapterName: "Synthetic AI Worker",
          providerKind: "AI_PROVIDER",
          method: "POST",
          url: "https://sandbox.voxward.local/v1/chat/completions",
          statusCode: aiResult.ok ? 200 : aiMode === "timeout" ? 504 : 502,
          latencyMs: aiResult.latencyMs,
          requestHeaders: { "content-type": "application/json", authorization: "Bearer [REDACTED]" },
          responseHeaders: { "content-type": "application/json" },
          rawRequestBody: JSON.stringify({ action: "test-connection" }),
          rawResponseBody: JSON.stringify({
            ok: aiResult.ok,
            statusCode: aiResult.ok ? 200 : 502,
            ...(aiResult.errorCode ? { error: aiResult.errorCode } : {}),
          }),
          occurredAt: nowIso,
        },
        now(),
      );

      if (!aiResult.ok) {
        metricsState.aiDegradedCount += 1;
        metricsState.latencySumMs += latencyMs;
        return queuePendingReview({
          eventId,
          correlationId,
          ev,
          processingGeneration: subject.processingGeneration,
          nowIso,
          proposeTerm: null,
          proposeNote: null,
          latencyMs,
          matchedRuleIds,
        });
      }

      classification = aiResult.classification;
      verdictSource = "MODEL";
      translatedText = aiResult.translatedText;
    } else if (plan.kind === "FINAL") {
      classification = plan.classification;
      verdictSource = plan.verdictSource;
      if (verdictSource === "FAST_PASS") {
        if (plan.reason === "NOISE") {
          fastPassReason = "NOISE";
          metricsState.fastPassNoiseCount += 1;
        } else if (plan.reason === "WHITELIST") {
          fastPassReason = "WHITELIST";
          metricsState.fastPassNoiseCount += 1;
        } else {
          fastPassReason = "TRUST_THRESHOLD";
          metricsState.fastPassScoreCount += 1;
        }
      } else {
        metricsState.baseRuleBlockCount += 1;
      }
    } else {
      // Preset `normal-scoring` deterministic ALLOW_MEANINGFUL
      classification = "ALLOW_MEANINGFUL";
      verdictSource = "BASE_RULE";
    }

    const verdict: Verdict = {
      contractVersion: CONTRACT_VERSION,
      classification,
      downstream: toDownstreamVerdict(classification),
      penaltyHits: classification === "BLOCK" ? [{ code: "sandbox-block", points: 5 }] : [],
    };
    const verdictId = `sbx-verd-${randomUUID().slice(0, 8)}`;
    const validUntil = new Date(Date.parse(nowIso) + 3600_000).toISOString();
    const shouldDeliver = verdict.downstream === "ALLOW";
    const delId = `sbx-del-${randomUUID().slice(0, 8)}`;
    const delSeq = shouldDeliver ? ++deliverySequence : 0;

    runShortTransaction(database, (tx) => {
      tx.insert(verdicts)
        .values({
          id: verdictId,
          eventId,
          taskId: null,
          seq: 1,
          classification,
          downstream: verdict.downstream,
          source: verdictSource,
          isCurrent: 1,
          decidedAt: nowIso,
          decidedByRef: verdictSource === "MODEL" ? "synthetic-ai-worker" : "sandbox-moderation",
        })
        .run();

      if (shouldDeliver) {
        tx.insert(deliveries)
          .values({
            id: delId,
            eventId,
            verdictId,
            outputGrantId: null,
            deliverySequence: delSeq,
            platformOrder: order,
            validUntil,
            status: "PENDING",
            attempts: 0,
            updatedAt: nowIso,
          })
          .run();
      }
    });

    if (shouldDeliver) {
      metricsState.deliveredCount += 1;
      recordOutputFrame(
        buildProtocolSample({
          verdict: "ALLOW",
          deliveryId: delId,
          deliverySequence: delSeq,
          platformOrder: order,
          validUntil,
          nowIso,
          label: ev.isPaid && ev.amountDisplay ? `${ev.subjectKey} · ${ev.amountDisplay}` : ev.subjectKey,
          text: ev.text,
          translation: translatedText,
          payment: ev.payment,
        }),
      );
      auditLog.insertTechnicalLog(
        {
          id: `sbx-tlog-${randomUUID().slice(0, 8)}`,
          channelId,
          correlationId,
          batchId: null,
          taskId: null,
          attempt: 1,
          level: "INFO",
          data: { deliveryId: delId, deliverySequence: delSeq, platformOrder: order },
          stage: "DELIVER",
          status: "OK",
          errorCode: null,
          providerRef: "native-output-v1",
          modelRef: "vw-output.v1",
          ruleTemplateVersion: mod.ruleVersion ?? "1",
          latencyMs: 1,
          subjectId: subject.id,
          createdAt: nowIso,
          expiresAt,
        },
        [],
      );
    }

    let scoreDelta = 0;
    if (!subject.hasException && verdictSource !== "FAST_PASS") {
      const change = await scoring.applyVerdict(channelEvent, verdict);
      scoreDelta = change.delta;
    }

    auditLog.insertChangeLog({
      id: `sbx-chg-${randomUUID().slice(0, 8)}`,
      channelId,
      occurredAt: nowIso,
      actorKind: "SYSTEM",
      actorRef: verdictSource === "MODEL" ? "synthetic-ai-worker" : "sandbox-pipeline",
      changeKind: "SCORE_CHANGED",
      summary: `SANDBOX_${classification} scenario=${ev.scenarioTag} subject=${ev.subjectKey}`,
      summaryCode: "SANDBOX_EVENT_PROCESSED",
      summaryParams: { classification, scenario: ev.scenarioTag, subject: ev.subjectKey, source: verdictSource },
      outcome: "SUCCEEDED",
      correlationId,
      expiresAt,
    });

    metricsState.latencySumMs += latencyMs;
    recordRecentEvent({
      eventId,
      correlationId,
      subjectKey: ev.subjectKey,
      text: ev.text,
      translation: translatedText,
      isPaid: ev.isPaid,
      amountDisplay: ev.amountDisplay,
      classification,
      decisionSource: verdictSource,
      fastPassReason,
      matchedRuleIds,
      scoreDelta,
      latencyMs,
      decidedAt: nowIso,
    });

    return { correlationId, classification };
  }

  function runPrivacyScenario(mode: "DELETE_DATA_ONLY" | "DELETE_AND_EXCEPT", subjectKey: string) {
    const nowIso = now().toISOString();
    const subject = ensureSubject(subjectKey, nowIso);
    const requestId = `sbx-req-${randomUUID().slice(0, 8)}`;
    const expiresAt = new Date(Date.parse(nowIso) + 7 * 86_400_000).toISOString();

    requestsPort.insertRequest(
      {
        id: requestId,
        channelId,
        subjectId: subject.id,
        kind: "DELETE",
        requestSource: "OPERATOR_INITIATED",
        verificationState: "VERIFIED",
        verificationMethod: "REQUEST_AUTHORIZATION",
        mode,
        executionState: "PENDING",
        createdAt: nowIso,
        verifiedAt: nowIso,
        completedAt: null,
        updatedAt: nowIso,
        handledByRef: "sandbox-privacy-auditor",
      },
      {
        id: `sbx-chg-${randomUUID().slice(0, 8)}`,
        channelId,
        occurredAt: nowIso,
        actorKind: "ACCOUNT",
        actorRef: "sandbox-privacy-auditor",
        changeKind: "DATA_REQUEST_CHANGED",
        summary: `SANDBOX_PRIVACY_REQUEST mode=${mode} subject=${subjectKey}`,
        summaryCode: "SANDBOX_PRIVACY_REQUEST",
        summaryParams: { mode, subject: subjectKey },
        outcome: "SUCCEEDED",
        correlationId: null,
        expiresAt,
      },
    );

    const actor: DataActor = {
      accountId: "sandbox-privacy-auditor",
      channelId,
      capabilities: new Set(["data.handle"]),
    };
    startDeletionRequest(dataDeps, actor, requestId);
    executeRequest(dataDeps, actor, requestId);

    return { requestId };
  }

  function initializeBaseline(): { readonly resetAt: string } {
    closeChannelGrants();
    const res = resetSandboxState({
      database,
      subjectCaches,
      candidateStore,
      channelId,
      now,
      onReset: () => {
        inProcessSubjectCache.clear();
        checker.invalidate(channelId);
        aiMode = "normal";
        platformMode = "normal";
        lastAiInspection = null;
        recentEvents = [];
        recentFrames = [];
        deliverySequence = 0;
        metricsState = {
          totalEvents: 0,
          fastPassNoiseCount: 0,
          fastPassScoreCount: 0,
          baseRuleBlockCount: 0,
          aiEscalatedCount: 0,
          aiDegradedCount: 0,
          manualDecidedCount: 0,
          deliveredCount: 0,
          retractedCount: 0,
          latencySumMs: 0,
        };
      },
    });
    issuedGrants = seedSandboxOutputGrants(database, channelId, res.resetAt);
    return res;
  }

  initializeBaseline();

  return {
    channelId,
    database,
    subjectCaches,
    candidateStore,
    logViewer,
    dataRoutes,
    dispose() {
      closeChannelGrants();
      viewerCache.dispose();
      purgeSandboxChannel({
        database,
        subjectCaches,
        candidateStore,
        channelId,
        onReset: () => {
          inProcessSubjectCache.clear();
          checker.invalidate(channelId);
        },
      });
    },
    reset() {
      return initializeBaseline();
    },
    async runScenario(scenario, options) {
      const nowIso = now().toISOString();
      if (scenario === "privacy-delete") {
        const { requestId } = runPrivacyScenario("DELETE_DATA_ONLY", options?.subjectKey ?? "demo-viewer-bob");
        return { scenario, requestId };
      }
      if (scenario === "privacy-delete-and-except") {
        const { requestId } = runPrivacyScenario("DELETE_AND_EXCEPT", options?.subjectKey ?? "demo-viewer-alice");
        return { scenario, requestId };
      }
      const ev = buildScenarioEvent(scenario, nextSeq(), nowIso, channelId);
      const res = await processSyntheticEvent(ev);
      return { scenario, correlationId: res.correlationId };
    },
    async ingestStreamTick(kind = "mixed") {
      const ev = nextStreamSyntheticEvent(nextSeq(), now().toISOString(), kind, channelId);
      return processSyntheticEvent(ev);
    },
    async ingestCustom(input) {
      const ev = buildCustomSyntheticEvent(input, nextSeq(), now().toISOString(), channelId);
      return processSyntheticEvent(ev);
    },
    async decideReview(taskId, classification) {
      const verdict: Verdict = {
        contractVersion: CONTRACT_VERSION,
        classification,
        downstream: toDownstreamVerdict(classification),
        penaltyHits: classification === "BLOCK" ? [{ code: "manual-block", points: 5 }] : [],
      };
      const taskRow = database.orm
        .select({ eventId: tasks.eventId })
        .from(tasks)
        .where(and(eq(tasks.id, taskId), eq(tasks.channelId, channelId)))
        .get();
      const outcome = await decisionService.commit(taskId, verdict, {
        kind: "HUMAN",
        actor: {
          contractVersion: CONTRACT_VERSION,
          accountRef: "sandbox-moderator",
          channelId,
          capabilities: new Set(["review.decide"]),
        },
      });
      if (outcome.status === "conflict") {
        return { status: 409, body: { conflict: true, reason: outcome.reason } };
      }
      if (outcome.status === "denied") {
        return { status: 403, body: { error: outcome.reason } };
      }
      metricsState.manualDecidedCount += 1;
      if (taskRow !== undefined) {
        const evRow = database.orm
          .select({ correlationId: channelEvents.correlationId, platformOrder: channelEvents.platformOrder })
          .from(channelEvents)
          .where(eq(channelEvents.id, taskRow.eventId))
          .get();
        if (evRow !== undefined) {
          const idx = recentEvents.findIndex((item) => item.correlationId === evRow.correlationId);
          if (idx >= 0) {
            const cur = recentEvents[idx]!;
            const nextList = [...recentEvents];
            nextList[idx] = {
              ...cur,
              classification,
              decisionSource: "MANUAL",
              scoreDelta: outcome.actualDelta ?? 0,
            };
            recentEvents = nextList;
          }
          if (verdict.downstream === "ALLOW") {
            const nowIso = now().toISOString();
            const content = approvedContent.readApproved({
              channelId,
              correlationId: evRow.correlationId,
              nowIso,
            });
            if (content) {
              metricsState.deliveredCount += 1;
              recordOutputFrame(
                buildProtocolSample({
                  verdict: "ALLOW",
                  deliveryId: `manual-${taskId}`,
                  deliverySequence: ++deliverySequence,
                  platformOrder: evRow.platformOrder,
                  validUntil: new Date(Date.parse(nowIso) + 300_000).toISOString(),
                  nowIso,
                  label: content.label ?? null,
                  text: content.text,
                  translation: content.translation,
                  payment: content.payment ?? null,
                }),
              );
            }
          }
        }
      }
      return { status: 200, body: { ok: true, seq: outcome.seq, scoring: outcome.scoring } };
    },
    async inspectAnatomy(input) {
      const nowIso = now().toISOString();
      const sub = ensureSubject(input.subjectKey, nowIso);
      const inspection = await inspectMessageAnatomy({
        channelId,
        subjectKey: input.subjectKey,
        text: input.text,
        language: input.language,
        isPaid: input.isPaid ?? false,
        score: sub.currentScore,
        hasException: sub.hasException,
        fastPassThreshold: FAST_PASS_SCORE_THRESHOLD,
        nowIso,
        checker,
        transliterator,
      });
      let committedCorrelationId: string | null = null;
      if (input.commit) {
        const res = await this.ingestCustom({
          subjectKey: input.subjectKey,
          text: input.text,
          language: input.language,
          isPaid: input.isPaid,
          amountDisplay: input.amountDisplay,
        });
        committedCorrelationId = res.correlationId;
      }
      return { ...inspection, committedCorrelationId };
    },
    async transitionIdentity(input) {
      const nowIso = now().toISOString();
      const sub = ensureSubject(input.subjectKey, nowIso);
      const sourceEventRef = `sbx-id-trans-${randomUUID().slice(0, 8)}`;
      const change = await scoring.applyIdentityTransition({
        channelId,
        subjectKey: input.subjectKey,
        nextKind: input.toKind,
        sourceEventRef,
        effectiveFrom: nowIso,
      });
      runShortTransaction(database, (tx) => {
        tx.insert(subjectIdentities)
          .values({
            id: `sbx-id-${randomUUID().slice(0, 8)}`,
            subjectId: sub.id,
            identityKind: input.toKind,
            sourceEventRef,
            effectiveFrom: nowIso,
            effectiveTo: null,
            observedAt: nowIso,
          })
          .run();
      });
      auditLog.insertChangeLog({
        id: `sbx-chg-${randomUUID().slice(0, 8)}`,
        channelId,
        occurredAt: nowIso,
        actorKind: "SYSTEM",
        actorRef: "sandbox-identity",
        changeKind: "SCORE_CHANGED",
        summary: `SANDBOX_IDENTITY_TRANSITION ${sub.identityKind} -> ${input.toKind} delta=${change.delta}`,
        summaryCode: "SCORE_ADJUSTED",
        summaryParams: { subject: input.subjectKey, from: sub.identityKind, to: input.toKind, delta: change.delta },
        outcome: "SUCCEEDED",
        correlationId: null,
        expiresAt: new Date(Date.parse(nowIso) + 7 * 86_400_000).toISOString(),
      });
      const updated = ensureSubject(input.subjectKey, nowIso);
      return {
        subjectKey: input.subjectKey,
        previousKind: sub.identityKind,
        nextKind: input.toKind,
        delta: change.delta,
        currentScore: updated.currentScore,
      };
    },
    confirmCandidate(candidateId, action = "REVIEW") {
      const outcome = candidateStore.confirm({
        cardId: candidateId,
        channelId,
        actorRef: "sandbox-moderator",
      });
      if (outcome.status === "NOT_FOUND") {
        return { ok: false, status: 404, error: "CANDIDATE_NOT_FOUND" };
      }
      if (outcome.status === "ALREADY_DECIDED") {
        return { ok: false, status: 409, error: "CANDIDATE_ALREADY_DECIDED" };
      }
      let ruleVersion = outcome.card.ruleVersion ?? 1;
      if (action === "BLOCK") {
        const currentEntries = readTermEntries(database, channelId);
        const updatedEntries = currentEntries.map((e) =>
          e.term === outcome.card.term && e.listKind === "BLACKLIST"
            ? { ...e, action: "BLOCK" as const }
            : e,
        );
        const published = publishTermList(database, {
          channelId,
          entries: updatedEntries,
          actorRef: "sandbox-moderator",
          now: now(),
          baseRuleSetOverride: SANDBOX_RULE_SET,
        });
        ruleVersion = published.version;
      } else {
        // Ensure SANDBOX_RULE_SET custom groups remain preserved on candidate confirmation
        const currentEntries = readTermEntries(database, channelId);
        const published = publishTermList(database, {
          channelId,
          entries: currentEntries,
          actorRef: "sandbox-moderator",
          now: now(),
          baseRuleSetOverride: SANDBOX_RULE_SET,
        });
        ruleVersion = published.version;
      }
      checker.invalidate(channelId);
      return { ok: true, ruleVersion };
    },
    rejectCandidate(candidateId) {
      const outcome = candidateStore.reject({
        cardId: candidateId,
        channelId,
        actorRef: "sandbox-moderator",
      });
      if (outcome.status === "NOT_FOUND") {
        return { ok: false, status: 404, error: "CANDIDATE_NOT_FOUND" };
      }
      if (outcome.status === "ALREADY_DECIDED") {
        return { ok: false, status: 409, error: "CANDIDATE_ALREADY_DECIDED" };
      }
      const nowIso = now().toISOString();
      auditLog.insertChangeLog({
        id: `sbx-chg-${randomUUID().slice(0, 8)}`,
        channelId,
        occurredAt: nowIso,
        actorKind: "ACCOUNT",
        actorRef: "sandbox-moderator",
        changeKind: "TERM_CHANGED",
        summary: `SANDBOX_CANDIDATE_REJECTED term=${outcome.card.term}`,
        summaryCode: "TERM_DISABLED",
        summaryParams: { term: outcome.card.term },
        outcome: "SUCCEEDED",
        correlationId: outcome.card.sourceCorrelationId,
        expiresAt: new Date(Date.parse(nowIso) + 7 * 86_400_000).toISOString(),
      });
      return { ok: true };
    },
    listWordlist() {
      const latest = readLatestRuleVersion(database, channelId);
      return {
        ruleVersion: latest?.version ?? 1,
        entries: readTermEntries(database, channelId),
        versions: readTermListVersions(database, channelId, 20),
        categories: readTermCategories(database, channelId),
      };
    },
    appendWordlistTerm(input) {
      const current = readTermEntries(database, channelId);
      const nextEntry: ExtendedTermEntry = {
        id: `sbx-term-${randomUUID().slice(0, 8)}`,
        listKind: input.listKind,
        term: input.term.trim(),
        categoryCode: input.categoryCode,
        matchKind: input.matchKind,
        enabled: true,
        language: input.language ?? "und",
        action: input.action ?? "BLOCK",
      };
      const saved = publishTermList(database, {
        channelId,
        entries: [nextEntry, ...current],
        actorRef: "sandbox-streamer",
        now: now(),
        baseRuleSetOverride: SANDBOX_RULE_SET,
      });
      checker.invalidate(channelId);
      return { ruleVersion: saved.version, entries: saved.entries };
    },
    rollbackWordlist(version) {
      const target = readTermListVersions(database, channelId, 50).find((v) => v.version === version);
      if (target === undefined) return { ok: false };
      const saved = publishTermList(database, {
        channelId,
        entries: target.entries,
        actorRef: "sandbox-streamer",
        now: now(),
        baseRuleSetOverride: SANDBOX_RULE_SET,
      });
      checker.invalidate(channelId);
      return { ok: true, ruleVersion: saved.version, entries: saved.entries };
    },
    resolveSubjectId,
    readIntegrationLogs() {
      return readIntegrationLogs(database, channelId);
    },
    setFaultConfig(input) {
      if (input.aiMode !== undefined) aiMode = input.aiMode;
      if (input.platformMode !== undefined) platformMode = input.platformMode;
      return buildFaultBanners(aiMode, platformMode);
    },
    getOutputState() {
      return {
        grants: [...issuedGrants],
        recentFrames: [...recentFrames],
      };
    },
    revokeOutputGrant(grantId) {
      const nowIso = now().toISOString();
      const revoked = revokeSandboxGrantInDb(database, channelId, grantId, nowIso);
      if (revoked) {
        issuedGrants = issuedGrants.map((g) =>
          g.grantId === grantId ? { ...g, status: "REVOKED" as const, revokedAt: nowIso } : g,
        );
        outputSubscribers?.closeGrant(grantId);
      }
      return { ok: revoked };
    },
    rotateOutputGrant(outputKind: OutputGrantKind = "OBS_OVERLAY") {
      const nowIso = now().toISOString();
      const created = issueExtraSandboxGrant(database, channelId, outputKind, nowIso);
      issuedGrants = [created, ...issuedGrants].slice(0, 8);
      return created;
    },
    async retractDelivery(eventId) {
      const evRow = database.orm
        .select({
          id: channelEvents.id,
          correlationId: channelEvents.correlationId,
          platformOrder: channelEvents.platformOrder,
        })
        .from(channelEvents)
        .where(and(eq(channelEvents.id, eventId), eq(channelEvents.channelId, channelId)))
        .get();
      if (evRow === undefined) {
        return { ok: false, status: 404, error: "EVENT_NOT_FOUND" };
      }
      const curVerdict = database.orm
        .select({ id: verdicts.id, seq: verdicts.seq })
        .from(verdicts)
        .where(and(eq(verdicts.eventId, eventId), eq(verdicts.isCurrent, 1)))
        .get();
      if (curVerdict === undefined) {
        return { ok: false, status: 409, error: "NO_CURRENT_VERDICT" };
      }
      const nowIso = now().toISOString();
      const validUntil = new Date(Date.parse(nowIso) + 300_000).toISOString();
      const delId = `sbx-del-retract-${randomUUID().slice(0, 8)}`;
      const delSeq = ++deliverySequence;
      const newVerdictId = `sbx-verd-${randomUUID().slice(0, 8)}`;
      runShortTransaction(database, (tx) => {
        tx.update(verdicts).set({ isCurrent: 0 }).where(eq(verdicts.id, curVerdict.id)).run();
        tx.insert(verdicts)
          .values({
            id: newVerdictId,
            eventId,
            taskId: null,
            seq: curVerdict.seq + 1,
            classification: "BLOCK",
            downstream: "BLOCK",
            source: "MANUAL",
            isCurrent: 1,
            decidedAt: nowIso,
            decidedByRef: "sandbox-moderator",
          })
          .run();
        tx.insert(deliveries)
          .values({
            id: delId,
            eventId,
            verdictId: newVerdictId,
            outputGrantId: null,
            deliverySequence: delSeq,
            platformOrder: evRow.platformOrder,
            validUntil,
            status: "PENDING",
            attempts: 0,
            updatedAt: nowIso,
          })
          .run();
      });

      metricsState.retractedCount += 1;
      recordOutputFrame(
        buildProtocolSample({
          verdict: "BLOCK",
          deliveryId: delId,
          deliverySequence: delSeq,
          platformOrder: evRow.platformOrder,
          validUntil,
          nowIso,
          label: null,
          text: "",
          translation: null,
          payment: null,
        }),
      );
      auditLog.insertChangeLog({
        id: `sbx-chg-${randomUUID().slice(0, 8)}`,
        channelId,
        occurredAt: nowIso,
        actorKind: "ACCOUNT",
        actorRef: "sandbox-moderator",
        changeKind: "MANUAL_VERDICT",
        summary: `SANDBOX_WARD_BLOCKED event=${eventId}`,
        summaryCode: "MANUAL_VERDICT_OVERTURNED",
        summaryParams: { before: "ALLOW", after: "BLOCK" },
        outcome: "SUCCEEDED",
        correlationId: evRow.correlationId,
        expiresAt: new Date(Date.parse(nowIso) + 7 * 86_400_000).toISOString(),
      });
      recentEvents = recentEvents.map((item) =>
        item.eventId === eventId
          ? { ...item, classification: "BLOCK", decisionSource: "MANUAL" }
          : item,
      );
      return { ok: true };
    },
    previewCsv(input) {
      const parsed = previewSandboxCsv(input);
      if (!input.commit || parsed.rows.length === 0) {
        return parsed;
      }
      const existing = readTermEntries(database, channelId);
      const imported: ExtendedTermEntry[] = parsed.rows.map((row) => ({
        id: `sbx-csv-${randomUUID().slice(0, 8)}`,
        listKind: input.listKind ?? "BLACKLIST",
        term: row.term,
        categoryCode: row.categoryCode,
        matchKind: row.matchKind,
        enabled: true,
        language: row.language,
        action: row.action === "BLOCK" ? "BLOCK" : "REVIEW",
      }));
      const saved = publishTermList(database, {
        channelId,
        entries: [...imported, ...existing],
        actorRef: "sandbox-csv-import",
        now: now(),
        baseRuleSetOverride: SANDBOX_RULE_SET,
      });
      checker.invalidate(channelId);
      return { ...parsed, ruleVersion: saved.version };
    },
    previewRbac(roles) {
      return previewSandboxRbac(roles);
    },
    snapshot() {
      const nowIso = now().toISOString();
      const feed = readDockAndModerationFeed(database, channelId, {
        includeOriginal: true,
        nowIso,
      });
      const subRows = database.orm
        .select({
          subjectId: subjects.id,
          subjectKey: subjects.platformSubjectKey,
          processingGeneration: subjects.processingGeneration,
          currentScore: subjectScores.currentScore,
        })
        .from(subjects)
        .innerJoin(subjectScores, eq(subjectScores.subjectId, subjects.id))
        .where(eq(subjects.channelId, channelId))
        .all();

      const idBySubject = new Map<string, IdentityKind>();
      for (const s of subRows) {
        const idRow = database.orm
          .select({ identityKind: subjectIdentities.identityKind })
          .from(subjectIdentities)
          .where(eq(subjectIdentities.subjectId, s.subjectId))
          .orderBy(desc(subjectIdentities.effectiveFrom), desc(subjectIdentities.id))
          .limit(1)
          .get();
        if (idRow) idBySubject.set(s.subjectId, idRow.identityKind as IdentityKind);
      }

      const excSet = new Set(
        database.orm
          .select({ subjectId: scoreExceptions.subjectId })
          .from(scoreExceptions)
          .where(and(eq(scoreExceptions.channelId, channelId), isNull(scoreExceptions.removedAt)))
          .all()
          .map((r) => r.subjectId),
      );

      const approvedRows = database.orm
        .select({
          eventId: channelEvents.id,
          correlationId: channelEvents.correlationId,
          subjectKey: subjects.platformSubjectKey,
          decidedAt: verdicts.decidedAt,
        })
        .from(channelEvents)
        .innerJoin(subjects, eq(subjects.id, channelEvents.subjectId))
        .innerJoin(verdicts, and(eq(verdicts.eventId, channelEvents.id), eq(verdicts.isCurrent, 1)))
        .where(and(eq(channelEvents.channelId, channelId), eq(verdicts.downstream, "ALLOW")))
        .orderBy(desc(channelEvents.platformOrder))
        .limit(20)
        .all();

      const paymentsByEvent = EventPaymentStore.listByEventIds(
        database,
        approvedRows.map((row) => row.eventId),
      );

      const approvedStage: SandboxApprovedStageItem[] = [];
      for (const row of approvedRows) {
        const content = approvedContent.readApproved({
          channelId,
          correlationId: row.correlationId,
          nowIso,
        });
        if (content !== undefined) {
          const payment = paymentsByEvent.get(row.eventId) ?? null;
          approvedStage.push({
            eventId: row.eventId,
            correlationId: row.correlationId,
            subjectKey: row.subjectKey,
            text: content.text,
            payment,
            amountDisplay: payment?.amountDisplay ?? null,
            translation: content.translation,
            decidedAt: row.decidedAt,
          });
        }
      }

      const notExpiredAt = "1970-01-01T00:00:00.000Z";
      const faults = buildFaultBanners(aiMode, platformMode);
      const latestRule = readLatestRuleVersion(database, channelId);
      const modelIssues = faults.modelFault ? [faults.modelFault.code] : [];

      return {
        banner: SANDBOX_BANNER,
        syntheticOnly: true,
        channelId,
        subjects: subRows.map((s) => ({
          subjectId: s.subjectId,
          subjectKey: s.subjectKey,
          currentScore: s.currentScore,
          processingGeneration: s.processingGeneration,
          hasException: excSet.has(s.subjectId),
          identityKind: idBySubject.get(s.subjectId) ?? "UNKNOWN",
        })),
        reviewQueue: feed.reviewQueue,
        blockedItems: feed.blockedItems,
        approvedStage,
        changeLogs: auditLog.pageChangeLogs(channelId, {
          notExpiredAt,
          correlationId: null,
          after: null,
          limit: 30,
        }),
        technicalLogs: auditLog.pageTechnicalLogs(channelId, {
          notExpiredAt,
          after: null,
          limit: 30,
        }),
        dataRequests: subRows.flatMap((s) => requestsPort.listRequests(channelId, s.subjectId)),
        candidateCards: candidateStore.listCards(channelId),
        cacheEntryCount: inProcessSubjectCache.size,
        recentEvents,
        faults,
        modelIssues,
        lastAiInspection,
        metrics: {
          totalEvents: metricsState.totalEvents,
          fastPassNoiseCount: metricsState.fastPassNoiseCount,
          fastPassScoreCount: metricsState.fastPassScoreCount,
          baseRuleBlockCount: metricsState.baseRuleBlockCount,
          aiEscalatedCount: metricsState.aiEscalatedCount,
          aiDegradedCount: metricsState.aiDegradedCount,
          manualDecidedCount: metricsState.manualDecidedCount,
          deliveredCount: metricsState.deliveredCount,
          retractedCount: metricsState.retractedCount,
          avgLatencyMs:
            metricsState.totalEvents > 0
              ? Math.round(metricsState.latencySumMs / metricsState.totalEvents)
              : 0,
        },
        wordlistVersion: latestRule?.version ?? 1,
        outputState: {
          grants: issuedGrants,
          recentFrames,
        },
      };
    },
  };
}
