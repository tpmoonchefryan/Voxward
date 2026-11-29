import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { SANDBOX_BANNER_TEXT, SandboxPage, SandboxView } from "../SandboxPage";
import type { SandboxSnapshot } from "../api";

const SNAPSHOT: SandboxSnapshot = {
  banner: SANDBOX_BANNER_TEXT,
  syntheticOnly: true,
  channelId: "ch_sandbox_1",
  subjects: [
    {
      subjectId: "sub_sb_1",
      subjectKey: "<img src=x onerror=alert(1)>",
      currentScore: 100,
      processingGeneration: 1,
      hasException: false,
    },
  ],
  reviewQueue: [
    {
      taskId: "task_1",
      eventId: "ev_1",
      correlationId: "corr_1",
      subjectRef: "user_q",
      kind: "MODERATION_REVIEW",
      status: "OPEN",
      originalText: "Can this <script> pass?",
    },
  ],
  blockedItems: [
    {
      eventId: "ev_blk_1",
      correlationId: "corr_2",
      subjectRef: "spammer_1",
      classification: "BLOCK",
      originalText: "spam link here",
    },
  ],
  approvedStage: [
    {
      eventId: "ev_ok_1",
      correlationId: "corr_3",
      subjectKey: "Supporter",
      text: "Thanks for the awesome stream!",
      translation: "直播真棒！",
      decidedAt: "2026-11-24T00:00:00.000Z",
    },
  ],
  changeLogs: [],
  technicalLogs: [],
  dataRequests: [],
  cacheEntryCount: 1,
};

describe("SandboxView & SandboxPage (VW-Draft-07)", () => {
  it("renders synthetic EnvironmentBanner, role switchers, 6 scenarios, stream simulator controls, and reuses formal workbenches", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SandboxView
          role="DEMO_STREAMER"
          capabilities={["sandbox.scenario", "review.decide", "stage.read"]}
          snapshot={SNAPSHOT}
          loading={false}
          error={null}
          onSelectRole={() => {}}
          onTriggerScenario={() => {}}
          onDecideReview={() => {}}
          onReset={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain(SANDBOX_BANNER_TEXT);
    expect(html).toContain("Live Stream Simulator");
    expect(html).toContain("Chat Cadence");
    expect(html).toContain("SC Interval");
    expect(html).toContain("+ Push SC Now");
    expect(html).toContain("OBS &amp; Output");
    expect(html).toContain("Moderation");
    expect(html).toContain("Can this &lt;script&gt; pass?");
  });

  it("disables privacy delete scenario buttons when role lacks privacy.delete", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SandboxView
          role="DEMO_MODERATOR"
          capabilities={["sandbox.scenario", "review.decide", "stage.read"]}
          snapshot={SNAPSHOT}
          loading={false}
          error={null}
          onSelectRole={() => {}}
          onTriggerScenario={() => {}}
          onDecideReview={() => {}}
          onReset={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?5\. Delete Data Request/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?6\. Delete &amp; Score Exception/);
  });

  it("refuses backend views for DEMO_STAGE_VIEWER and renders embedded pure dock", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SandboxView
          role="DEMO_STAGE_VIEWER"
          capabilities={["stage.read"]}
          snapshot={SNAPSHOT}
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
    expect(html).toContain("Pure Danmaku Dock");
    expect(html).not.toContain("Review Queue (");
  });

  it("wraps SandboxPage in standalone VoxWardShell with EnvironmentBanner in topBanner and no Sign in or top nav links", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SandboxPage />
      </MemoryRouter>,
    );

    expect(html).toContain("tcrn-product-shell");
    expect(html).toContain(SANDBOX_BANNER_TEXT);
    expect(html).toContain("Interactive Sandbox");
    expect(html).toContain('data-product-shell-header-actions="absent"');
    expect(html).not.toContain("Sign in");
    expect(html).not.toContain("Users &amp; RBAC");
    expect(html).not.toContain("Integrations");
  });
});
