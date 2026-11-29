import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import type { OutputSubscriberRegistry } from "@voxward/contracts";
import { z } from "zod";
import type { VoxwardDatabase } from "../db/client.js";
import {
  hasDemoCapability,
  isDemoRole,
  issueDemoSession,
  listDemoRoles,
  resolveDemoPrincipal,
  type DemoCapability,
  type DemoRole,
} from "./demo-roles.js";
import type { SandboxRuntime, SandboxSnapshot } from "./scenarios/index.js";
import {
  createSandboxSessionRegistry,
  isValidSandboxSessionId,
  SANDBOX_SESSION_HEADER,
  type SandboxRateLimitConfig,
  type SandboxSessionRegistry,
} from "./session-registry.js";

export interface SandboxRoutesOptions {
  readonly database: VoxwardDatabase;
  readonly runtime?: SandboxRuntime;
  readonly registry?: SandboxSessionRegistry;
  readonly outputSubscribers?: OutputSubscriberRegistry;
  readonly rateLimit?: SandboxRateLimitConfig;
  readonly maxSessions?: number;
  readonly sessionTtlMs?: number;
}

const SESSION_BODY = z.object({ role: z.string().min(1).max(64) }).strict();

const SCENARIO_BODY = z
  .object({
    scenario: z.enum([
      "normal-scoring",
      "spam-toxicity-block",
      "superchat-translation",
      "manual-review",
      "privacy-delete",
      "privacy-delete-and-except",
    ]),
    subjectKey: z.string().min(1).max(64).optional(),
  })
  .strict();

const CUSTOM_EVENT_BODY = z
  .object({
    subjectKey: z.string().min(1).max(64),
    text: z.string().min(1).max(500),
    language: z.string().min(1).max(16).optional(),
    isPaid: z.boolean().optional(),
    amountDisplay: z.string().max(32).nullable().optional(),
    translationText: z.string().max(500).nullable().optional(),
  })
  .strict();

const STREAM_TICK_BODY = z
  .object({
    kind: z.enum(["chat", "sc", "mixed"]).optional(),
  })
  .strict();

const DECIDE_BODY = z
  .object({
    classification: z.enum(["ALLOW", "ALLOW_MEANINGFUL", "ALLOW_NOISE", "BLOCK"]),
  })
  .strict();

const PRIVACY_BODY = z
  .object({
    mode: z.enum(["DELETE_DATA_ONLY", "DELETE_AND_EXCEPT"]),
    subjectKey: z.string().min(1).max(64),
  })
  .strict();

const ANATOMY_BODY = z
  .object({
    subjectKey: z.string().min(1).max(64),
    text: z.string().min(1).max(500),
    language: z.string().min(1).max(16).optional(),
    isPaid: z.boolean().optional(),
    amountDisplay: z.string().max(32).nullable().optional(),
    commit: z.boolean().optional(),
  })
  .strict();

const IDENTITY_BODY = z
  .object({
    toKind: z.enum(["CHANNEL_OWNER", "MODERATOR", "PAID_MEMBER", "VERIFIED_ACCOUNT", "UNKNOWN"]),
  })
  .strict();

const CANDIDATE_CONFIRM_BODY = z
  .object({
    action: z.enum(["BLOCK", "REVIEW"]).optional(),
  })
  .strict();

const WORDLIST_TERM_BODY = z
  .object({
    term: z.string().min(1).max(120),
    listKind: z.enum(["BLACKLIST", "WHITELIST"]),
    matchKind: z.enum(["EXACT", "CONTAINS", "REGEX", "NORMALIZED", "PHONETIC"]),
    categoryCode: z.string().min(1).max(32),
    language: z.string().min(1).max(16).optional(),
    action: z.enum(["BLOCK", "REVIEW"]).optional(),
  })
  .strict();

const WORDLIST_ROLLBACK_BODY = z.object({ version: z.number().int().min(1) }).strict();

const FAULT_BODY = z
  .object({
    aiMode: z.enum(["normal", "slow", "timeout", "invalid-json", "schema-mismatch", "refusal"]).optional(),
    platformMode: z.enum(["normal", "quota-warning", "stream-reconnecting"]).optional(),
  })
  .strict();

const OUTPUT_ROTATE_BODY = z
  .object({
    outputKind: z.enum(["OBS_OVERLAY", "BLIVECHAT", "NATIVE_V1"]).optional(),
  })
  .strict();

const CSV_PREVIEW_BODY = z
  .object({
    csvText: z.string().max(25_000),
    delimiter: z.enum([",", ";", "\t"]).optional(),
    listKind: z.enum(["BLACKLIST", "WHITELIST"]).optional(),
    defaultCategoryCode: z.string().min(1).max(32).optional(),
    commit: z.boolean().optional(),
  })
  .strict();

const RBAC_PREVIEW_BODY = z
  .object({
    roles: z
      .array(
        z
          .object({
            id: z.string().min(1).max(48),
            name: z.string().min(1).max(64),
            permissions: z.record(z.string(), z.enum(["GRANT", "DENY", "NOT_SET"])),
          })
          .strict(),
      )
      .max(12),
  })
  .strict();

function requireDemoCapability(
  request: FastifyRequest,
  reply: FastifyReply,
  capability: DemoCapability,
): { readonly role: DemoRole; readonly capabilities: readonly DemoCapability[] } | undefined {
  const auth = resolveDemoPrincipal(request.headers);
  if (!auth.ok) {
    reply.code(auth.status).send({ error: auth.code });
    return undefined;
  }
  if (!hasDemoCapability(auth.role, capability)) {
    reply.code(403).send({ error: "FORBIDDEN" });
    return undefined;
  }
  return { role: auth.role, capabilities: auth.capabilities };
}

function resolveSessionId(request: FastifyRequest, reply: FastifyReply): string | null | undefined {
  const raw = request.headers[SANDBOX_SESSION_HEADER];
  const headerVal = Array.isArray(raw) ? raw[0] : raw;
  if (headerVal === undefined || headerVal === "") return null;
  if (!isValidSandboxSessionId(headerVal)) {
    reply.code(400).send({ error: "SANDBOX_SESSION_INVALID" });
    return undefined;
  }
  return headerVal;
}

function resolveRuntimeOrReject(
  request: FastifyRequest,
  reply: FastifyReply,
  registry: SandboxSessionRegistry,
  opts: { readonly mutate?: boolean } = {},
): SandboxRuntime | undefined {
  const sessionId = resolveSessionId(request, reply);
  if (sessionId === undefined) return undefined;
  if (opts.mutate) {
    const budget = registry.consumeMutationBudget(sessionId);
    if (!budget.ok) {
      reply.header("retry-after", String(Math.ceil(budget.retryAfterMs / 1000)));
      reply.code(429).send({ error: "SANDBOX_RATE_LIMITED", retryAfterMs: budget.retryAfterMs });
      return undefined;
    }
  }
  return registry.resolve(sessionId);
}

export function redactSnapshotForCapabilities(
  snapshot: SandboxSnapshot,
  capabilities: readonly DemoCapability[],
): SandboxSnapshot {
  const canReview = capabilities.includes("review.decide");
  const canLogs = capabilities.includes("logs.read");
  const canStage = capabilities.includes("stage.read");
  const canInspectSubjects = canReview || canLogs;

  return {
    banner: snapshot.banner,
    syntheticOnly: snapshot.syntheticOnly,
    channelId: snapshot.channelId,
    subjects: canInspectSubjects ? snapshot.subjects : [],
    reviewQueue: canReview ? snapshot.reviewQueue : [],
    blockedItems: canReview
      ? snapshot.blockedItems
      : canLogs
        ? snapshot.blockedItems.map((item) => ({ ...item, originalText: null }))
        : [],
    approvedStage: canStage ? snapshot.approvedStage : [],
    changeLogs: canLogs ? snapshot.changeLogs : [],
    technicalLogs: canLogs ? snapshot.technicalLogs : [],
    dataRequests: canLogs ? snapshot.dataRequests : [],
    candidateCards: canInspectSubjects ? snapshot.candidateCards : [],
    cacheEntryCount: canInspectSubjects ? snapshot.cacheEntryCount : 0,
    recentEvents: canReview
      ? (snapshot.recentEvents ?? [])
      : canLogs
        ? (snapshot.recentEvents ?? []).map((ev) => ({ ...ev, text: "[REDACTED]", translation: null }))
        : [],
    faults: snapshot.faults,
    modelIssues: snapshot.modelIssues ?? [],
    lastAiInspection: canReview ? (snapshot.lastAiInspection ?? null) : null,
    metrics: snapshot.metrics,
    wordlistVersion: snapshot.wordlistVersion,
    outputState: canStage || canReview ? snapshot.outputState : { grants: [], recentFrames: [] },
  };
}

export const sandboxRoutes: FastifyPluginAsync<SandboxRoutesOptions> = async (
  app: FastifyInstance,
  options: SandboxRoutesOptions,
) => {
  const registry =
    options.registry ??
    createSandboxSessionRegistry({
      database: options.database,
      defaultRuntime: options.runtime,
      outputSubscribers: options.outputSubscribers,
      rateLimit: options.rateLimit,
      maxSessions: options.maxSessions,
      ttlMs: options.sessionTtlMs,
    });

  app.addHook("onClose", async () => {
    registry.disposeAll();
  });

  app.get("/sandbox-api/roles", async () => {
    return { roles: listDemoRoles(), syntheticOnly: true };
  });

  app.post("/sandbox-api/visitor-session", async () => {
    return { ...registry.issueSession(), syntheticOnly: true };
  });

  app.post("/sandbox-api/session", async (request, reply) => {
    const parsed = SESSION_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    if (!isDemoRole(parsed.data.role)) {
      return reply.code(403).send({ error: "DEMO_ROLE_FORBIDDEN" });
    }
    return reply.code(200).send(issueDemoSession(parsed.data.role));
  });

  app.get("/sandbox-api/state", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    return {
      role: actor.role,
      capabilities: actor.capabilities,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.post("/sandbox-api/scenarios", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = SCENARIO_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    if (
      (parsed.data.scenario === "privacy-delete" || parsed.data.scenario === "privacy-delete-and-except") &&
      !hasDemoCapability(actor.role, "privacy.delete")
    ) {
      return reply.code(403).send({ error: "FORBIDDEN" });
    }
    const result = await runtime.runScenario(parsed.data.scenario, {
      subjectKey: parsed.data.subjectKey,
    });
    return { ok: true, result, snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities) };
  });

  app.post("/sandbox-api/events", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = CUSTOM_EVENT_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const result = await runtime.ingestCustom(parsed.data);
    return { ok: true, result, snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities) };
  });

  app.post("/sandbox-api/events/tick", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = STREAM_TICK_BODY.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const result = await runtime.ingestStreamTick(parsed.data.kind ?? "mixed");
    return { ok: true, result, snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities) };
  });

  app.post<{ Params: { taskId: string } }>("/sandbox-api/review/:taskId/decide", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "review.decide");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = DECIDE_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const mapped = parsed.data.classification === "ALLOW" ? "ALLOW_MEANINGFUL" : parsed.data.classification;
    const outcome = await runtime.decideReview(request.params.taskId, mapped);
    return reply
      .code(outcome.status)
      .send({
        ...(outcome.body as Record<string, unknown>),
        snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
      });
  });

  app.post("/sandbox-api/privacy", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "privacy.delete");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = PRIVACY_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const scenario = parsed.data.mode === "DELETE_AND_EXCEPT" ? "privacy-delete-and-except" : "privacy-delete";
    const result = await runtime.runScenario(scenario, { subjectKey: parsed.data.subjectKey });
    return { ok: true, result, snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities) };
  });

  app.post("/sandbox-api/reset", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.reset");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const result = runtime.reset();
    return { ok: true, ...result, snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities) };
  });

  // ---------------------------------------------------------------- Anatomy & Identity
  app.post("/sandbox-api/anatomy", async (request, reply) => {
    const parsed = ANATOMY_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const actor = requireDemoCapability(request, reply, parsed.data.commit ? "sandbox.scenario" : "sandbox.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: parsed.data.commit === true });
    if (runtime === undefined) return;
    const anatomy = await runtime.inspectAnatomy(parsed.data);
    return {
      ok: true,
      anatomy,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.post<{ Params: { subjectKey: string } }>(
    "/sandbox-api/subjects/:subjectKey/identity",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "sandbox.scenario");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
      if (runtime === undefined) return;
      const parsed = IDENTITY_BODY.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
      const transition = await runtime.transitionIdentity({
        subjectKey: request.params.subjectKey,
        toKind: parsed.data.toKind,
      });
      return {
        ok: true,
        transition,
        snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
      };
    },
  );

  // ---------------------------------------------------------------- Candidates & Wordlist Snapshots
  app.get("/sandbox-api/candidates", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "review.decide");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    return { candidates: runtime.candidateStore.listCards(runtime.channelId) };
  });

  app.post<{ Params: { candidateId: string } }>(
    "/sandbox-api/candidates/:candidateId/confirm",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "review.decide");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
      if (runtime === undefined) return;
      const parsed = CANDIDATE_CONFIRM_BODY.safeParse(request.body ?? {});
      if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
      const res = runtime.confirmCandidate(request.params.candidateId, parsed.data.action ?? "BLOCK");
      if (!res.ok) return reply.code(res.status).send({ error: res.error });
      return {
        ok: true,
        ruleVersion: res.ruleVersion,
        snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
      };
    },
  );

  app.post<{ Params: { candidateId: string } }>(
    "/sandbox-api/candidates/:candidateId/reject",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "review.decide");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
      if (runtime === undefined) return;
      const res = runtime.rejectCandidate(request.params.candidateId);
      if (!res.ok) return reply.code(res.status).send({ error: res.error });
      return {
        ok: true,
        snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
      };
    },
  );

  app.get("/sandbox-api/wordlist", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    return runtime.listWordlist();
  });

  app.post("/sandbox-api/wordlist/terms", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "review.decide");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = WORDLIST_TERM_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const res = runtime.appendWordlistTerm(parsed.data);
    return {
      ok: true,
      ...res,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.post("/sandbox-api/wordlist/rollback", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "review.decide");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = WORDLIST_ROLLBACK_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const res = runtime.rollbackWordlist(parsed.data.version);
    if (!res.ok) return reply.code(404).send({ error: "RULE_VERSION_NOT_FOUND" });
    return {
      ok: true,
      ruleVersion: res.ruleVersion,
      entries: res.entries,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  // ---------------------------------------------------------------- Log Viewer & Correlation Chains
  const logsActorRef = (role: DemoRole) => `sandbox-actor:${role}`;

  app.get<{ Querystring: { cursor?: string; limit?: string; correlationId?: string } }>(
    "/sandbox-api/logs/change",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "logs.read");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry);
      if (runtime === undefined) return;
      const limit = request.query.limit ? Number.parseInt(request.query.limit, 10) : null;
      const res = runtime.logViewer.listChanges(logsActorRef(actor.role), runtime.channelId, {
        cursor: request.query.cursor ?? null,
        limit: Number.isFinite(limit) ? limit : 50,
        correlationId: request.query.correlationId ?? null,
      });
      if (!res.ok) return reply.code(403).send({ error: res.code });
      return res.value;
    },
  );

  app.get<{ Querystring: { cursor?: string; limit?: string } }>("/sandbox-api/logs/technical", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "logs.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    const limit = request.query.limit ? Number.parseInt(request.query.limit, 10) : null;
    const res = runtime.logViewer.listTechnical(logsActorRef(actor.role), runtime.channelId, {
      cursor: request.query.cursor ?? null,
      limit: Number.isFinite(limit) ? limit : 50,
    });
    if (!res.ok) return reply.code(403).send({ error: res.code });
    return res.value;
  });

  app.get<{ Params: { logId: string } }>("/sandbox-api/logs/technical/:logId", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "logs.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    const res = runtime.logViewer.readTechnical(logsActorRef(actor.role), runtime.channelId, request.params.logId);
    if (!res.ok) return reply.code(res.code === "NOT_FOUND" ? 404 : 403).send({ error: res.code });
    return res.value;
  });

  app.get<{ Params: { correlationId: string }; Querystring: { cursor?: string; limit?: string } }>(
    "/sandbox-api/logs/chains/:correlationId",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "logs.read");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry);
      if (runtime === undefined) return;
      const limit = request.query.limit ? Number.parseInt(request.query.limit, 10) : null;
      const res = runtime.logViewer.readChain(
        logsActorRef(actor.role),
        runtime.channelId,
        request.params.correlationId,
        {
          cursor: request.query.cursor ?? null,
          limit: Number.isFinite(limit) ? limit : 100,
        },
      );
      if (!res.ok) return reply.code(403).send({ error: res.code });
      return res.value;
    },
  );

  app.get<{ Querystring: { correlationId?: string } }>("/sandbox-api/logs/integration", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "logs.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    const all = runtime.readIntegrationLogs();
    const corr = request.query.correlationId?.trim();
    const items = corr ? all.filter((item) => item.correlationId === corr) : all;
    return { items, nextCursor: null };
  });

  // ---------------------------------------------------------------- Two-Phase Privacy Data Lifecycle
  const dataActorFor = (role: DemoRole, channelId: string) => ({
    accountId: `sandbox:${role}`,
    channelId,
    capabilities: hasDemoCapability(role, "privacy.delete") ? new Set(["data.handle"]) : new Set<string>(),
  });

  app.get("/sandbox-api/data/capabilities", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    const res = runtime.dataRoutes.capabilities(dataActorFor(actor.role, runtime.channelId));
    return reply.code(res.status).send(res.body);
  });

  app.get<{ Params: { subjectRef: string } }>("/sandbox-api/data/subjects/:subjectRef", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "privacy.delete");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    const resolvedId = runtime.resolveSubjectId(request.params.subjectRef);
    const res = runtime.dataRoutes.subject(dataActorFor(actor.role, runtime.channelId), resolvedId);
    return reply.code(res.status).send(res.body);
  });

  app.post("/sandbox-api/data/requests", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "privacy.delete");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const rawBody = (request.body ?? {}) as Record<string, unknown>;
    const normalizedBody =
      typeof rawBody.subjectRef === "string"
        ? { ...rawBody, subjectRef: runtime.resolveSubjectId(rawBody.subjectRef) }
        : rawBody;
    const res = runtime.dataRoutes.createRequest(dataActorFor(actor.role, runtime.channelId), normalizedBody);
    return reply.code(res.status).send(res.body);
  });

  app.post<{ Params: { requestId: string } }>(
    "/sandbox-api/data/requests/:requestId/verification",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "privacy.delete");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
      if (runtime === undefined) return;
      const res = runtime.dataRoutes.decideVerification(
        dataActorFor(actor.role, runtime.channelId),
        request.params.requestId,
        request.body,
      );
      return reply.code(res.status).send(res.body);
    },
  );

  app.post<{ Params: { requestId: string } }>(
    "/sandbox-api/data/requests/:requestId/execute",
    async (request, reply) => {
      const actor = requireDemoCapability(request, reply, "privacy.delete");
      if (actor === undefined) return;
      const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
      if (runtime === undefined) return;
      const res = runtime.dataRoutes.execute(dataActorFor(actor.role, runtime.channelId), request.params.requestId);
      return reply.code(res.status).send(res.body);
    },
  );

  // ---------------------------------------------------------------- AI Faults & Output Grants
  app.post("/sandbox-api/faults", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = FAULT_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const faults = runtime.setFaultConfig(parsed.data);
    return {
      ok: true,
      faults,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.get("/sandbox-api/output", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "stage.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    return runtime.getOutputState();
  });

  app.post<{ Params: { grantId: string } }>("/sandbox-api/output/grants/:grantId/revoke", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const res = runtime.revokeOutputGrant(request.params.grantId);
    if (!res.ok) return reply.code(404).send({ error: "GRANT_NOT_FOUND" });
    return {
      ok: true,
      outputState: runtime.getOutputState(),
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.post("/sandbox-api/output/grants/rotate", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const parsed = OUTPUT_ROTATE_BODY.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const grant = runtime.rotateOutputGrant(parsed.data.outputKind ?? "OBS_OVERLAY");
    return {
      ok: true,
      grant,
      outputState: runtime.getOutputState(),
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.post<{ Params: { eventId: string } }>("/sandbox-api/output/retract/:eventId", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.scenario");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: true });
    if (runtime === undefined) return;
    const res = await runtime.retractDelivery(request.params.eventId);
    if (!res.ok) return reply.code(res.status).send({ error: res.error });
    return {
      ok: true,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  // ---------------------------------------------------------------- CSV & Tri-State RBAC Governance
  app.post("/sandbox-api/governance/csv-preview", async (request, reply) => {
    const parsed = CSV_PREVIEW_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    const actor = requireDemoCapability(request, reply, parsed.data.commit ? "review.decide" : "sandbox.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry, { mutate: parsed.data.commit === true });
    if (runtime === undefined) return;
    const result = runtime.previewCsv(parsed.data);
    return {
      ok: true,
      ...result,
      snapshot: redactSnapshotForCapabilities(runtime.snapshot(), actor.capabilities),
    };
  });

  app.post("/sandbox-api/governance/rbac-preview", async (request, reply) => {
    const actor = requireDemoCapability(request, reply, "sandbox.read");
    if (actor === undefined) return;
    const runtime = resolveRuntimeOrReject(request, reply, registry);
    if (runtime === undefined) return;
    const parsed = RBAC_PREVIEW_BODY.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_REQUEST" });
    return {
      ok: true,
      matrix: runtime.previewRbac(parsed.data.roles),
    };
  });
};
