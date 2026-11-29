import { CONTRACT_VERSION, type ChannelEvent, type ModerationRoute } from "@voxward/contracts";
import { parseTermCsv, type CsvDelimiter, type ParseTermCsvResult } from "../../auth/term-csv.js";
import { resolveEffectivePermissions, type RbacEffectiveEntry, type RbacRoleDefinition } from "../../auth/permissions.js";
import type { ChannelModerationCache } from "../../modules/moderation-engine/index.js";
import { classifyDeterministicNoise, type DeterministicClass } from "../../modules/moderation-engine/routing/classification.js";
import { planRoute, type RoutePlan } from "../../modules/moderation-engine/routing/truth-table.js";
import { admitRegex } from "../../modules/moderation-engine/rules/bounded-regex.js";
import type { GroupAction, HitScope, ReviewReason } from "../../modules/moderation-engine/rules/groups.js";
import { DEFAULT_NORMALIZE_OPTIONS, normalizeField, normalizeText } from "../../modules/moderation-engine/rules/normalize.js";
import type { Transliterator } from "../../modules/moderation-engine/rules/transliterate.js";

export interface AnatomyHitView {
  readonly ruleId: string;
  readonly groupId: string;
  readonly action: GroupAction;
  readonly scope: HitScope;
  readonly matchedSlices: readonly {
    readonly field: "nickname" | "body";
    readonly start: number;
    readonly end: number;
    readonly text: string;
  }[];
}

export interface MessageAnatomyResult {
  readonly rawText: string;
  readonly normalizedText: string;
  readonly readingText: string;
  readonly readingComplete: boolean;
  readonly noiseClass: DeterministicClass;
  readonly baseRoute: ModerationRoute;
  readonly ruleVersion: string | null;
  readonly score: number;
  readonly fastPassThreshold: number;
  readonly hasException: boolean;
  readonly isPaid: boolean;
  readonly truthTablePlan: RoutePlan;
  readonly hits: readonly AnatomyHitView[];
  readonly whitelistMatches: readonly AnatomyHitView[];
  readonly reasons: readonly ReviewReason[];
  readonly committedCorrelationId: string | null;
}

export async function inspectMessageAnatomy(input: {
  readonly channelId: string;
  readonly subjectKey: string;
  readonly text: string;
  readonly language?: string;
  readonly isPaid: boolean;
  readonly score: number;
  readonly hasException: boolean;
  readonly fastPassThreshold: number;
  readonly nowIso: string;
  readonly checker: ChannelModerationCache;
  readonly transliterator: Transliterator;
}): Promise<Omit<MessageAnatomyResult, "committedCorrelationId">> {
  const { channelId, subjectKey, text, language, isPaid, score, hasException, fastPassThreshold, nowIso, checker, transliterator } =
    input;

  const event: ChannelEvent = {
    contractVersion: CONTRACT_VERSION,
    channelId,
    platform: "youtube",
    platformMessageId: `anatomy-${Date.now()}`,
    platformOrder: 0,
    receivedAt: nowIso,
    correlationId: `anatomy-corr-${Date.now()}`,
    body: text,
    ...(language && language !== "und" ? { language } : {}),
    sender: { contractVersion: CONTRACT_VERSION, senderRef: subjectKey },
  };

  const verdict = await checker.check(event, language && language !== "und" ? { language } : undefined);
  const normalizedText = normalizeField("body", text, DEFAULT_NORMALIZE_OPTIONS).text;
  const reading = transliterator.transliterate("body", text);
  const noiseClass = classifyDeterministicNoise(text);
  const whitelisted = (verdict.whitelistMatches?.length ?? 0) > 0;

  const truthTablePlan = planRoute({
    baseRoute: verdict.route,
    exceptionMarked: hasException,
    paidText: isPaid,
    whitelisted,
    noise: noiseClass === "NOISE",
    scoreReachesFastPass: score >= fastPassThreshold,
  });

  const mapHits = (list: typeof verdict.hits): readonly AnatomyHitView[] =>
    list.map((hit) => ({
      ruleId: hit.ruleId,
      groupId: hit.groupId,
      action: hit.action,
      scope: hit.scope,
      matchedSlices: hit.spans.map((s) => ({
        field: s.field,
        start: s.start,
        end: s.end,
        text: (s.field === "body" ? text : subjectKey).slice(s.start, s.end),
      })),
    }));

  return {
    rawText: text,
    normalizedText,
    readingText: reading.mapped.text,
    readingComplete: reading.complete,
    noiseClass,
    baseRoute: verdict.route,
    ruleVersion: verdict.ruleVersion,
    score,
    fastPassThreshold,
    hasException,
    isPaid,
    truthTablePlan,
    hits: mapHits(verdict.hits),
    whitelistMatches: mapHits(verdict.whitelistMatches ?? []),
    reasons: verdict.reasons,
  };
}

export function previewSandboxCsv(input: {
  readonly csvText: string;
  readonly delimiter?: CsvDelimiter;
  readonly listKind?: "BLACKLIST" | "WHITELIST";
  readonly defaultCategoryCode?: string;
}): ParseTermCsvResult {
  return parseTermCsv(input.csvText, {
    delimiter: input.delimiter ?? ",",
    listKind: input.listKind ?? "BLACKLIST",
    defaultCategoryCode: input.defaultCategoryCode ?? "spam",
    maxRows: 100,
    normalizedTermIsEmpty: (term) => normalizeText(term, DEFAULT_NORMALIZE_OPTIONS).trim().length === 0,
    validateRegexPattern: (pattern) => {
      const check = admitRegex(pattern);
      return check.ok ? { ok: true } : { ok: false, code: check.rejection };
    },
  });
}

export function previewSandboxRbac(roles: readonly RbacRoleDefinition[]): readonly RbacEffectiveEntry[] {
  return resolveEffectivePermissions(roles);
}
