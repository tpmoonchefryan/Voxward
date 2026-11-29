import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NATIVE_CLOSE, NATIVE_OUTPUT_PATH, NATIVE_OUTPUT_PROTOCOL } from "@voxward/contracts";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../../../src/app.js";
import { serverConfigSchema } from "../../../src/config/schema.js";
import { openDatabase, type VoxwardDatabase } from "../../../src/db/client.js";
import { runMigrations } from "../../../src/db/migrate.js";
import { buildRegistry } from "../../../src/modules/registry.js";

function setupDb(dirs: string[]): VoxwardDatabase {
  const dir = mkdtempSync(join(tmpdir(), "voxward-sandbox-full-"));
  dirs.push(dir);
  const db = openDatabase({ filePath: join(dir, "sandbox.sqlite3") });
  runMigrations(db);
  return db;
}

function nextWsFrame(ws: WebSocket): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("WS frame timeout")), 3000);
    ws.once("message", (data) => {
      clearTimeout(timer);
      resolve(JSON.parse(data.toString("utf8")) as Record<string, unknown>);
    });
  });
}

function waitForWsClose(ws: WebSocket): Promise<{ code: number; reason: string }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("WS close timeout")), 3000);
    ws.once("close", (code, reason) => {
      clearTimeout(timer);
      resolve({ code, reason: reason.toString("utf8") });
    });
  });
}

describe("VOXWARD-INIT-008: full P0–P3 sandbox showcase backend coverage", () => {
  const dbs: VoxwardDatabase[] = [];
  const dirs: string[] = [];
  const apps: Array<ReturnType<typeof buildApp>> = [];
  const sockets: WebSocket[] = [];

  afterEach(async () => {
    for (const ws of sockets.splice(0)) {
      try {
        ws.terminate();
      } catch {
        // Ignore already closed socket
      }
    }
    for (const app of apps.splice(0)) {
      await app.close();
    }
    while (dbs.length > 0) dbs.pop()?.close();
    while (dirs.length > 0) {
      const dir = dirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("drives multi-matcher rules, fast-pass noise/trust, anatomy, identity transitions, candidate promotion & rollback, and real 2-phase privacy delete", async () => {
    const db = setupDb(dirs);
    dbs.push(db);
    const app = buildApp({
      modules: buildRegistry(serverConfigSchema.parse({ adapters: "synthetic" })),
      logger: false,
      database: db,
      sandbox: { enabled: true },
    });
    apps.push(app);
    const hdr = { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": "sbx_sess_full_e2e_01" };

    // 1. Fast-pass noise + high trust
    const noiseRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-carol", text: "8888888", language: "en", commit: true },
    });
    expect(noiseRes.statusCode).toBe(200);
    expect(noiseRes.json().anatomy.noiseClass).toBe("NOISE");
    expect(noiseRes.json().anatomy.truthTablePlan.verdictSource).toBe("FAST_PASS");

    // 2. Multi-matcher rules: exact, regex, reading, ja language-scoped, DEDUCT
    const exactRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: "claim FREE_NITRO_DROP now", language: "en", commit: false },
    });
    expect(exactRes.json().anatomy.baseRoute).toBe("BLOCK");
    expect(exactRes.json().anatomy.hits.some((h: { ruleId: string }) => h.ruleId === "r-exact-nitro")).toBe(true);

    const regexRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: "go https://bit.ly/ab12cd today", language: "en", commit: false },
    });
    expect(regexRes.json().anatomy.baseRoute).toBe("BLOCK");
    expect(regexRes.json().anatomy.hits.some((h: { ruleId: string }) => h.ruleId === "r-regex-bitly")).toBe(true);

    const readingRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: "加微xin联系", language: "en", commit: false },
    });
    expect(readingRes.json().anatomy.readingText).toContain("jiaweixin");
    expect(readingRes.json().anatomy.baseRoute).toBe("REVIEW");

    const jaScopedRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: "闇バイト募集のお知らせ", language: "ja", commit: false },
    });
    expect(jaScopedRes.json().anatomy.baseRoute).toBe("BLOCK");

    const enScopedRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: "闇バイト募集のお知らせ", language: "en", commit: false },
    });
    expect(enScopedRes.json().anatomy.baseRoute).toBe("PASS");

    // 3. Viewer identity transitions
    const idPaid = await app.inject({
      method: "POST",
      url: "/sandbox-api/subjects/demo-viewer-bob/identity",
      headers: hdr,
      payload: { toKind: "PAID_MEMBER" },
    });
    expect(idPaid.statusCode).toBe(200);
    expect(idPaid.json().transition.nextKind).toBe("PAID_MEMBER");
    expect(idPaid.json().transition.delta).toBeGreaterThan(0);

    // 4. Candidate promotion (v1 -> v2) -> runtime block -> rollback to v1
    await app.inject({
      method: "POST",
      url: "/sandbox-api/scenarios",
      headers: hdr,
      payload: { scenario: "manual-review" },
    });
    const candList = await app.inject({ method: "GET", url: "/sandbox-api/candidates", headers: hdr });
    const cand = candList.json().candidates[0] as { id: string; term: string };
    expect(cand).toBeDefined();

    const confirmRes = await app.inject({
      method: "POST",
      url: `/sandbox-api/candidates/${cand.id}/confirm`,
      headers: hdr,
      payload: { action: "BLOCK" },
    });
    expect(confirmRes.statusCode).toBe(200);
    const confirmVersion = confirmRes.json().ruleVersion as number;
    expect(confirmVersion).toBeGreaterThan(1);

    const hitAfterConfirm = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: cand.term, commit: false },
    });
    expect(hitAfterConfirm.json().anatomy.baseRoute).toBe("BLOCK");

    const rollbackRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/wordlist/rollback",
      headers: hdr,
      payload: { version: 1 },
    });
    expect(rollbackRes.statusCode).toBe(200);
    expect(rollbackRes.json().ruleVersion).toBeGreaterThan(confirmVersion);

    const revertedAfterRollback = await app.inject({
      method: "POST",
      url: "/sandbox-api/anatomy",
      headers: hdr,
      payload: { subjectKey: "demo-viewer-alice", text: cand.term, commit: false },
    });
    expect(revertedAfterRollback.json().anatomy.baseRoute).toBe("REVIEW");

    // 5. Real 2-phase DataRoutes via DEMO_PRIVACY_AUDITOR + AUDITOR text redaction
    const audHdr = { "x-demo-role": "DEMO_PRIVACY_AUDITOR", "x-sandbox-session": "sbx_sess_full_e2e_01" };
    const createReq = await app.inject({
      method: "POST",
      url: "/sandbox-api/data/requests",
      headers: audHdr,
      payload: {
        subjectRef: "demo-viewer-alice",
        kind: "DELETE",
        mode: "DELETE_AND_EXCEPT",
        requestSource: "OPERATOR_INITIATED",
      },
    });
    expect(createReq.statusCode).toBe(201);
    const reqId = createReq.json().requestId as string;

    const verifyReq = await app.inject({
      method: "POST",
      url: `/sandbox-api/data/requests/${reqId}/verification`,
      headers: audHdr,
      payload: { verdict: "VERIFIED", method: "ACCOUNT_OWNERSHIP" },
    });
    expect(verifyReq.statusCode).toBe(200);

    const execReq = await app.inject({
      method: "POST",
      url: `/sandbox-api/data/requests/${reqId}/execute`,
      headers: audHdr,
    });
    expect(execReq.statusCode).toBe(200);
    expect(execReq.json().stage).toBe("COMPLETED");

    const audState = await app.inject({
      method: "GET",
      url: "/sandbox-api/state",
      headers: audHdr,
    });
    const alice = audState
      .json()
      .snapshot.subjects.find((s: { subjectKey: string }) => s.subjectKey === "demo-viewer-alice");
    expect(alice.hasException).toBe(true);
    expect(alice.processingGeneration).toBeGreaterThanOrEqual(1);
    expect(audState.json().snapshot.approvedStage).toEqual([]);
  });

  it("injects AI faults without leaking identity, exercises CSV/RBAC preview, correlation chains, and live /output WS + 4403 revocation", async () => {
    const db = setupDb(dirs);
    dbs.push(db);
    const app = buildApp({
      modules: buildRegistry(serverConfigSchema.parse({ adapters: "synthetic" })),
      logger: false,
      database: db,
      sandbox: { enabled: true },
    });
    apps.push(app);
    await app.listen({ port: 0, host: "127.0.0.1" });
    const port = (app.server.address() as AddressInfo).port;
    const hdr = { "x-demo-role": "DEMO_STREAMER", "x-sandbox-session": "sbx_sess_ws_e2e_02" };

    // 1. AI fault injection + item-1 boundary check
    for (const mode of ["invalid-json", "schema-mismatch", "timeout"] as const) {
      await app.inject({
        method: "POST",
        url: "/sandbox-api/faults",
        headers: hdr,
        payload: { aiMode: mode, platformMode: "quota-warning" },
      });
      const ev = await app.inject({
        method: "POST",
        url: "/sandbox-api/events",
        headers: hdr,
        payload: {
          subjectKey: "demo-viewer-alice",
          text: `ambiguous statement for ${mode}`,
          language: "en",
        },
      });
      expect(ev.statusCode).toBe(200);
      const snap = ev.json().snapshot;
      expect(snap.faults.modelFault).not.toBeNull();
      expect(snap.faults.platformFault.code).toBe("YT_QUOTA_NEAR_LIMIT");
      expect(snap.lastAiInspection.validationOutcome.ok).toBe(false);
      expect(snap.lastAiInspection.validationOutcome.degradedToManualQueue).toBe(true);
      const outboundJson = JSON.stringify(snap.lastAiInspection.outboundPromptPayload);
      expect(outboundJson).toContain("item-1");
      expect(outboundJson).not.toContain("demo-viewer-alice");
      expect(outboundJson).not.toContain("subjectId");
      expect(outboundJson).not.toContain("vw_demo_token");
    }

    // Reset AI fault back to normal for live SC delivery
    await app.inject({
      method: "POST",
      url: "/sandbox-api/faults",
      headers: hdr,
      payload: { aiMode: "normal", platformMode: "normal" },
    });

    // 2. Connect real WebSocket to /output/v1/room using seeded OBS grant
    const outRes = await app.inject({ method: "GET", url: "/sandbox-api/output", headers: hdr });
    expect(outRes.statusCode).toBe(200);
    const obsGrant = outRes
      .json()
      .grants.find((g: { outputKind: string; status: string }) => g.outputKind === "OBS_OVERLAY" && g.status === "ACTIVE") as {
      grantId: string;
      credential: string;
    };
    expect(obsGrant.credential).toMatch(/^vwo_/);

    const ws = new WebSocket(`ws://127.0.0.1:${port}${NATIVE_OUTPUT_PATH}`, [
      NATIVE_OUTPUT_PROTOCOL,
      `vw-cred.${obsGrant.credential}`,
    ]);
    sockets.push(ws);

    const hello = await nextWsFrame(ws);
    expect(hello.type).toBe("HELLO");
    expect(hello.protocol).toBe(NATIVE_OUTPUT_PROTOCOL);

    // 3. SuperChat scenario pushes live DELIVER frame over WS and records blivechatFrame sample
    const nextDeliver = nextWsFrame(ws);
    const scRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/scenarios",
      headers: hdr,
      payload: { scenario: "superchat-translation" },
    });
    expect(scRes.statusCode).toBe(200);
    const scSnapshot = scRes.json().snapshot;
    const deliveredEventId = scSnapshot.approvedStage[0].eventId as string;
    const deliveredCorrId = scSnapshot.approvedStage[0].correlationId as string;

    const deliverFrame = await nextDeliver;
    expect(deliverFrame.type).toBe("DELIVER");
    expect(scSnapshot.outputState.recentFrames[0].blivechatFrame).toBeDefined();

    // 4. Retract delivery pushes WARD_BLOCKED over WS
    const nextWard = nextWsFrame(ws);
    const retractRes = await app.inject({
      method: "POST",
      url: `/sandbox-api/output/retract/${deliveredEventId}`,
      headers: hdr,
    });
    expect(retractRes.statusCode).toBe(200);
    const wardFrame = await nextWard;
    expect(wardFrame.type).toBe("WARD_BLOCKED");

    // 5. Revoke OBS grant terminates WS with NATIVE_CLOSE.GRANT_REVOKED (4403)
    const closedPromise = waitForWsClose(ws);
    const revokeRes = await app.inject({
      method: "POST",
      url: `/sandbox-api/output/grants/${obsGrant.grantId}/revoke`,
      headers: hdr,
    });
    expect(revokeRes.statusCode).toBe(200);
    const closed = await closedPromise;
    expect(closed.code).toBe(NATIVE_CLOSE.GRANT_REVOKED.code);

    // 6. Multi-stage LogViewer correlation chain
    const chainRes = await app.inject({
      method: "GET",
      url: `/sandbox-api/logs/chains/${encodeURIComponent(deliveredCorrId)}`,
      headers: hdr,
    });
    expect(chainRes.statusCode).toBe(200);
    const stages = chainRes.json().items.map((item: { stage: string }) => item.stage as string);
    expect(stages.length).toBeGreaterThanOrEqual(2);
    expect(stages.some((s: string) => s === "BASE_RULE" || s === "DELIVER" || s === "MODEL_CALL")).toBe(true);

    // 7. CSV preview + Tri-state RBAC preview
    const csvRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/governance/csv-preview",
      headers: hdr,
      payload: {
        delimiter: ",",
        listKind: "BLACKLIST",
        defaultCategoryCode: "spam",
        commit: false,
        csvText: [
          "term,category,matchKind,language,action",
          '"quoted, phrase",abuse,CONTAINS,en,BLOCK',
          "broken_row,spam,NO_SUCH_KIND,en,BLOCK",
        ].join("\n"),
      },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.json().rows.length).toBe(1);
    expect(csvRes.json().errors[0].code).toBe("INVALID_MATCH_KIND");

    const rbacRes = await app.inject({
      method: "POST",
      url: "/sandbox-api/governance/rbac-preview",
      headers: hdr,
      payload: {
        roles: [
          { id: "r1", name: "Grant", permissions: { "review.decide": "GRANT", "queue.read": "GRANT" } },
          { id: "r2", name: "Deny", permissions: { "review.decide": "DENY" } },
        ],
      },
    });
    expect(rbacRes.statusCode).toBe(200);
    const decideRow = rbacRes
      .json()
      .matrix.find((r: { capability: string }) => r.capability === "review.decide");
    expect(decideRow.effect).toBe("DENY");
    expect(decideRow.decidedBy).toBe("DENY_RULE");
  });
});
