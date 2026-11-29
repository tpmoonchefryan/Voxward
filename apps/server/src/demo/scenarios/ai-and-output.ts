import {
  CONTRACT_VERSION,
  type AiBatchInput,
  type InternalClassification,
  type NativeFrame,
  type OutputGrantKind,
  type ScPayment,
} from "@voxward/contracts";
import { and, desc, eq, isNull } from "drizzle-orm";
import { issueNativeGrant } from "../../auth/output-grants.js";
import type { VoxwardDatabase } from "../../db/client.js";
import { revokeOutputGrant } from "../../db/output-store.js";
import { credentialRefs, outputGrants } from "../../db/schema/index.js";
import { runShortTransaction } from "../../db/transaction.js";
import { validateModerationBatch, validateScBatch } from "../../modules/inference-provider/index.js";
import type { GeneratedTextChecker } from "../../modules/inference-provider/validation/output-text-check.js";
import { createBlivechatAdapter } from "../../modules/output/index.js";
import { blockedFrame, deliverFrame } from "../../modules/output-adapter/native-protocol.js";
import type { ChannelModerationCache } from "../../modules/moderation-engine/index.js";
import type { SyntheticChatEvent } from "../synthetic-source.js";

export type AiFaultMode =
  | "normal"
  | "slow"
  | "timeout"
  | "invalid-json"
  | "schema-mismatch"
  | "refusal";

export type PlatformFaultMode = "normal" | "quota-warning" | "stream-reconnecting";

export interface SandboxFaultState {
  readonly aiMode: AiFaultMode;
  readonly platformMode: PlatformFaultMode;
  readonly platformFault: { readonly code: string; readonly message: string } | null;
  readonly modelFault: { readonly code: string; readonly message: string } | null;
}

export interface AiInspectionRecord {
  readonly correlationId: string;
  readonly occurredAt: string;
  readonly mode: AiFaultMode;
  readonly taskKind: "REALTIME_REVIEW" | "PAID_TEXT_REVIEW";
  readonly redactedLocalOnly: {
    readonly subjectId: string;
    readonly subjectKey: string;
    readonly currentScore: number;
    readonly oauthSecretsExposed: false;
    readonly sessionTokenRedacted: true;
  };
  readonly outboundPromptPayload: AiBatchInput & { readonly taskKind: "REALTIME_REVIEW" | "PAID_TEXT_REVIEW" };
  readonly rawModelOutput: string;
  readonly validationOutcome: {
    readonly ok: boolean;
    readonly errorCode: string | null;
    readonly degradedToManualQueue: boolean;
  };
}

export interface OutputGrantView {
  readonly grantId: string;
  readonly outputKind: OutputGrantKind;
  readonly credential: string;
  readonly status: "ACTIVE" | "REVOKED";
  readonly createdAt: string;
  readonly revokedAt: string | null;
}

export interface OutputFrameSample {
  readonly recordedAt: string;
  readonly nativeFrame: NativeFrame;
  readonly blivechatFrame: unknown;
}

export interface SandboxOutputState {
  readonly grants: readonly OutputGrantView[];
  readonly recentFrames: readonly OutputFrameSample[];
}

export function buildFaultBanners(aiMode: AiFaultMode, platformMode: PlatformFaultMode): SandboxFaultState {
  const platformFault =
    platformMode === "quota-warning"
      ? { code: "YT_QUOTA_NEAR_LIMIT", message: "YouTube Live Chat v3 synthetic quota at 92% — polling backoff active" }
      : platformMode === "stream-reconnecting"
        ? { code: "STREAM_RECONNECTING", message: "Platform chat stream reconnecting — replay dedup cursor held" }
        : null;

  let modelFault: SandboxFaultState["modelFault"] = null;
  if (aiMode === "slow") {
    modelFault = { code: "AI_HIGH_LATENCY", message: "Synthetic AI worker experiencing elevated latency (180ms)" };
  } else if (aiMode === "timeout") {
    modelFault = { code: "AI_DEADLINE_EXCEEDED", message: "AI worker timed out — ambiguous events degraded to Manual Review" };
  } else if (aiMode === "invalid-json") {
    modelFault = { code: "AI_JSON_PARSE_FAILED", message: "AI returned truncated JSON — schema gate rejected & degraded to Manual Review" };
  } else if (aiMode === "schema-mismatch") {
    modelFault = { code: "AI_SCHEMA_ENUM_INVALID", message: "AI output failed ModerationBatchV1 enum validation — degraded to Manual Review" };
  } else if (aiMode === "refusal") {
    modelFault = { code: "AI_PROVIDER_REFUSAL", message: "AI provider refused safety prompt — degraded to Manual Review" };
  }

  return { aiMode, platformMode, platformFault, modelFault };
}

export async function runSyntheticAiEvaluation(input: {
  readonly event: SyntheticChatEvent;
  readonly subjectId: string;
  readonly currentScore: number;
  readonly correlationId: string;
  readonly batchId: string;
  readonly nowIso: string;
  readonly aiMode: AiFaultMode;
  readonly checker: ChannelModerationCache;
}): Promise<{
  readonly ok: boolean;
  readonly classification: InternalClassification;
  readonly translatedText: string | null;
  readonly inspection: AiInspectionRecord;
  readonly errorCode: string | null;
  readonly latencyMs: number;
}> {
  const { event, subjectId, currentScore, correlationId, batchId, nowIso, aiMode, checker } = input;
  const taskKind: "REALTIME_REVIEW" | "PAID_TEXT_REVIEW" = event.isPaid ? "PAID_TEXT_REVIEW" : "REALTIME_REVIEW";
  const batchInput: AiBatchInput = {
    items: [{ itemId: "item-1", text: event.text }],
  };
  const redactedLocalOnly = {
    subjectId,
    subjectKey: event.subjectKey,
    currentScore,
    oauthSecretsExposed: false as const,
    sessionTokenRedacted: true as const,
  };
  const outboundPromptPayload = { ...batchInput, taskKind };

  const generatedTextChecker: GeneratedTextChecker = {
    async check(text, language) {
      const verdict = await checker.check(
        {
          contractVersion: CONTRACT_VERSION,
          channelId: event.channelId,
          platform: "youtube",
          platformMessageId: `gen-${correlationId}`,
          platformOrder: 1,
          receivedAt: nowIso,
          correlationId,
          body: text,
          sender: { contractVersion: CONTRACT_VERSION, senderRef: "ai-generated" },
        },
        language ? { language } : undefined,
      );
      return verdict.route === "PASS" ? "CLEAN" : "REJECTED";
    },
  };

  if (aiMode === "timeout") {
    return {
      ok: false,
      classification: "ALLOW_MEANINGFUL",
      translatedText: null,
      errorCode: "AI_TIMEOUT",
      latencyMs: 15000,
      inspection: {
        correlationId,
        occurredAt: nowIso,
        mode: aiMode,
        taskKind,
        redactedLocalOnly,
        outboundPromptPayload,
        rawModelOutput: "[ERROR: DEADLINE_EXCEEDED after 15000ms]",
        validationOutcome: { ok: false, errorCode: "AI_TIMEOUT", degradedToManualQueue: true },
      },
    };
  }

  if (aiMode === "refusal") {
    return {
      ok: false,
      classification: "ALLOW_MEANINGFUL",
      translatedText: null,
      errorCode: "AI_PROVIDER_REFUSAL",
      latencyMs: 42,
      inspection: {
        correlationId,
        occurredAt: nowIso,
        mode: aiMode,
        taskKind,
        redactedLocalOnly,
        outboundPromptPayload,
        rawModelOutput: '{"refusal":"Model declined to classify ambiguous content"}',
        validationOutcome: { ok: false, errorCode: "AI_PROVIDER_REFUSAL", degradedToManualQueue: true },
      },
    };
  }

  if (aiMode === "invalid-json") {
    return {
      ok: false,
      classification: "ALLOW_MEANINGFUL",
      translatedText: null,
      errorCode: "JSON_PARSE_ERROR",
      latencyMs: 28,
      inspection: {
        correlationId,
        occurredAt: nowIso,
        mode: aiMode,
        taskKind,
        redactedLocalOnly,
        outboundPromptPayload,
        rawModelOutput: '{"items":[{"itemId":"item-1","verdict":"ALLOW_MEANINGFUL","reasonCo',
        validationOutcome: { ok: false, errorCode: "JSON_PARSE_ERROR", degradedToManualQueue: true },
      },
    };
  }

  if (aiMode === "schema-mismatch") {
    const badCandidate = {
      items: [{ itemId: "item-1", verdict: "BLOCK", reasonCodes: ["UNKNOWN_SLUR_LOWER"] }],
    };
    const validation = await validateModerationBatch(badCandidate, batchInput, {
      maxItems: 20,
      generatedText: generatedTextChecker,
    });
    const code = validation.ok ? "SCHEMA_MISMATCH" : (validation.errors[0]?.code ?? "ENUM_INVALID");
    return {
      ok: false,
      classification: "ALLOW_MEANINGFUL",
      translatedText: null,
      errorCode: code,
      latencyMs: 31,
      inspection: {
        correlationId,
        occurredAt: nowIso,
        mode: aiMode,
        taskKind,
        redactedLocalOnly,
        outboundPromptPayload,
        rawModelOutput: JSON.stringify(badCandidate),
        validationOutcome: { ok: false, errorCode: code, degradedToManualQueue: true },
      },
    };
  }

  const latencyMs = aiMode === "slow" ? 180 : 18;
  if (event.isPaid) {
    const translated = event.translationText ?? `[EN] ${event.text}`;
    const candidate = {
      items: [
        {
          itemId: "item-1",
          verdict: "ALLOW_MEANINGFUL" as const,
          reasonCodes: ["NONE"] as const,
          translatedText: translated,
          slangNote: "Live VTuber community expression",
          replyCue: "Thank viewer warmly on mic",
        },
      ],
    };
    const validation = await validateScBatch(candidate, batchInput, {
      maxItems: 20,
      generatedText: generatedTextChecker,
    });
    if (!validation.ok) {
      const code = validation.errors[0]?.code ?? "SC_VALIDATION_FAILED";
      return {
        ok: false,
        classification: "ALLOW_MEANINGFUL",
        translatedText: null,
        errorCode: code,
        latencyMs,
        inspection: {
          correlationId,
          occurredAt: nowIso,
          mode: aiMode,
          taskKind,
          redactedLocalOnly,
          outboundPromptPayload,
          rawModelOutput: JSON.stringify(candidate),
          validationOutcome: { ok: false, errorCode: code, degradedToManualQueue: true },
        },
      };
    }
    const item = validation.items[0]!;
    return {
      ok: true,
      classification: item.verdict,
      translatedText: item.translatedText,
      errorCode: null,
      latencyMs,
      inspection: {
        correlationId,
        occurredAt: nowIso,
        mode: aiMode,
        taskKind,
        redactedLocalOnly,
        outboundPromptPayload,
        rawModelOutput: JSON.stringify(candidate),
        validationOutcome: { ok: true, errorCode: null, degradedToManualQueue: false },
      },
    };
  }

  const candidate = {
    items: [
      {
        itemId: "item-1",
        verdict: "ALLOW_MEANINGFUL" as const,
        reasonCodes: ["NONE"] as const,
      },
    ],
  };
  const validation = await validateModerationBatch(candidate, batchInput, {
    maxItems: 20,
    generatedText: generatedTextChecker,
  });
  return {
    ok: validation.ok,
    classification: validation.ok ? validation.items[0]!.verdict : "ALLOW_MEANINGFUL",
    translatedText: null,
    errorCode: validation.ok ? null : (validation.errors[0]?.code ?? "VALIDATION_FAILED"),
    latencyMs,
    inspection: {
      correlationId,
      occurredAt: nowIso,
      mode: aiMode,
      taskKind,
      redactedLocalOnly,
      outboundPromptPayload,
      rawModelOutput: JSON.stringify(candidate),
      validationOutcome: {
        ok: validation.ok,
        errorCode: validation.ok ? null : (validation.errors[0]?.code ?? "VALIDATION_FAILED"),
        degradedToManualQueue: !validation.ok,
      },
    },
  };
}

export function seedSandboxOutputGrants(
  database: VoxwardDatabase,
  channelId: string,
  nowIso: string,
): OutputGrantView[] {
  return runShortTransaction(database, (tx) => {
    const obs = issueNativeGrant(tx, { channelId, nowIso, outputKind: "OBS_OVERLAY" });
    const blive = issueNativeGrant(tx, { channelId, nowIso, outputKind: "BLIVECHAT" });
    return [
      { grantId: obs.grantId, outputKind: "OBS_OVERLAY", credential: obs.credential, status: "ACTIVE", createdAt: nowIso, revokedAt: null },
      { grantId: blive.grantId, outputKind: "BLIVECHAT", credential: blive.credential, status: "ACTIVE", createdAt: nowIso, revokedAt: null },
    ];
  });
}

export function issueExtraSandboxGrant(
  database: VoxwardDatabase,
  channelId: string,
  outputKind: OutputGrantKind,
  nowIso: string,
): OutputGrantView {
  return runShortTransaction(database, (tx) => {
    const issued = issueNativeGrant(tx, { channelId, nowIso, outputKind });
    return {
      grantId: issued.grantId,
      outputKind,
      credential: issued.credential,
      status: "ACTIVE",
      createdAt: nowIso,
      revokedAt: null,
    };
  });
}

export function revokeSandboxGrantInDb(
  database: VoxwardDatabase,
  channelId: string,
  grantId: string,
  nowIso: string,
): boolean {
  return runShortTransaction(database, (tx) => {
    return revokeOutputGrant(tx, { grantId, channelId, nowIso });
  });
}

export function listActiveGrantRecords(database: VoxwardDatabase, channelId: string) {
  return database.orm
    .select({
      grantId: outputGrants.id,
      outputKind: outputGrants.outputKind,
      createdAt: outputGrants.createdAt,
      revokedAt: outputGrants.revokedAt,
      secretRef: credentialRefs.secretRef,
    })
    .from(outputGrants)
    .innerJoin(credentialRefs, eq(credentialRefs.id, outputGrants.credentialRefId))
    .where(and(eq(outputGrants.channelId, channelId), isNull(outputGrants.revokedAt)))
    .orderBy(desc(outputGrants.createdAt))
    .all();
}

export function buildProtocolSample(input: {
  readonly verdict: "ALLOW" | "BLOCK";
  readonly deliveryId: string;
  readonly deliverySequence: number;
  readonly platformOrder: number;
  readonly validUntil: string;
  readonly nowIso: string;
  readonly label: string | null;
  readonly text: string;
  readonly translation: string | null;
  readonly payment: ScPayment | null;
}): OutputFrameSample {
  const nativeFrame =
    input.verdict === "BLOCK"
      ? blockedFrame({
          deliveryId: input.deliveryId,
          channelId: "",
          correlationId: "",
          verdict: "BLOCK",
          status: "PENDING",
          deliverySequence: input.deliverySequence,
          platformOrder: input.platformOrder,
          validUntil: input.validUntil,
        })
      : deliverFrame(
          {
            deliveryId: input.deliveryId,
            channelId: "",
            correlationId: "",
            verdict: "ALLOW",
            status: "PENDING",
            deliverySequence: input.deliverySequence,
            platformOrder: input.platformOrder,
            validUntil: input.validUntil,
          },
          {
            label: input.label,
            text: input.text,
            translation: input.translation,
            ...(input.payment ? { payment: input.payment } : {}),
          },
        );

  const bliveSession = createBlivechatAdapter().createSession();
  bliveSession.handleClientMessage(JSON.stringify({ cmd: 1, data: { roomId: "sandbox" } }), input.nowIso);
  const blivechatFrame = bliveSession.mapNativeFrame(nativeFrame, input.nowIso);
  return { recordedAt: input.nowIso, nativeFrame, blivechatFrame };
}
