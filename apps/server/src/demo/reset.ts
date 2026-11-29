import { eq, inArray, like } from "drizzle-orm";
import type { SubjectCacheHub } from "@voxward/contracts";
import type { VoxwardDatabase } from "../db/client.js";
import {
  authOutputTokens,
  changeLogs,
  channelEvents,
  channels,
  credentialRefs,
  dataRequestItems,
  dataRequests,
  deliveries,
  deploymentSettings,
  eventPayments,
  listEntries,
  outputGrants,
  ruleTerms,
  ruleVersions,
  scoreExceptions,
  scoreLedger,
  scoreOutcomes,
  subjectIdentities,
  subjectNicknameChanges,
  subjectScores,
  subjects,
  tasks,
  technicalLogEvidence,
  technicalLogs,
  verdicts,
  wordlistSnapshots,
} from "../db/schema/index.js";
import { runShortTransaction } from "../db/transaction.js";
import type { ExtendedTermEntry } from "../db/channel-settings-store.js";
import type { RuleSetInput } from "../modules/moderation-engine/rules/groups.js";
import type { CandidateStore } from "../modules/moderation-engine/index.js";
import { SANDBOX_CHANNEL_ID, SANDBOX_SUBJECT_SEEDS } from "./synthetic-source.js";

export const SANDBOX_RULE_SET: RuleSetInput = {
  version: "1",
  groups: [
    {
      id: "sandbox-block",
      action: { kind: "BLOCK" },
      rules: [
        { id: "r-spam-link", kind: "normalized", text: "spam-link-xyz" },
        { id: "r-toxic-abuse", kind: "normalized", text: "toxic-abuse" },
        { id: "r-exact-nitro", kind: "exact", text: "FREE_NITRO_DROP", wholeField: false, language: "en" },
        { id: "r-regex-bitly", kind: "regex", source: "https?://bit\\.ly/[a-z0-9]{4,8}" },
        { id: "r-ja-yami", kind: "normalized", text: "闇バイト募集", language: "ja" },
      ],
    },
    {
      id: "sandbox-review",
      action: { kind: "REVIEW" },
      rules: [{ id: "r-check-link", kind: "normalized", text: "check this link" }],
    },
    {
      id: "sandbox-reading-review",
      action: { kind: "REVIEW" },
      rules: [{ id: "r-reading-jiaweixin", kind: "reading", text: "jiaweixin" }],
    },
    {
      id: "sandbox-deduct",
      action: { kind: "DEDUCT", deduction: 4 },
      rules: [{ id: "r-deduct-spoiler", kind: "normalized", text: "mild-spoiler-tag" }],
    },
  ],
  whitelist: [
    { id: "wl-88888888", kind: "normalized", text: "88888888" },
    { id: "wl-ggwp", kind: "exact", text: "ggwp", wholeField: true },
  ],
};

export interface SandboxResetContext {
  readonly database: VoxwardDatabase;
  readonly subjectCaches: SubjectCacheHub;
  readonly candidateStore: CandidateStore;
  readonly channelId?: string;
  readonly now?: () => Date;
  readonly onReset?: () => void;
}

function idPrefixOf(channelId: string): string {
  return channelId === SANDBOX_CHANNEL_ID ? "sbx" : channelId;
}

function buildInitialTerms(prefix: string): readonly ExtendedTermEntry[] {
  return [
    {
      id: `${prefix}-term-1`,
      listKind: "BLACKLIST",
      term: "spam-link-xyz",
      categoryCode: "spam",
      matchKind: "NORMALIZED",
      enabled: true,
      language: "en",
      action: "BLOCK",
    },
    {
      id: `${prefix}-term-2`,
      listKind: "BLACKLIST",
      term: "toxic-abuse",
      categoryCode: "abuse",
      matchKind: "NORMALIZED",
      enabled: true,
      language: "en",
      action: "BLOCK",
    },
    {
      id: `${prefix}-term-3`,
      listKind: "BLACKLIST",
      term: "check this link",
      categoryCode: "spam",
      matchKind: "NORMALIZED",
      enabled: true,
      language: "en",
      action: "REVIEW",
    },
    {
      id: `${prefix}-term-4`,
      listKind: "BLACKLIST",
      term: "FREE_NITRO_DROP",
      categoryCode: "spam",
      matchKind: "CONTAINS",
      enabled: true,
      language: "en",
      action: "BLOCK",
    },
    {
      id: `${prefix}-term-5`,
      listKind: "BLACKLIST",
      term: "https?://bit\\.ly/[a-z0-9]{4,8}",
      categoryCode: "spam",
      matchKind: "REGEX",
      enabled: true,
      language: "und",
      action: "BLOCK",
    },
    {
      id: `${prefix}-term-6`,
      listKind: "BLACKLIST",
      term: "jiaweixin",
      categoryCode: "sensitive",
      matchKind: "PHONETIC",
      enabled: true,
      language: "zh-Hans",
      action: "REVIEW",
    },
    {
      id: `${prefix}-term-7`,
      listKind: "BLACKLIST",
      term: "闇バイト募集",
      categoryCode: "sensitive",
      matchKind: "NORMALIZED",
      enabled: true,
      language: "ja",
      action: "BLOCK",
    },
    {
      id: `${prefix}-term-8`,
      listKind: "WHITELIST",
      term: "88888888",
      categoryCode: "friendly",
      matchKind: "NORMALIZED",
      enabled: true,
      language: "und",
      action: "REVIEW",
    },
  ];
}

function toDbKind(kind: ExtendedTermEntry["matchKind"]) {
  if (kind === "REGEX") return "CONSTRAINED_REGEX" as const;
  if (kind === "PHONETIC") return "CROSS_LANGUAGE_PHONETIC" as const;
  return kind;
}

/**
 * Purges all persisted SQLite rows, deployment_settings keys, SubjectCacheHub entries,
 * and CandidateStore cards belonging to a single sandbox channel.
 */
export function purgeSandboxChannel(
  ctx: Pick<SandboxResetContext, "database" | "subjectCaches" | "candidateStore" | "onReset"> & {
    readonly channelId: string;
  },
): void {
  const { database, subjectCaches, candidateStore, channelId } = ctx;
  const subjectRows = database.orm
    .select({ id: subjects.id, subjectKey: subjects.platformSubjectKey })
    .from(subjects)
    .where(eq(subjects.channelId, channelId))
    .all();
  const subjectIds = subjectRows.map((r) => r.id);

  const correlationIds = database.orm
    .select({ correlationId: channelEvents.correlationId })
    .from(channelEvents)
    .where(eq(channelEvents.channelId, channelId))
    .all()
    .map((r) => r.correlationId);

  for (const sub of subjectRows) {
    for (const cacheName of subjectCaches.names) {
      subjectCaches.forgetSubject(cacheName, channelId, sub.subjectKey, correlationIds);
    }
  }
  if (correlationIds.length > 0) {
    candidateStore.removeBySourceCorrelations(channelId, correlationIds);
  }
  const remainingCards = candidateStore.listCards(channelId);
  if (remainingCards.length > 0) {
    candidateStore.removeBySourceCorrelations(
      channelId,
      remainingCards.map((c) => c.sourceCorrelationId),
    );
  }

  runShortTransaction(database, (tx) => {
    const eventIds = tx
      .select({ id: channelEvents.id })
      .from(channelEvents)
      .where(eq(channelEvents.channelId, channelId))
      .all()
      .map((r) => r.id);

    const logIds = tx
      .select({ id: technicalLogs.id })
      .from(technicalLogs)
      .where(eq(technicalLogs.channelId, channelId))
      .all()
      .map((r) => r.id);

    const requestIds = tx
      .select({ id: dataRequests.id })
      .from(dataRequests)
      .where(eq(dataRequests.channelId, channelId))
      .all()
      .map((r) => r.id);

    if (eventIds.length > 0) {
      tx.delete(deliveries).where(inArray(deliveries.eventId, eventIds)).run();
      tx.delete(verdicts).where(inArray(verdicts.eventId, eventIds)).run();
      tx.delete(tasks).where(inArray(tasks.eventId, eventIds)).run();
    }
    if (logIds.length > 0) {
      tx.delete(technicalLogEvidence).where(inArray(technicalLogEvidence.logId, logIds)).run();
    }
    tx.delete(technicalLogs).where(eq(technicalLogs.channelId, channelId)).run();
    tx.delete(changeLogs).where(eq(changeLogs.channelId, channelId)).run();

    if (requestIds.length > 0) {
      tx.delete(dataRequestItems).where(inArray(dataRequestItems.requestId, requestIds)).run();
    }
    tx.delete(scoreExceptions).where(eq(scoreExceptions.channelId, channelId)).run();
    tx.delete(dataRequests).where(eq(dataRequests.channelId, channelId)).run();
    tx.delete(listEntries).where(eq(listEntries.channelId, channelId)).run();

    if (subjectIds.length > 0) {
      tx.delete(scoreOutcomes).where(inArray(scoreOutcomes.subjectId, subjectIds)).run();
      tx.delete(scoreLedger).where(inArray(scoreLedger.subjectId, subjectIds)).run();
      tx.delete(subjectIdentities).where(inArray(subjectIdentities.subjectId, subjectIds)).run();
      tx.delete(subjectNicknameChanges).where(inArray(subjectNicknameChanges.subjectId, subjectIds)).run();
      tx.delete(subjectScores).where(inArray(subjectScores.subjectId, subjectIds)).run();
    }

    tx.delete(eventPayments).where(eq(eventPayments.channelId, channelId)).run();
    tx.delete(channelEvents).where(eq(channelEvents.channelId, channelId)).run();
    tx.delete(subjects).where(eq(subjects.channelId, channelId)).run();
    tx.delete(outputGrants).where(eq(outputGrants.channelId, channelId)).run();
    tx.delete(credentialRefs).where(eq(credentialRefs.channelId, channelId)).run();
    tx.delete(authOutputTokens).where(eq(authOutputTokens.channelId, channelId)).run();
    tx.delete(ruleTerms).where(eq(ruleTerms.channelId, channelId)).run();
    tx.delete(wordlistSnapshots).where(eq(wordlistSnapshots.channelId, channelId)).run();
    tx.delete(ruleVersions).where(eq(ruleVersions.channelId, channelId)).run();
    tx.delete(deploymentSettings).where(like(deploymentSettings.key, `channel:${channelId}:%`)).run();
    tx.delete(channels).where(eq(channels.id, channelId)).run();
  });

  ctx.onReset?.();
}

/**
 * Deterministically resets all sandbox channel data in SQLite and clears
 * in-memory SubjectCacheHub and CandidateStore state for the sandbox channel.
 */
export function resetSandboxState(ctx: SandboxResetContext): { readonly resetAt: string } {
  const channelId = ctx.channelId ?? SANDBOX_CHANNEL_ID;
  const prefix = idPrefixOf(channelId);
  const nowIso = (ctx.now ? ctx.now() : new Date()).toISOString();
  const expiresAt = new Date(Date.parse(nowIso) + 7 * 86_400_000).toISOString();

  purgeSandboxChannel({ ...ctx, channelId });

  const initialTerms = buildInitialTerms(prefix);

  runShortTransaction(ctx.database, (tx) => {
    tx.insert(channels)
      .values({
        id: channelId,
        platform: "youtube",
        platformChannelRef:
          channelId === SANDBOX_CHANNEL_ID ? "synthetic-sandbox-room-01" : `synthetic-sandbox-${channelId}`,
        displayName: "VoxWard Synthetic Sandbox",
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .run();

    tx.insert(ruleVersions)
      .values({
        id: `${prefix}-rule-v1`,
        channelId,
        version: 1,
        ruleJson: JSON.stringify(SANDBOX_RULE_SET),
        createdAt: nowIso,
        createdByRef: "sandbox-system",
      })
      .run();

    tx.insert(wordlistSnapshots)
      .values({
        id: `${prefix}-snap-v1`,
        channelId,
        ruleVersion: 1,
        entriesJson: JSON.stringify(initialTerms),
        createdAt: nowIso,
        createdByRef: "sandbox-system",
      })
      .run();

    tx.insert(ruleTerms)
      .values(
        initialTerms.map((term) => ({
          id: term.id,
          channelId,
          term: term.term,
          matchKind: toDbKind(term.matchKind),
          language: term.language ?? "und",
          groupCode: term.categoryCode,
          listKind: term.listKind,
          enabled: term.enabled ? 1 : 0,
          action: term.action ?? "REVIEW",
          createdAt: nowIso,
          createdByRef: "sandbox-system",
          retiredAt: null,
        })),
      )
      .run();

    for (const seed of SANDBOX_SUBJECT_SEEDS) {
      const subjectId = channelId === SANDBOX_CHANNEL_ID ? seed.id : `${prefix}-${seed.subjectKey}`;
      tx.insert(subjects)
        .values({
          id: subjectId,
          channelId,
          platformSubjectKey: seed.subjectKey,
          processingGeneration: 0,
          createdAt: nowIso,
        })
        .run();

      tx.insert(subjectScores)
        .values({
          subjectId,
          identityBaseScore: seed.initialScore,
          behaviorAdjustTotal: 0,
          currentScore: seed.initialScore,
          version: 0,
          lastRewardAt: null,
          updatedAt: nowIso,
        })
        .run();

      tx.insert(subjectIdentities)
        .values({
          id: `${prefix}-id-${seed.subjectKey}`,
          subjectId,
          identityKind: seed.identityKind,
          sourceEventRef: `${channelId}:seed:${seed.subjectKey}`,
          effectiveFrom: nowIso,
          effectiveTo: null,
          observedAt: nowIso,
        })
        .run();
    }

    tx.insert(changeLogs)
      .values({
        id: `${prefix}-chg-reset-${Date.now()}`,
        channelId,
        occurredAt: nowIso,
        actorKind: "SYSTEM",
        actorRef: "sandbox-reset",
        changeKind: "CONFIG_CHANGED",
        summary: "SANDBOX_RESET deterministic synthetic baseline initialized",
        summaryCode: "SANDBOX_RESET",
        summaryParamsJson: null,
        outcome: "SUCCEEDED",
        correlationId: null,
        expiresAt,
      })
      .run();
  });

  ctx.onReset?.();
  return { resetAt: nowIso };
}
