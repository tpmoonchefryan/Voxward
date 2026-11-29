import { createHash, randomUUID } from "node:crypto";
import type { OutputSubscriberRegistry } from "@voxward/contracts";
import type { VoxwardDatabase } from "../db/client.js";
import { createSandboxRuntime, type SandboxRuntime } from "./scenarios/index.js";
import { SANDBOX_CHANNEL_ID } from "./synthetic-source.js";

export const SANDBOX_SESSION_HEADER = "x-sandbox-session";
export const SANDBOX_SESSION_PATTERN = /^sbx_sess_[A-Za-z0-9_-]{8,48}$/;

export interface SandboxRateLimitConfig {
  readonly maxMutations: number;
  readonly windowMs: number;
}

export interface SandboxSessionRegistryOptions {
  readonly database: VoxwardDatabase;
  readonly defaultRuntime?: SandboxRuntime;
  readonly outputSubscribers?: OutputSubscriberRegistry;
  readonly now?: () => Date;
  readonly maxSessions?: number;
  readonly ttlMs?: number;
  readonly rateLimit?: SandboxRateLimitConfig;
}

export interface SandboxSessionRegistry {
  readonly defaultChannelId: string;
  issueSession(): { readonly sessionId: string; readonly channelId: string; readonly ttlMs: number };
  resolve(sessionId?: string | null): SandboxRuntime;
  hasSession(sessionId: string): boolean;
  activeVisitorSessionCount(): number;
  consumeMutationBudget(sessionId?: string | null): { readonly ok: true } | { readonly ok: false; readonly retryAfterMs: number };
  sweepExpired(): number;
  disposeAll(): void;
}

export function isValidSandboxSessionId(value: unknown): value is string {
  return typeof value === "string" && SANDBOX_SESSION_PATTERN.test(value);
}

export function visitorChannelIdOf(sessionId: string): string {
  const digest = createHash("sha256").update(sessionId, "utf8").digest("hex").slice(0, 12);
  return `sandbox-v-${digest}`;
}

interface VisitorEntry {
  readonly sessionId: string;
  readonly channelId: string;
  readonly runtime: SandboxRuntime;
  lastSeenAt: number;
}

/**
 * Isolates concurrent public sandbox visitors into per-session synthetic channels (`sandbox-v-*`)
 * with bounded LRU + TTL eviction and per-session mutation rate limiting, while preserving the
 * default `sandbox-ch-01` runtime when `x-sandbox-session` is omitted.
 */
export function createSandboxSessionRegistry(options: SandboxSessionRegistryOptions): SandboxSessionRegistry {
  const now = options.now ?? (() => new Date());
  const maxSessions = Math.max(1, options.maxSessions ?? 64);
  const ttlMs = Math.max(1000, options.ttlMs ?? 30 * 60_000);
  const rateLimit: SandboxRateLimitConfig = options.rateLimit ?? { maxMutations: 80, windowMs: 10_000 };

  let defaultRuntime = options.defaultRuntime;
  const sessions = new Map<string, VisitorEntry>();
  const mutationHits = new Map<string, number[]>();

  function getDefaultRuntime(): SandboxRuntime {
    if (defaultRuntime === undefined) {
      defaultRuntime = createSandboxRuntime(options.database, {
        channelId: SANDBOX_CHANNEL_ID,
        now,
        outputSubscribers: options.outputSubscribers,
      });
    }
    return defaultRuntime;
  }

  function sweepExpiredInternal(nowMs: number): number {
    let removed = 0;
    for (const [sid, entry] of sessions.entries()) {
      if (nowMs - entry.lastSeenAt >= ttlMs) {
        sessions.delete(sid);
        mutationHits.delete(sid);
        entry.runtime.dispose();
        removed += 1;
      }
    }
    return removed;
  }

  function evictOldestIfFull(): void {
    while (sessions.size >= maxSessions) {
      const oldest = sessions.keys().next().value;
      if (oldest === undefined) break;
      const entry = sessions.get(oldest);
      sessions.delete(oldest);
      mutationHits.delete(oldest);
      entry?.runtime.dispose();
    }
  }

  return {
    defaultChannelId: SANDBOX_CHANNEL_ID,

    issueSession() {
      const sessionId = `sbx_sess_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
      const channelId = visitorChannelIdOf(sessionId);
      // Lazily allocate on resolve or pre-create if capacity allows.
      this.resolve(sessionId);
      return { sessionId, channelId, ttlMs };
    },

    resolve(sessionId) {
      if (sessionId === undefined || sessionId === null || sessionId === "") {
        return getDefaultRuntime();
      }
      const nowMs = now().getTime();
      sweepExpiredInternal(nowMs);
      const existing = sessions.get(sessionId);
      if (existing !== undefined) {
        existing.lastSeenAt = nowMs;
        // Refresh LRU order.
        sessions.delete(sessionId);
        sessions.set(sessionId, existing);
        return existing.runtime;
      }
      evictOldestIfFull();
      const channelId = visitorChannelIdOf(sessionId);
      const runtime = createSandboxRuntime(options.database, {
        channelId,
        now,
        outputSubscribers: options.outputSubscribers,
      });
      sessions.set(sessionId, {
        sessionId,
        channelId,
        runtime,
        lastSeenAt: nowMs,
      });
      return runtime;
    },

    hasSession(sessionId) {
      return sessions.has(sessionId);
    },

    activeVisitorSessionCount() {
      return sessions.size;
    },

    consumeMutationBudget(sessionId) {
      const key = sessionId && sessionId.length > 0 ? sessionId : "__default__";
      const nowMs = now().getTime();
      const cutoff = nowMs - rateLimit.windowMs;
      const recent = (mutationHits.get(key) ?? []).filter((ts) => ts > cutoff);
      if (recent.length >= rateLimit.maxMutations) {
        mutationHits.set(key, recent);
        const oldest = recent[0] ?? nowMs;
        return { ok: false, retryAfterMs: Math.max(100, rateLimit.windowMs - (nowMs - oldest)) };
      }
      recent.push(nowMs);
      mutationHits.set(key, recent);
      return { ok: true };
    },

    sweepExpired() {
      return sweepExpiredInternal(now().getTime());
    },

    disposeAll() {
      for (const entry of sessions.values()) {
        entry.runtime.dispose();
      }
      sessions.clear();
      mutationHits.clear();
    },
  };
}
