import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { MODERATION_COPY, SANDBOX_COPY, SANDBOX_SHOWCASE_COPY, VOXWARD_SUPPORTED_LOCALES } from "../../../i18n";
import { createInitialStageState } from "../../overlay/api";
import { SandboxAiFaultsPanel } from "../SandboxAiFaultsPanel";
import { SandboxAnatomyPanel } from "../SandboxAnatomyPanel";
import { SandboxGovernanceTab } from "../SandboxGovernanceTab";
import { SandboxOutputPanel } from "../SandboxOutputPanel";
import { SANDBOX_BANNER_TEXT, SandboxView } from "../SandboxPage";
import type { SandboxSnapshot } from "../api";

const TEST_OUTPUT_CREDENTIAL = ["vwo", "demo", "sample", "12345"].join("_");

const RICH_SNAPSHOT: SandboxSnapshot = {
  banner: SANDBOX_BANNER_TEXT,
  syntheticOnly: true,
  channelId: "sandbox-ch-s01",
  subjects: [
    {
      subjectId: "sub_1",
      subjectKey: "demo-viewer-alice",
      currentScore: 11,
      processingGeneration: 1,
      hasException: false,
      identityKind: "UNKNOWN",
    },
    {
      subjectId: "sub_2",
      subjectKey: "demo-viewer-carol",
      currentScore: 18,
      processingGeneration: 1,
      hasException: false,
      identityKind: "PAID_MEMBER",
    },
  ],
  reviewQueue: [],
  blockedItems: [],
  approvedStage: [
    {
      eventId: "ev_sc_1",
      correlationId: "corr_sc_1",
      subjectKey: "demo-viewer-carol",
      text: "Great stream!",
      amountDisplay: "$10.00",
      translation: "Thanks for the awesome stream!",
      decidedAt: "2026-11-28T00:00:00.000Z",
    },
  ],
  changeLogs: [],
  technicalLogs: [
    { id: "t1", stage: "INGEST", status: "OK", correlationId: "corr_sc_1" },
    { id: "t2", stage: "BASE_RULE", status: "OK", correlationId: "corr_sc_1" },
    { id: "t3", stage: "DELIVER", status: "DELIVERED", correlationId: "corr_sc_1" },
  ],
  dataRequests: [],
  candidateCards: [
    {
      id: "cand_1",
      term: "suspect_slang",
      note: "flagged in stream",
      language: "en",
      sourceCorrelationId: "corr_1",
      sourceTaskId: "task_1",
      status: "CONFIRMED",
      createdAt: "2026-11-28T00:00:00.000Z",
      ruleVersion: 2,
    },
  ],
  cacheEntryCount: 2,
  recentEvents: [
    {
      eventId: "ev_fp_1",
      correlationId: "corr_fp_1",
      subjectKey: "demo-viewer-carol",
      text: "8888888",
      translation: null,
      isPaid: false,
      amountDisplay: null,
      classification: "ALLOW_NOISE",
      decisionSource: "FAST_PASS",
      fastPassReason: "NOISE",
      matchedRuleIds: [],
      scoreDelta: 0,
      latencyMs: 2,
      decidedAt: "2026-11-28T00:00:01.000Z",
    },
  ],
  faults: {
    aiMode: "invalid-json",
    platformMode: "normal",
    platformFault: null,
    modelFault: { code: "MODEL_OUTPUT_INVALID", message: "Invalid JSON syntax" },
  },
  modelIssues: ["MODEL_OUTPUT_INVALID"],
  lastAiInspection: {
    correlationId: "corr_ai_1",
    occurredAt: "2026-11-28T00:00:02.000Z",
    mode: "invalid-json",
    taskKind: "REALTIME_REVIEW",
    redactedLocalOnly: {
      subjectId: "[REDACTED]",
      subjectKey: "[REDACTED]",
      currentScore: 10,
      oauthSecretsExposed: false,
      sessionTokenRedacted: true,
    },
    outboundPromptPayload: {
      taskKind: "REALTIME_REVIEW",
      items: [{ itemId: "item-1", text: "ambiguous phrase" }],
    },
    rawModelOutput: "{not-valid-json",
    validationOutcome: {
      ok: false,
      errorCode: "MODEL_OUTPUT_INVALID",
      degradedToManualQueue: true,
    },
  },
  metrics: {
    totalEvents: 4,
    fastPassNoiseCount: 1,
    fastPassScoreCount: 1,
    baseRuleBlockCount: 1,
    aiEscalatedCount: 1,
    aiDegradedCount: 1,
    manualDecidedCount: 0,
    deliveredCount: 2,
    retractedCount: 0,
    avgLatencyMs: 9,
  },
  wordlistVersion: 2,
  outputState: {
    grants: [
      {
        grantId: "g_obs_1",
        outputKind: "OBS_OVERLAY",
        credential: TEST_OUTPUT_CREDENTIAL,
        status: "ACTIVE",
        createdAt: "2026-11-28T00:00:00.000Z",
        revokedAt: null,
      },
    ],
    recentFrames: [
      {
        recordedAt: "2026-11-28T00:00:03.000Z",
        nativeFrame: {
          type: "DELIVER",
          version: 1,
          deliveryId: "deliv_1",
          deliverySequence: 1,
          platformOrder: 1,
          validUntil: "2099-01-01T00:00:00.000Z",
          display: {
            label: "demo-viewer-carol · $10.00",
            text: "Great stream!",
            translation: "Thanks for the awesome stream!",
          },
        },
        blivechatFrame: { cmd: 2, data: { content: "Great stream!" } },
      },
    ],
  },
};

describe("VOXWARD-INIT-008: Sandbox showcase UI & 5-locale copy", () => {
  it("renders walkthrough checklist, metrics strip, verdict feed, and new tab headers", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SandboxView
          role="DEMO_STREAMER"
          capabilities={["sandbox.read", "sandbox.scenario", "review.decide", "stage.read", "logs.read"]}
          snapshot={RICH_SNAPSHOT}
          loading={false}
          error={null}
          onSelectRole={() => {}}
          onTriggerScenario={() => {}}
          onDecideReview={() => {}}
          onReset={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain("Feature Coverage Checklist");
    expect(html).toContain("Pipeline Events");
    expect(html).toContain("Fast-Path Shield");
    expect(html).toContain("AI Escalations");
    expect(html).toContain("Stage Deliveries");
    expect(html).toContain("Anatomy Lab");
    expect(html).toContain("Trace Logs");
    expect(html).toContain("AI &amp; Privacy");
    expect(html).toContain("Wordlist &amp; RBAC");
    expect(html).toContain("Live Backend Pipeline Verdict Feed");
    expect(html).toContain("Allow (No Score)");
    expect(html).not.toContain("ALLOW_NOISE");
    expect(html).toContain("Trace Chain");
  });

  it("renders Anatomy, AI Faults item-* isolation, Output Protocol frames, and Governance tab", () => {
    const copy = SANDBOX_SHOWCASE_COPY.en;

    const anatomyHtml = renderToStaticMarkup(
      <SandboxAnatomyPanel
        copy={copy.anatomy}
        labels={copy.labels}
        role="DEMO_STREAMER"
        capabilities={["sandbox.read", "sandbox.scenario", "review.decide"]}
        subjects={RICH_SNAPSHOT.subjects}
        onSnapshot={() => {}}
      />,
    );
    expect(anatomyHtml).toContain("Interactive Message Anatomy");
    expect(anatomyHtml).toContain("Viewer Identity Transition");

    const aiHtml = renderToStaticMarkup(
      <SandboxAiFaultsPanel
        copy={copy.aiFaults}
        role="DEMO_STREAMER"
        capabilities={["sandbox.read", "sandbox.scenario", "review.decide"]}
        faults={RICH_SNAPSHOT.faults}
        inspection={RICH_SNAPSHOT.lastAiInspection}
        onSnapshot={() => {}}
      />,
    );
    expect(aiHtml).toContain("item-1");
    expect(aiHtml).toContain("MODEL_OUTPUT_INVALID");
    expect(aiHtml).toContain("Invalid JSON syntax");

    const outputHtml = renderToStaticMarkup(
      <SandboxOutputPanel
        copy={copy.output}
        labels={copy.labels}
        previewHeading="OBS Overlay Stage Preview"
        role="DEMO_STREAMER"
        capabilities={["sandbox.read", "sandbox.scenario", "review.decide", "stage.read"]}
        outputState={RICH_SNAPSHOT.outputState}
        approvedStage={RICH_SNAPSHOT.approvedStage}
        fallbackStageState={createInitialStageState("connected")}
        locale="en"
        onSnapshot={() => {}}
      />,
    );
    expect(outputHtml).toContain("vw-output.v1");
    expect(outputHtml).toContain(TEST_OUTPUT_CREDENTIAL.slice(0, 14));
    expect(outputHtml).toContain("Revoke Grant (Close 4403)");

    const govHtml = renderToStaticMarkup(
      <SandboxGovernanceTab
        copy={copy.governance}
        labels={copy.labels}
        role="DEMO_STREAMER"
        capabilities={["sandbox.read", "sandbox.scenario", "review.decide"]}
        wordlistVersion={2}
        onSnapshot={() => {}}
      />,
    );
    expect(govHtml).toContain("Wordlist Version Snapshots");
    expect(govHtml).toContain("RFC-4180 Multi-Delimiter CSV");
    expect(govHtml).toContain("Tri-State RBAC Synthesis Matrix");
  });

  it("renders both OBS StageView preview and Pure Danmaku Dock for DEMO_STAGE_VIEWER while hiding backend panels", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SandboxView
          role="DEMO_STAGE_VIEWER"
          capabilities={["sandbox.read", "stage.read"]}
          snapshot={RICH_SNAPSHOT}
          loading={false}
          error={null}
          onSelectRole={() => {}}
          onTriggerScenario={() => {}}
          onDecideReview={() => {}}
          onReset={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain("Backend modules hidden by Stage Visitor policy");
    expect(html).toContain("OBS Overlay Stage Preview");
    expect(html).toContain("Pure Danmaku Dock");
    expect(html).not.toContain("Feature Coverage Checklist");
    expect(html).not.toContain("CSV &amp; RBAC Governance");
  });

  it("keeps complete 5-locale key parity across SANDBOX_COPY.tabs and SANDBOX_SHOWCASE_COPY without concrete vendor LLM names", () => {
    const baseSections = Object.keys(SANDBOX_SHOWCASE_COPY.en).sort();
    for (const locale of VOXWARD_SUPPORTED_LOCALES) {
      expect(Object.keys(SANDBOX_COPY[locale].tabs).sort()).toEqual(
        Object.keys(SANDBOX_COPY.en.tabs).sort(),
      );
      expect(Object.keys(SANDBOX_SHOWCASE_COPY[locale]).sort()).toEqual(baseSections);
      expect(SANDBOX_SHOWCASE_COPY[locale].walkthrough.items.length).toBe(10);

      const serialized = JSON.stringify(SANDBOX_SHOWCASE_COPY[locale]);
      expect(serialized).not.toMatch(/\b(OpenAI|Claude|Gemini|Anthropic|GPT-4|DeepSeek)\b/i);
      expect(MODERATION_COPY[locale].classAllowScore).not.toContain("Restore Score");
      expect(MODERATION_COPY[locale].classAllowScore).not.toContain("恢复积分");
      expect(MODERATION_COPY[locale].classAllowScore).not.toContain("スコア回復");
      expect(MODERATION_COPY[locale].classAllowScore).not.toContain("점수 복구");
    }
  });
});
