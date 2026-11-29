import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../../src/app.js";
import { serverConfigSchema } from "../../../src/config/schema.js";
import { openDatabase, type VoxwardDatabase } from "../../../src/db/client.js";
import { runMigrations } from "../../../src/db/migrate.js";
import { createSandboxSessionRegistry, visitorChannelIdOf } from "../../../src/demo/session-registry.js";
import { buildRegistry } from "../../../src/modules/registry.js";

function setupDb(dirs: string[]): VoxwardDatabase {
  const dir = mkdtempSync(join(tmpdir(), "voxward-sandbox-sess-"));
  dirs.push(dir);
  const db = openDatabase({ filePath: join(dir, "sandbox.sqlite3") });
  runMigrations(db);
  return db;
}

describe("VOXWARD-STORY-068: visitor session isolation, TTL/LRU eviction, and rate limiting", () => {
  const dbs: VoxwardDatabase[] = [];
  const dirs: string[] = [];

  afterEach(() => {
    while (dbs.length > 0) dbs.pop()?.close();
    while (dirs.length > 0) {
      const dir = dirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("isolates concurrent x-sandbox-session visitors and does not cross-contaminate on scenario or reset", async () => {
    const db = setupDb(dirs);
    dbs.push(db);
    const app = buildApp({
      modules: buildRegistry(serverConfigSchema.parse({ adapters: "synthetic" })),
      logger: false,
      database: db,
      sandbox: { enabled: true },
    });

    const sessA = "sbx_sess_visitor_alpha01";
    const sessB = "sbx_sess_visitor_beta002";

    const stA1 = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
    });
    const stB1 = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessB },
    });
    expect(stA1.statusCode).toBe(200);
    expect(stB1.statusCode).toBe(200);
    expect(stA1.json().snapshot.channelId).toBe(visitorChannelIdOf(sessA));
    expect(stB1.json().snapshot.channelId).toBe(visitorChannelIdOf(sessB));
    expect(stA1.json().snapshot.channelId).not.toBe(stB1.json().snapshot.channelId);

    // Trigger mutations only in session A
    await app.inject({
      method: "POST",
      url: "/sandbox-api/scenarios",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
      payload: { scenario: "spam-toxicity-block" },
    });
    await app.inject({
      method: "POST",
      url: "/sandbox-api/scenarios",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
      payload: { scenario: "manual-review" },
    });

    const stAAfter = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
    });
    const stBAfter = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessB },
    });

    expect(stAAfter.json().snapshot.blockedItems.length).toBeGreaterThanOrEqual(1);
    expect(stAAfter.json().snapshot.reviewQueue.length).toBe(1);
    expect(stBAfter.json().snapshot.blockedItems.length).toBe(0);
    expect(stBAfter.json().snapshot.reviewQueue.length).toBe(0);

    // Resetting session A leaves session B untouched
    await app.inject({
      method: "POST",
      url: "/sandbox-api/scenarios",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessB },
      payload: { scenario: "normal-scoring" },
    });
    await app.inject({
      method: "POST",
      url: "/sandbox-api/reset",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
    });

    const stBStill = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessB },
    });
    const aliceInB = stBStill
      .json()
      .snapshot.subjects.find((s: { subjectKey: string }) => s.subjectKey === "demo-viewer-alice");
    expect(aliceInB.currentScore).toBe(11);

    // Rejects invalid x-sandbox-session header
    const badRes = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": "bad!" },
    });
    expect(badRes.statusCode).toBe(400);
    expect(badRes.json().error).toBe("SANDBOX_SESSION_INVALID");

    await app.close();
  });

  it("evicts LRU and TTL-expired visitor sessions and purges their SQLite rows", async () => {
    const db = setupDb(dirs);
    dbs.push(db);
    let nowMs = 1_700_000_000_000;
    const registry = createSandboxSessionRegistry({
      database: db,
      now: () => new Date(nowMs),
      maxSessions: 2,
      ttlMs: 5_000,
    });

    const s1 = "sbx_sess_lru_first001";
    const s2 = "sbx_sess_lru_second02";
    const s3 = "sbx_sess_lru_third003";

    const r1 = registry.resolve(s1);
    await r1.runScenario("normal-scoring");
    const r2 = registry.resolve(s2);
    await r2.runScenario("manual-review");
    expect(registry.activeVisitorSessionCount()).toBe(2);

    const ch1 = visitorChannelIdOf(s1);
    const countBefore = db.sqlite
      .prepare("SELECT COUNT(*) AS cnt FROM subjects WHERE channel_id = ?")
      .get(ch1) as { cnt: number };
    expect(countBefore.cnt).toBeGreaterThan(0);

    // Adding 3rd evicts oldest (s1) and purges ch1 rows from SQLite
    registry.resolve(s3);
    expect(registry.hasSession(s1)).toBe(false);
    expect(registry.hasSession(s2)).toBe(true);
    expect(registry.hasSession(s3)).toBe(true);

    const countAfterEvict = db.sqlite
      .prepare("SELECT COUNT(*) AS cnt FROM subjects WHERE channel_id = ?")
      .get(ch1) as { cnt: number };
    expect(countAfterEvict.cnt).toBe(0);

    // TTL expiration sweeps remaining sessions
    nowMs += 6_000;
    const swept = registry.sweepExpired();
    expect(swept).toBe(2);
    expect(registry.activeVisitorSessionCount()).toBe(0);

    registry.disposeAll();
  });

  it("enforces per-session mutation rate limit with 429 without blocking other visitors", async () => {
    const db = setupDb(dirs);
    dbs.push(db);
    const app = buildApp({
      modules: buildRegistry(serverConfigSchema.parse({ adapters: "synthetic" })),
      logger: false,
      database: db,
      sandbox: {
        enabled: true,
        rateLimit: { maxMutations: 2, windowMs: 60_000 },
      },
    });

    const sessA = "sbx_sess_ratelimit_a01";
    const sessB = "sbx_sess_ratelimit_b02";

    const m1 = await app.inject({
      method: "POST",
      url: "/sandbox-api/events/tick",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
      payload: { kind: "chat" },
    });
    const m2 = await app.inject({
      method: "POST",
      url: "/sandbox-api/events/tick",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
      payload: { kind: "chat" },
    });
    const m3 = await app.inject({
      method: "POST",
      url: "/sandbox-api/events/tick",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessA },
      payload: { kind: "chat" },
    });
    expect(m1.statusCode).toBe(200);
    expect(m2.statusCode).toBe(200);
    expect(m3.statusCode).toBe(429);
    expect(m3.json().error).toBe("SANDBOX_RATE_LIMITED");

    const otherVisitor = await app.inject({
      method: "POST",
      url: "/sandbox-api/events/tick",
      headers: { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": sessB },
      payload: { kind: "chat" },
    });
    expect(otherVisitor.statusCode).toBe(200);

    await app.close();
  });
});
