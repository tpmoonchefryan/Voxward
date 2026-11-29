import type { IdentityKind, InternalClassification, NativeFrame, OutputGrantKind, ScPayment } from "@voxward/contracts";
import type { DataApi, RequestView, SubjectPanel } from "../data/api";
import type { FetchLike as LogsFetchLike } from "../logs/api";

export type DemoRole =
  | "DEMO_STREAMER"
  | "DEMO_MODERATOR"
  | "DEMO_PRIVACY_AUDITOR"
  | "DEMO_STAGE_VIEWER";

export type ScenarioId =
  | "normal-scoring"
  | "spam-toxicity-block"
  | "superchat-translation"
  | "manual-review"
  | "privacy-delete"
  | "privacy-delete-and-except";

export type AiFaultMode =
  | "normal"
  | "slow"
  | "timeout"
  | "invalid-json"
  | "schema-mismatch"
  | "refusal";

export type PlatformFaultMode = "normal" | "quota-warning" | "stream-reconnecting";

export interface SandboxSubjectView {
  readonly subjectId: string;
  readonly subjectKey: string;
  readonly currentScore: number;
  readonly processingGeneration: number;
  readonly hasException: boolean;
  readonly identityKind?: IdentityKind;
}

export interface SandboxReviewItem {
  readonly taskId: string;
  readonly eventId: string;
  readonly correlationId: string;
  readonly subjectRef: string;
  readonly kind: string;
  readonly status: string;
  readonly originalText: string | null;
}

export interface SandboxBlockedItem {
  readonly eventId: string;
  readonly correlationId: string;
  readonly subjectRef: string;
  readonly classification: string;
  readonly originalText: string | null;
}

export interface SandboxApprovedStageItem {
  readonly eventId: string;
  readonly correlationId: string;
  readonly subjectKey: string;
  readonly text: string;
  readonly payment?: ScPayment | null;
  readonly amountDisplay?: string | null;
  readonly translation: string | null;
  readonly decidedAt: string;
}

export interface SandboxLogEntry {
  readonly id: string;
  readonly summary?: string;
  readonly changeKind?: string;
  readonly stage?: string;
  readonly status?: string;
  readonly correlationId: string | null;
}

export interface SandboxDataRequestEntry {
  readonly id: string;
  readonly subjectId: string;
  readonly kind: string;
  readonly mode: string | null;
  readonly executionState: string;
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

export interface SandboxFaultState {
  readonly aiMode: AiFaultMode;
  readonly platformMode: PlatformFaultMode;
  readonly platformFault: { readonly code: string; readonly message: string } | null;
  readonly modelFault: { readonly code: string; readonly message: string } | null;
}

export interface AiInspectionView {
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
  readonly outboundPromptPayload: {
    readonly taskKind: "REALTIME_REVIEW" | "PAID_TEXT_REVIEW";
    readonly items: readonly { readonly itemId: string; readonly text: string }[];
  };
  readonly rawModelOutput: string;
  readonly validationOutcome: {
    readonly ok: boolean;
    readonly errorCode: string | null;
    readonly degradedToManualQueue: boolean;
  };
}

export interface SandboxMetricsView {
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

export interface SandboxCandidateCardView {
  readonly id: string;
  readonly term: string;
  readonly note: string | null;
  readonly language: string | null;
  readonly sourceCorrelationId: string;
  readonly sourceTaskId: string;
  readonly status: "PENDING_CONFIRMATION" | "CONFIRMED" | "REJECTED";
  readonly createdAt: string;
  readonly ruleVersion: number | null;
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

export interface SandboxOutputStateView {
  readonly grants: readonly OutputGrantView[];
  readonly recentFrames: readonly OutputFrameSample[];
}

export interface AnatomyHitView {
  readonly ruleId: string;
  readonly groupId: string;
  readonly action: { readonly kind: "BLOCK" | "REVIEW" | "DEDUCT"; readonly deduction?: number };
  readonly scope: "nickname" | "body" | "combined";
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
  readonly noiseClass: "NOISE" | "UNCERTAIN";
  readonly baseRoute: "PASS" | "REVIEW" | "BLOCK";
  readonly ruleVersion: string | null;
  readonly score: number;
  readonly fastPassThreshold: number;
  readonly hasException: boolean;
  readonly isPaid: boolean;
  readonly truthTablePlan: {
    readonly kind: "FINAL" | "REVIEW";
    readonly reason: string;
    readonly verdictSource?: string;
    readonly classification?: string;
    readonly taskKind?: string;
  };
  readonly hits: readonly AnatomyHitView[];
  readonly whitelistMatches: readonly AnatomyHitView[];
  readonly reasons: readonly string[];
  readonly committedCorrelationId: string | null;
}

export interface SandboxWordlistState {
  readonly ruleVersion: number;
  readonly entries: readonly {
    readonly id: string;
    readonly listKind: "BLACKLIST" | "WHITELIST";
    readonly term: string;
    readonly categoryCode: string;
    readonly matchKind: "EXACT" | "CONTAINS" | "REGEX" | "NORMALIZED" | "PHONETIC";
    readonly enabled: boolean;
    readonly language?: string;
    readonly action?: "BLOCK" | "REVIEW";
  }[];
  readonly versions: readonly {
    readonly version: number;
    readonly createdAt: string;
    readonly createdByRef: string;
    readonly entries: readonly unknown[];
  }[];
  readonly categories: readonly {
    readonly code: string;
    readonly label: string;
    readonly listKind: "BLACKLIST" | "WHITELIST";
    readonly description: string;
  }[];
}

export interface CsvPreviewResponse {
  readonly rows: readonly {
    readonly line: number;
    readonly term: string;
    readonly categoryCode: string;
    readonly matchKind: string;
    readonly language: string;
    readonly action: string;
  }[];
  readonly errors: readonly {
    readonly line: number;
    readonly code: string;
    readonly message: string;
    readonly detail?: string;
  }[];
  readonly ruleVersion?: number;
  readonly snapshot?: SandboxSnapshot;
}

export interface RbacRoleInput {
  readonly id: string;
  readonly name: string;
  readonly permissions: Readonly<Record<string, "GRANT" | "DENY" | "NOT_SET">>;
}

export interface RbacEffectiveRow {
  readonly capability: string;
  readonly effect: "ALLOW" | "DENY";
  readonly decidedBy: "DENY_RULE" | "GRANT_RULE" | "DEFAULT_DENY";
  readonly sourceRoleIds: readonly string[];
}

export interface SandboxSnapshot {
  readonly banner: string;
  readonly syntheticOnly: true;
  readonly channelId: string;
  readonly subjects: readonly SandboxSubjectView[];
  readonly reviewQueue: readonly SandboxReviewItem[];
  readonly blockedItems: readonly SandboxBlockedItem[];
  readonly approvedStage: readonly SandboxApprovedStageItem[];
  readonly changeLogs: readonly SandboxLogEntry[];
  readonly technicalLogs: readonly SandboxLogEntry[];
  readonly dataRequests: readonly SandboxDataRequestEntry[];
  readonly candidateCards?: readonly SandboxCandidateCardView[];
  readonly cacheEntryCount: number;
  readonly recentEvents?: readonly SandboxRecentEvent[];
  readonly faults?: SandboxFaultState;
  readonly modelIssues?: readonly string[];
  readonly lastAiInspection?: AiInspectionView | null;
  readonly metrics?: SandboxMetricsView;
  readonly wordlistVersion?: number;
  readonly outputState?: SandboxOutputStateView;
}

export interface SandboxStateResponse {
  readonly role: DemoRole;
  readonly capabilities: readonly string[];
  readonly snapshot: SandboxSnapshot;
}

export interface SandboxApi {
  getState(role: DemoRole): Promise<SandboxStateResponse>;
  runScenario(role: DemoRole, scenario: ScenarioId, subjectKey?: string): Promise<SandboxSnapshot>;
  ingestStreamTick(role: DemoRole, kind?: "chat" | "sc" | "mixed"): Promise<{
    readonly correlationId: string;
    readonly classification: string;
    readonly snapshot: SandboxSnapshot;
  }>;
  ingestCustom(
    role: DemoRole,
    input: {
      readonly subjectKey: string;
      readonly text: string;
      readonly language?: string;
      readonly isPaid?: boolean;
      readonly amountDisplay?: string | null;
      readonly translationText?: string | null;
    },
  ): Promise<{ readonly correlationId: string; readonly classification: string; readonly snapshot: SandboxSnapshot }>;
  decideReview(role: DemoRole, taskId: string, classification: "ALLOW" | "BLOCK"): Promise<SandboxSnapshot>;
  reset(role: DemoRole): Promise<SandboxSnapshot>;
  inspectAnatomy(
    role: DemoRole,
    input: {
      readonly subjectKey: string;
      readonly text: string;
      readonly language?: string;
      readonly isPaid?: boolean;
      readonly amountDisplay?: string | null;
      readonly commit?: boolean;
    },
  ): Promise<{ readonly anatomy: MessageAnatomyResult; readonly snapshot: SandboxSnapshot }>;
  transitionIdentity(
    role: DemoRole,
    subjectKey: string,
    toKind: IdentityKind,
  ): Promise<{
    readonly transition: {
      readonly subjectKey: string;
      readonly previousKind: IdentityKind;
      readonly nextKind: IdentityKind;
      readonly delta: number;
      readonly currentScore: number;
    };
    readonly snapshot: SandboxSnapshot;
  }>;
  listCandidates(role: DemoRole): Promise<readonly SandboxCandidateCardView[]>;
  confirmCandidate(
    role: DemoRole,
    candidateId: string,
    action?: "BLOCK" | "REVIEW",
  ): Promise<{ readonly ruleVersion: number; readonly snapshot: SandboxSnapshot }>;
  rejectCandidate(role: DemoRole, candidateId: string): Promise<SandboxSnapshot>;
  getWordlist(role: DemoRole): Promise<SandboxWordlistState>;
  appendTerm(
    role: DemoRole,
    input: {
      readonly term: string;
      readonly listKind: "BLACKLIST" | "WHITELIST";
      readonly matchKind: "EXACT" | "CONTAINS" | "REGEX" | "NORMALIZED" | "PHONETIC";
      readonly categoryCode: string;
      readonly language?: string;
      readonly action?: "BLOCK" | "REVIEW";
    },
  ): Promise<{ readonly ruleVersion: number; readonly snapshot: SandboxSnapshot }>;
  rollbackWordlist(role: DemoRole, version: number): Promise<{ readonly ruleVersion: number; readonly snapshot: SandboxSnapshot }>;
  setFaults(
    role: DemoRole,
    input: { readonly aiMode?: AiFaultMode; readonly platformMode?: PlatformFaultMode },
  ): Promise<{ readonly faults: SandboxFaultState; readonly snapshot: SandboxSnapshot }>;
  getOutputState(role: DemoRole): Promise<SandboxOutputStateView>;
  revokeOutputGrant(role: DemoRole, grantId: string): Promise<SandboxSnapshot>;
  rotateOutputGrant(role: DemoRole, outputKind?: OutputGrantKind): Promise<SandboxSnapshot>;
  retractDelivery(role: DemoRole, eventId: string): Promise<SandboxSnapshot>;
  previewCsv(
    role: DemoRole,
    input: {
      readonly csvText: string;
      readonly delimiter?: "," | ";" | "\t";
      readonly listKind?: "BLACKLIST" | "WHITELIST";
      readonly defaultCategoryCode?: string;
      readonly commit?: boolean;
    },
  ): Promise<CsvPreviewResponse>;
  previewRbac(role: DemoRole, roles: readonly RbacRoleInput[]): Promise<readonly RbacEffectiveRow[]>;
  createLogsFetch(role: DemoRole): LogsFetchLike;
  createDataApi(role: DemoRole): DataApi;
}

const SESSION_STORAGE_KEY = "voxward.sandbox.visitorSessionId";

export function getOrCreateVisitorSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = window.sessionStorage?.getItem(SESSION_STORAGE_KEY);
    if (existing && /^sbx_sess_[A-Za-z0-9_-]{8,48}$/.test(existing)) {
      return existing;
    }
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const next = `sbx_sess_${rand}`;
    window.sessionStorage?.setItem(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return null;
  }
}

function sandboxHeaders(role: DemoRole, json = false): Record<string, string> {
  const sid = getOrCreateVisitorSessionId();
  return {
    "x-demo-role": role,
    ...(sid ? { "x-sandbox-session": sid } : {}),
    ...(json ? { "content-type": "application/json" } : {}),
  };
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `HTTP_${res.status}`);
  }
  return (await res.json()) as T;
}

export function createSandboxApi(baseUrl = "", fetchImpl: typeof fetch = fetch): SandboxApi {
  return {
    async getState(role) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/state`, {
        headers: sandboxHeaders(role),
      });
      return readJson<SandboxStateResponse>(res);
    },
    async runScenario(role, scenario, subjectKey) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/scenarios`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify(subjectKey ? { scenario, subjectKey } : { scenario }),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async ingestStreamTick(role, kind = "mixed") {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/events/tick`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ kind }),
      });
      const data = await readJson<{
        result: { correlationId: string; classification: string };
        snapshot: SandboxSnapshot;
      }>(res);
      return {
        correlationId: data.result.correlationId,
        classification: data.result.classification,
        snapshot: data.snapshot,
      };
    },
    async ingestCustom(role, input) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/events`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify(input),
      });
      const data = await readJson<{
        result: { correlationId: string; classification: string };
        snapshot: SandboxSnapshot;
      }>(res);
      return {
        correlationId: data.result.correlationId,
        classification: data.result.classification,
        snapshot: data.snapshot,
      };
    },
    async decideReview(role, taskId, classification) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/review/${encodeURIComponent(taskId)}/decide`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ classification }),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async reset(role) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/reset`, {
        method: "POST",
        headers: sandboxHeaders(role),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async inspectAnatomy(role, input) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/anatomy`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify(input),
      });
      return readJson<{ anatomy: MessageAnatomyResult; snapshot: SandboxSnapshot }>(res);
    },
    async transitionIdentity(role, subjectKey, toKind) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/subjects/${encodeURIComponent(subjectKey)}/identity`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ toKind }),
      });
      return readJson(res);
    },
    async listCandidates(role) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/candidates`, {
        headers: sandboxHeaders(role),
      });
      const data = await readJson<{ candidates: readonly SandboxCandidateCardView[] }>(res);
      return data.candidates;
    },
    async confirmCandidate(role, candidateId, action = "BLOCK") {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/candidates/${encodeURIComponent(candidateId)}/confirm`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ action }),
      });
      return readJson<{ ruleVersion: number; snapshot: SandboxSnapshot }>(res);
    },
    async rejectCandidate(role, candidateId) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/candidates/${encodeURIComponent(candidateId)}/reject`, {
        method: "POST",
        headers: sandboxHeaders(role),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async getWordlist(role) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/wordlist`, {
        headers: sandboxHeaders(role),
      });
      return readJson<SandboxWordlistState>(res);
    },
    async appendTerm(role, input) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/wordlist/terms`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify(input),
      });
      return readJson<{ ruleVersion: number; snapshot: SandboxSnapshot }>(res);
    },
    async rollbackWordlist(role, version) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/wordlist/rollback`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ version }),
      });
      return readJson<{ ruleVersion: number; snapshot: SandboxSnapshot }>(res);
    },
    async setFaults(role, input) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/faults`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify(input),
      });
      return readJson<{ faults: SandboxFaultState; snapshot: SandboxSnapshot }>(res);
    },
    async getOutputState(role) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/output`, {
        headers: sandboxHeaders(role),
      });
      return readJson<SandboxOutputStateView>(res);
    },
    async revokeOutputGrant(role, grantId) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/output/grants/${encodeURIComponent(grantId)}/revoke`, {
        method: "POST",
        headers: sandboxHeaders(role),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async rotateOutputGrant(role, outputKind = "OBS_OVERLAY") {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/output/grants/rotate`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ outputKind }),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async retractDelivery(role, eventId) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/output/retract/${encodeURIComponent(eventId)}`, {
        method: "POST",
        headers: sandboxHeaders(role),
      });
      const data = await readJson<{ snapshot: SandboxSnapshot }>(res);
      return data.snapshot;
    },
    async previewCsv(role, input) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/governance/csv-preview`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify(input),
      });
      return readJson<CsvPreviewResponse>(res);
    },
    async previewRbac(role, roles) {
      const res = await fetchImpl(`${baseUrl}/sandbox-api/governance/rbac-preview`, {
        method: "POST",
        headers: sandboxHeaders(role, true),
        body: JSON.stringify({ roles }),
      });
      const data = await readJson<{ matrix: readonly RbacEffectiveRow[] }>(res);
      return data.matrix;
    },
    createLogsFetch(role) {
      return (input, init) => {
        const mapped = input.replace(/^\/internal\/channels\/[^/]+\/logs/, `${baseUrl}/sandbox-api/logs`);
        return fetchImpl(mapped, {
          ...init,
          headers: {
            ...(init?.headers as Record<string, string> | undefined),
            ...sandboxHeaders(role),
          },
        });
      };
    },
    createDataApi(role) {
      return {
        async capabilities() {
          const res = await fetchImpl(`${baseUrl}/sandbox-api/data/capabilities`, {
            headers: sandboxHeaders(role),
          });
          return readJson<{ readonly dataHandle: boolean }>(res);
        },
        async subject(_cid, subjectRef) {
          const res = await fetchImpl(`${baseUrl}/sandbox-api/data/subjects/${encodeURIComponent(subjectRef)}`, {
            headers: sandboxHeaders(role),
          });
          return readJson<SubjectPanel>(res);
        },
        async register(_cid, input) {
          const res = await fetchImpl(`${baseUrl}/sandbox-api/data/requests`, {
            method: "POST",
            headers: sandboxHeaders(role, true),
            body: JSON.stringify(input),
          });
          return readJson<RequestView>(res);
        },
        async decideVerification(_cid, requestId, input) {
          const res = await fetchImpl(
            `${baseUrl}/sandbox-api/data/requests/${encodeURIComponent(requestId)}/verification`,
            {
              method: "POST",
              headers: sandboxHeaders(role, true),
              body: JSON.stringify(input),
            },
          );
          return readJson<RequestView>(res);
        },
        async execute(_cid, requestId) {
          const res = await fetchImpl(`${baseUrl}/sandbox-api/data/requests/${encodeURIComponent(requestId)}/execute`, {
            method: "POST",
            headers: sandboxHeaders(role),
          });
          return readJson<RequestView>(res);
        },
      };
    },
  };
}
