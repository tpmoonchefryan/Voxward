import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  EnvironmentBanner,
  Select,
  TableShell,
} from "@tcrn/ui-react/approved";
import { BannerNotice } from "../../components/banner-notice";
import { SectionTabs } from "../../components/section-tabs";
import { UntrustedText } from "../../components/untrusted-text/UntrustedText";
import {
  MODERATION_COPY,
  pickLocale,
  SANDBOX_COPY,
  SANDBOX_SHOWCASE_COPY,
  type VoxWardLocale,
} from "../../i18n";
import { useVoxWardShell, VoxWardShell } from "../../shell";
import type { DataApi, SubjectPanel } from "../data/api";
import { DataComplianceSurface } from "../data/DataPanel";
import type { DockApi, DockSnapshot } from "../dock/api";
import { PureDockSurface } from "../dock/DockPage";
import { LogViewerSurface } from "../logs/LogViewer";
import type { CandidateCardView, ModerationApi, TermCategoryView } from "../moderation/api";
import { ModerationWorkbench } from "../moderation/ModerationPage";
import { createInitialStageState, type StageState } from "../overlay/api";
import { StageView } from "../overlay/Stage";
import { SandboxAiFaultsPanel } from "./SandboxAiFaultsPanel";
import { SandboxAnatomyPanel } from "./SandboxAnatomyPanel";
import { SandboxGovernanceTab } from "./SandboxGovernanceTab";
import { SandboxMetricsStrip } from "./SandboxMetricsStrip";
import { SandboxOutputPanel } from "./SandboxOutputPanel";
import { SandboxWalkthroughBar } from "./SandboxWalkthroughBar";
import {
  createSandboxApi,
  type DemoRole,
  type SandboxApi,
  type SandboxSnapshot,
  type ScenarioId,
} from "./api";
import {
  appendBounded,
  CHAT_CADENCE_OPTIONS,
  createInitialSimulatedFeed,
  DEFAULT_CHAT_INTERVAL_MS,
  DEFAULT_SC_INTERVAL_MS,
  MAX_SIMULATED_CHATS,
  MAX_SIMULATED_SCS,
  nextSimulatedChat,
  nextSimulatedSuperChat,
  SC_INTERVAL_OPTIONS,
  type SimulatedChatEntry,
  type SimulatedScEntry,
} from "./stream-simulator";

export const SANDBOX_BANNER_TEXT = SANDBOX_COPY.en.bannerLabel;

const DEMO_ROLE_IDS: readonly DemoRole[] = [
  "DEMO_STREAMER",
  "DEMO_MODERATOR",
  "DEMO_PRIVACY_AUDITOR",
  "DEMO_STAGE_VIEWER",
];

const SANDBOX_SCENARIO_IDS: readonly ScenarioId[] = [
  "normal-scoring",
  "spam-toxicity-block",
  "superchat-translation",
  "manual-review",
  "privacy-delete",
  "privacy-delete-and-except",
];

export interface SandboxViewProps {
  readonly role: DemoRole;
  readonly capabilities: readonly string[];
  readonly snapshot: SandboxSnapshot | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly locale?: VoxWardLocale;
  readonly showInlineBanner?: boolean;
  readonly api?: SandboxApi;
  readonly onSnapshotUpdate?: (snapshot: SandboxSnapshot) => void;
  readonly simulatedChats?: readonly SimulatedChatEntry[];
  readonly simulatedScs?: readonly SimulatedScEntry[];
  readonly streamRunning?: boolean;
  readonly chatIntervalMs?: number;
  readonly scIntervalMs?: number;
  readonly nextScInSec?: number;
  readonly streamStats?: { readonly chatCount: number; readonly scCount: number };
  readonly onSelectRole: (role: DemoRole) => void;
  readonly onTriggerScenario: (scenario: ScenarioId) => void;
  readonly onDecideReview: (taskId: string, classification: "ALLOW" | "BLOCK") => void;
  readonly onReset: () => void;
  readonly onToggleStream?: () => void;
  readonly onChatIntervalChange?: (ms: number) => void;
  readonly onScIntervalChange?: (ms: number) => void;
  readonly onPushScNow?: () => void;
}

function toDockSnapshot(
  snap: SandboxSnapshot | null,
  simulatedChats: readonly SimulatedChatEntry[],
  simulatedScs: readonly SimulatedScEntry[],
  blockedFallbackIso: string,
  channelName: string,
): DockSnapshot {
  const chId = snap?.channelId ?? "ch_sandbox_1";
  const scMap = new Map<string, DockSnapshot["feed"]["approvedSc"][number]>();
  const hasBackendFeed = (snap?.recentEvents?.length ?? 0) > 0;
  const backendClassification = new Map<string, string>();
  for (const ev of snap?.recentEvents ?? []) {
    backendClassification.set(ev.eventId, ev.classification);
  }

  for (const item of snap?.approvedStage ?? []) {
    const payment = item.payment ?? null;
    const notes = payment?.amountDisplay ?? item.amountDisplay ?? null;
    const hasAmount = payment !== null || (notes !== null && notes.trim() !== "");
    if (!hasAmount && item.translation === null) {
      continue;
    }
    scMap.set(item.eventId, {
      eventId: item.eventId,
      correlationId: item.correlationId,
      subjectRef: item.subjectKey,
      originalText: item.text,
      translation: item.translation,
      payment,
      notes,
      acknowledgement: notes,
      safeAlias: item.subjectKey,
      decidedAt: item.decidedAt,
      deliveryId: item.eventId,
      deliveryStatus: "DELIVERED",
    });
  }

  for (const sc of hasBackendFeed ? [] : simulatedScs) {
    scMap.set(sc.id, {
      eventId: sc.id,
      correlationId: sc.id,
      subjectRef: sc.author,
      originalText: sc.text,
      translation: sc.translation,
      notes: sc.amountText,
      acknowledgement: sc.amountText,
      safeAlias: sc.author,
      decidedAt: sc.decidedAt,
      deliveryId: sc.id,
      deliveryStatus: "DELIVERED",
    });
  }

  const scItems = [...scMap.values()].sort(
    (a, b) => (Date.parse(b.decidedAt) || 0) - (Date.parse(a.decidedAt) || 0),
  );

  const streamMap = new Map<string, DockSnapshot["feed"]["liveStream"][number]>();
  for (const item of snap?.approvedStage ?? []) {
    streamMap.set(item.eventId, {
      eventId: item.eventId,
      correlationId: item.correlationId,
      subjectRef: item.subjectKey,
      localStatus: "ALLOW",
      classification: backendClassification.get(item.eventId) ?? "ALLOW_MEANINGFUL",
      platformDeleteStatus: "NOT_APPLICABLE",
      bodyFolded: false,
      originalText: item.text,
      decidedAt: item.decidedAt,
      deliveryId: item.eventId,
      deliveryStatus: "DELIVERED",
    });
  }
  for (const item of snap?.blockedItems ?? []) {
    streamMap.set(item.eventId, {
      eventId: item.eventId,
      correlationId: item.correlationId,
      subjectRef: item.subjectRef,
      localStatus: "BLOCK",
      classification: item.classification,
      platformDeleteStatus: "NOT_APPLICABLE",
      bodyFolded: false,
      originalText: item.originalText,
      decidedAt: blockedFallbackIso,
      deliveryId: null,
      deliveryStatus: null,
    });
  }
  for (const ev of snap?.recentEvents ?? []) {
    if (streamMap.has(ev.eventId) || ev.classification === "PENDING_REVIEW") continue;
    const isBlock = ev.classification === "BLOCK";
    streamMap.set(ev.eventId, {
      eventId: ev.eventId,
      correlationId: ev.correlationId,
      subjectRef: ev.subjectKey,
      localStatus: isBlock ? "BLOCK" : "ALLOW",
      classification: ev.classification,
      platformDeleteStatus: "NOT_APPLICABLE",
      bodyFolded: false,
      originalText: ev.text,
      decidedAt: ev.decidedAt,
      deliveryId: isBlock ? null : ev.eventId,
      deliveryStatus: isBlock ? null : "DELIVERED",
    });
  }
  for (const chat of hasBackendFeed ? [] : simulatedChats) {
    streamMap.set(chat.id, {
      eventId: chat.id,
      correlationId: chat.id,
      subjectRef: chat.author,
      localStatus: "ALLOW",
      classification: "ALLOW_MEANINGFUL",
      platformDeleteStatus: "NOT_APPLICABLE",
      bodyFolded: false,
      originalText: chat.text,
      decidedAt: chat.decidedAt,
      deliveryId: chat.id,
      deliveryStatus: "DELIVERED",
    });
  }
  for (const sc of hasBackendFeed ? [] : simulatedScs) {
    streamMap.set(sc.id, {
      eventId: sc.id,
      correlationId: sc.id,
      subjectRef: sc.author,
      localStatus: "ALLOW",
      classification: "ALLOW_MEANINGFUL",
      platformDeleteStatus: "NOT_APPLICABLE",
      bodyFolded: false,
      originalText: sc.text,
      decidedAt: sc.decidedAt,
      deliveryId: sc.id,
      deliveryStatus: "DELIVERED",
    });
  }

  const liveStream = [...streamMap.values()]
    .sort((a, b) => (Date.parse(b.decidedAt) || 0) - (Date.parse(a.decidedAt) || 0))
    .slice(0, 60);

  return {
    channel: { channelId: chId, displayName: channelName, platform: "youtube" },
    capabilities: ["queue.read", "review.decide", "message.original"],
    scTranslationEnabled: true,
    modelIssues: (snap?.modelIssues ?? []).map((issue) => ({ code: issue, path: "model" })),
    faults: {
      platformFault: snap?.faults?.platformFault ?? null,
      modelFault: snap?.faults?.modelFault ?? null,
    },
    feed: {
      approvedSc: scItems,
      reviewQueue: (snap?.reviewQueue ?? []).map((task) => ({
        taskId: task.taskId,
        eventId: task.eventId,
        correlationId: task.correlationId,
        subjectRef: task.subjectRef,
        kind: task.kind,
        status: task.status,
        deadlineAt: new Date(Date.now() + 180_000).toISOString(),
        originalText: task.originalText,
      })),
      blockedItems: liveStream.filter((m) => m.localStatus === "BLOCK"),
      liveStream,
    },
  };
}

function toSandboxStageState(dockSnap: DockSnapshot): StageState {
  const futureValidUntil = "2099-01-01T00:00:00.000Z";
  const merged = new Map<
    string,
    {
      readonly deliveryId: string;
      readonly decidedAtMs: number;
      readonly label: string | null;
      readonly text: string;
      readonly translation: string | null;
      readonly payment?: DockSnapshot["feed"]["approvedSc"][number]["payment"];
    }
  >();

  for (const m of dockSnap.feed.liveStream) {
    if (m.localStatus !== "ALLOW" || m.originalText === null) continue;
    merged.set(m.eventId, {
      deliveryId: `stage-chat-${m.eventId}`,
      decidedAtMs: Date.parse(m.decidedAt) || 0,
      label: m.subjectRef,
      text: m.originalText,
      translation: null,
    });
  }

  for (const sc of dockSnap.feed.approvedSc) {
    const amountLabel = sc.payment?.amountDisplay ?? sc.notes;
    merged.set(sc.eventId, {
      deliveryId: `stage-sc-${sc.eventId}`,
      decidedAtMs: Date.parse(sc.decidedAt) || 0,
      label: amountLabel ? `${sc.safeAlias ?? sc.subjectRef} · ${amountLabel}` : (sc.safeAlias ?? sc.subjectRef),
      text: sc.originalText ?? "",
      translation: sc.translation,
      payment: sc.payment,
    });
  }

  const ordered = [...merged.values()]
    .sort((a, b) => a.decidedAtMs - b.decidedAtMs)
    .slice(-14)
    .map((item, idx) => ({
      deliveryId: item.deliveryId,
      deliverySequence: idx + 1,
      platformOrder: idx + 1,
      validUntil: futureValidUntil,
      validUntilMs: Number.MAX_SAFE_INTEGER,
      label: item.label,
      text: item.text,
      translation: item.translation,
      ...(item.payment ? { payment: item.payment } : {}),
    }));

  return {
    ...createInitialStageState("connected"),
    activeDeliveries: ordered,
  };
}

export function SandboxView({
  role,
  capabilities,
  snapshot,
  loading,
  error,
  locale,
  showInlineBanner = true,
  api,
  onSnapshotUpdate,
  simulatedChats = [],
  simulatedScs = [],
  streamRunning = true,
  chatIntervalMs = DEFAULT_CHAT_INTERVAL_MS,
  scIntervalMs = DEFAULT_SC_INTERVAL_MS,
  nextScInSec = 8,
  streamStats = { chatCount: simulatedChats.length, scCount: simulatedScs.length },
  onSelectRole,
  onTriggerScenario,
  onDecideReview,
  onReset,
  onToggleStream,
  onChatIntervalChange,
  onScIntervalChange,
  onPushScNow,
}: SandboxViewProps) {
  const { locale: shellLocale } = useVoxWardShell();
  const resolvedLocale = locale ?? shellLocale;
  const copy = pickLocale(SANDBOX_COPY, resolvedLocale);
  const showcaseCopy = pickLocale(SANDBOX_SHOWCASE_COPY, resolvedLocale);
  const modCopy = pickLocale(MODERATION_COPY, resolvedLocale);

  const [tab, setTab] = useState<string>("moderation");
  const [selectedCorrelationId, setSelectedCorrelationId] = useState<string | null>(null);
  const [exercisedIds, setExercisedIds] = useState<ReadonlySet<string>>(() => new Set());
  const markExercised = useCallback((id: string) => {
    setExercisedIds((prev) => (prev.has(id) ? prev : new Set([...prev, id])));
  }, []);
  const applySnapshot = useCallback(
    (next: SandboxSnapshot) => {
      onSnapshotUpdate?.(next);
    },
    [onSnapshotUpdate],
  );
  const caps = useMemo(() => new Set(capabilities), [capabilities]);
  const canModerate = caps.has("review.decide") || caps.has("queue.read");
  const canPrivacy = caps.has("privacy.delete");
  const canStage = caps.has("stage.read") || role === "DEMO_STAGE_VIEWER";
  const logsFetch = useMemo(() => api?.createLogsFetch(role), [api, role]);
  const [dataQuickPick, setDataQuickPick] = useState<string>("");
  const tabsAnchorRef = useRef<HTMLDivElement | null>(null);
  const revealTabs = useCallback(() => {
    const el = tabsAnchorRef.current;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);
  const traceCorrelation = useCallback(
    (correlationId: string) => {
      setSelectedCorrelationId(correlationId);
      markExercised("logs-chain");
      setTab("logs");
      revealTabs();
    },
    [markExercised, revealTabs],
  );

  const blockedFallbackIso = useMemo(() => {
    void snapshot;
    return new Date().toISOString();
  }, [snapshot]);

  const dockSnap = useMemo(
    () =>
      toDockSnapshot(
        snapshot,
        simulatedChats,
        simulatedScs,
        blockedFallbackIso,
        copy.dockChannelName,
      ),
    [snapshot, simulatedChats, simulatedScs, blockedFallbackIso, copy.dockChannelName],
  );
  const sandboxStageState = useMemo(() => toSandboxStageState(dockSnap), [dockSnap]);

  const sandboxDockApi: DockApi = useMemo(
    () => ({
      getDock: async () => dockSnap,
      toggleScTranslation: async () => ({ scTranslationEnabled: true }),
      decideTask: async (_cid, taskId, classification) => {
        onDecideReview(taskId, classification === "BLOCK" ? "BLOCK" : "ALLOW");
        return { conflict: false, status: "DECIDED" };
      },
      reviewEvent: async () => ({ conflict: false, status: "DECIDED" }),
      resendDelivery: async () => ({ conflict: false, status: "RESENT" }),
    }),
    [dockSnap, onDecideReview],
  );

  const sandboxModerationApi: ModerationApi = useMemo(
    () => ({
      getModeration: sandboxDockApi.getDock,
      decideTask: async (_cid, taskId, input) => sandboxDockApi.decideTask(_cid, taskId, input.classification),
      reviewEvent: sandboxDockApi.reviewEvent,
      resendDelivery: sandboxDockApi.resendDelivery,
      editSubjectList: async () => ({ status: "OK" }),
      editTerm: async () => ({ status: "OK" }),
      listCandidates: async () => {
        const cards = api
          ? await api.listCandidates(role)
          : (snapshot?.candidateCards ?? []);
        return cards.map(
          (c): CandidateCardView => ({
            id: c.id,
            term: c.term,
            note: c.note,
            sourceCorrelationId: c.sourceCorrelationId,
            status: c.status,
            ruleVersion: c.ruleVersion,
          }),
        );
      },
      confirmCandidate: async (_cid, cardId) => {
        if (!api) throw new Error("SANDBOX_READONLY_CANDIDATE");
        const res = await api.confirmCandidate(role, cardId);
        applySnapshot(res.snapshot);
        markExercised("candidates");
        const found = res.snapshot.candidateCards?.find((c) => c.id === cardId);
        return {
          card: {
            id: found?.id ?? cardId,
            term: found?.term ?? "",
            note: found?.note ?? null,
            sourceCorrelationId: found?.sourceCorrelationId ?? "",
            status: "CONFIRMED",
            ruleVersion: res.ruleVersion,
          },
        };
      },
      rejectCandidate: async (_cid, cardId) => {
        if (!api) throw new Error("SANDBOX_READONLY_CANDIDATE");
        const nextSnap = await api.rejectCandidate(role, cardId);
        applySnapshot(nextSnap);
        const found = nextSnap.candidateCards?.find((c) => c.id === cardId);
        return {
          card: {
            id: found?.id ?? cardId,
            term: found?.term ?? "",
            note: found?.note ?? null,
            sourceCorrelationId: found?.sourceCorrelationId ?? "",
            status: "REJECTED",
            ruleVersion: found?.ruleVersion ?? null,
          },
        };
      },
      listTermCategories: async () => {
        if (!api) return [];
        const wl = await api.getWordlist(role);
        return wl.categories.map(
          (cat): TermCategoryView => ({
            code: cat.code,
            label: cat.label,
            listKind: cat.listKind,
            description: cat.description,
            createdAt: "2026-11-28T00:00:00.000Z",
          }),
        );
      },
      appendBlacklistTerm: async (_cid, input) => {
        if (!api) return;
        const res = await api.appendTerm(role, {
          term: input.term,
          listKind: "BLACKLIST",
          categoryCode: input.categoryCode,
          matchKind: input.matchKind ?? "CONTAINS",
        });
        applySnapshot(res.snapshot);
        markExercised("candidates");
      },
    }),
    [api, applySnapshot, markExercised, role, sandboxDockApi, snapshot?.candidateCards],
  );

  const sandboxDataApi: DataApi = useMemo(() => {
    if (api) {
      const inner = api.createDataApi(role);
      const refresh = async () => {
        try {
          const state = await api.getState(role);
          applySnapshot(state.snapshot);
        } catch {
          // Ignore refresh failure when session state isn't readable
        }
      };
      return {
        capabilities: inner.capabilities,
        subject: inner.subject,
        register: async (cid, input) => {
          const res = await inner.register(cid, input);
          await refresh();
          markExercised("privacy-2phase");
          return res;
        },
        decideVerification: async (cid, requestId, decision) => {
          const res = await inner.decideVerification(cid, requestId, decision);
          await refresh();
          markExercised("privacy-2phase");
          return res;
        },
        execute: async (cid, requestId) => {
          const res = await inner.execute(cid, requestId);
          await refresh();
          markExercised("privacy-2phase");
          return res;
        },
      };
    }
    return {
      capabilities: async () => ({ dataHandle: canPrivacy }),
      subject: async (_cid, subjectRef): Promise<SubjectPanel> => {
        const sub =
          snapshot?.subjects.find((s) => s.subjectKey === subjectRef || s.subjectId === subjectRef) ??
          snapshot?.subjects[0];
        return {
          subjectRef: sub?.subjectKey ?? subjectRef,
          currentScore: sub?.currentScore ?? 100,
          identity: { kind: "SYNTHETIC", effectiveFrom: new Date().toISOString() },
          list: null,
          exception: sub?.hasException
            ? { active: true, createdAt: new Date().toISOString() }
            : null,
          ledgerEntryCount: 1,
          retention: [{ category: copy.retentionCategory, count: 1, retentionDays: 30 }],
          requests: (snapshot?.dataRequests ?? []).map((r) => {
            const nowStr = new Date().toISOString();
            return {
              requestId: r.id,
              subjectRef: r.subjectId,
              kind: "DELETE" as const,
              mode:
                r.mode === "DELETE_AND_EXCEPT"
                  ? ("DELETE_AND_EXCEPT" as const)
                  : ("DELETE_DATA_ONLY" as const),
              requestSource: "OPERATOR_INITIATED" as const,
              verification: { state: "PENDING" as const, method: null, decidedAt: null },
              execution: r.executionState,
              stage: r.executionState,
              targets: [],
              counts: {
                done: 0,
                failed: 0,
                pending: r.executionState === "AWAITING_EXECUTION" ? 1 : 0,
              },
              createdAt: nowStr,
              updatedAt: nowStr,
            };
          }),
          notices: ["PROVIDER_COPY_NOT_CONTROLLED"],
        };
      },
      register: async (_cid, input) => {
        onTriggerScenario(
          input.mode === "DELETE_AND_EXCEPT" ? "privacy-delete-and-except" : "privacy-delete",
        );
        const nowStr = new Date().toISOString();
        return {
          requestId: `req-sb-${Date.now()}`,
          subjectRef: input.subjectRef,
          kind: input.kind,
          mode: input.mode ?? "DELETE_DATA_ONLY",
          requestSource: input.requestSource,
          verification: { state: "PENDING", method: null, decidedAt: null },
          execution: "PENDING",
          stage: "AWAITING_VERIFICATION",
          targets: [],
          counts: { done: 0, failed: 0, pending: 0 },
          createdAt: nowStr,
          updatedAt: nowStr,
        };
      },
      decideVerification: async (_cid, requestId) => {
        const nowStr = new Date().toISOString();
        return {
          requestId,
          subjectRef: snapshot?.subjects[0]?.subjectKey ?? "sb_user_1",
          kind: "DELETE",
          mode: "DELETE_DATA_ONLY",
          requestSource: "OPERATOR_INITIATED",
          verification: {
            state: "VERIFIED",
            method: "ACCOUNT_OWNERSHIP",
            decidedAt: nowStr,
          },
          execution: "QUEUED",
          stage: "AWAITING_EXECUTION",
          targets: [],
          counts: { done: 0, failed: 0, pending: 1 },
          createdAt: nowStr,
          updatedAt: nowStr,
        };
      },
      execute: async (_cid, requestId) => {
        const nowStr = new Date().toISOString();
        return {
          requestId,
          subjectRef: snapshot?.subjects[0]?.subjectKey ?? "sb_user_1",
          kind: "DELETE",
          mode: "DELETE_DATA_ONLY",
          requestSource: "OPERATOR_INITIATED",
          verification: {
            state: "VERIFIED",
            method: "ACCOUNT_OWNERSHIP",
            decidedAt: nowStr,
          },
          execution: "COMPLETED",
          stage: "COMPLETED",
          targets: [],
          counts: { done: 1, failed: 0, pending: 0 },
          createdAt: nowStr,
          updatedAt: nowStr,
        };
      },
    };
  }, [api, applySnapshot, canPrivacy, copy.retentionCategory, markExercised, onTriggerScenario, role, snapshot]);

  const handleTryWalkthrough = useCallback(
    (itemId: string) => {
      switch (itemId) {
        case "fast-pass":
        case "multi-rules":
        case "anatomy":
          setTab("anatomy");
          break;
        case "ai-privacy":
        case "ai-fault":
          setTab("ai");
          break;
        case "candidates":
          setTab("moderation");
          break;
        case "logs-chain":
          setTab("logs");
          break;
        case "privacy-2phase":
          if (!canPrivacy) {
            onSelectRole("DEMO_PRIVACY_AUDITOR");
          }
          setTab("data");
          break;
        case "output-ws":
          setTab("overlay");
          break;
        case "csv-rbac":
          setTab("governance");
          break;
        default:
          break;
      }
      revealTabs();
    },
    [canPrivacy, onSelectRole, revealTabs],
  );

  return (
    <main className="vw-stack-lg" aria-label={copy.workbenchAria}>
      {showInlineBanner ? (
        <EnvironmentBanner
          label={copy.bannerLabel}
          state={{ state: "local_only", label: copy.bannerStateLabel }}
          tone="warning"
          locale={resolvedLocale}
        />
      ) : null}
      {error ? <BannerNotice tone="danger">{error}</BannerNotice> : null}

      <section className="vw-panel-card" aria-label={copy.consoleAria}>
        <div className="vw-row-between">
          <strong>{copy.consoleHeading}</strong>
          <div className="vw-row-wrap">
            <Badge tone="accent">{copy.roles[role] ?? role}</Badge>
            <Button size="sm" variant="secondary" disabled={loading} onClick={onReset}>
              {copy.resetButton}
            </Button>
          </div>
        </div>

        <div className="vw-row-wrap" role="group" aria-label={copy.roleSwitcherAria}>
          {DEMO_ROLE_IDS.map((roleId) => (
            <Button
              key={roleId}
              size="sm"
              variant={role === roleId ? "primary" : "secondary"}
              disabled={loading}
              onClick={() => onSelectRole(roleId)}
            >
              {copy.roles[roleId]}
            </Button>
          ))}
        </div>

        <div className="vw-row-wrap" role="group" aria-label={copy.scenariosAria}>
          {SANDBOX_SCENARIO_IDS.map((scId) => {
            const isPrivacyScenario =
              scId === "privacy-delete" || scId === "privacy-delete-and-except";
            const scenarioDisabled =
              loading || role === "DEMO_STAGE_VIEWER" || (isPrivacyScenario && !canPrivacy);
            return (
              <Button
                key={scId}
                size="sm"
                variant="quiet"
                disabled={scenarioDisabled}
                disabledReason={
                  role === "DEMO_STAGE_VIEWER"
                    ? copy.disabledStageViewer
                    : isPrivacyScenario && !canPrivacy
                      ? copy.disabledNoPrivacy
                      : undefined
                }
                onClick={() => onTriggerScenario(scId)}
              >
                {copy.scenarios[scId]}
              </Button>
            );
          })}
        </div>

        <Divider />

        <div className="vw-stack-sm" data-sandbox-stream-controls="">
          <div className="vw-row-between">
            <div className="vw-row-wrap">
              <strong>{copy.streamTitle}</strong>
              <Badge
                tone={streamRunning ? "positive" : "neutral"}
                data-stream-status={streamRunning ? "running" : "paused"}
              >
                {`${streamRunning ? copy.streamRunning : copy.streamPaused} · ${copy.streamCounts(streamStats.chatCount, streamStats.scCount)}`}
              </Badge>
              {streamRunning ? (
                <span className="vw-caption">{copy.nextScCountdown(nextScInSec)}</span>
              ) : null}
            </div>
            <div className="vw-row-wrap">
              <Button
                size="sm"
                variant={streamRunning ? "secondary" : "primary"}
                data-stream-toggle=""
                onClick={() => onToggleStream?.()}
              >
                {streamRunning ? copy.pauseStreamBtn : copy.resumeStreamBtn}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                data-stream-push-sc=""
                onClick={() => onPushScNow?.()}
              >
                {copy.pushScNowBtn}
              </Button>
            </div>
          </div>

          <div className="vw-input-action-row">
            <div className="vw-field-col--compact">
              <label className="vw-field-label" htmlFor="sbx-chat-cadence">
                {copy.chatCadenceLabel}
              </label>
              <Select
                id="sbx-chat-cadence"
                value={String(chatIntervalMs)}
                onChange={(event) => {
                  const next = Number.parseInt(event.target.value, 10);
                  if (Number.isFinite(next)) onChatIntervalChange?.(next);
                }}
                options={CHAT_CADENCE_OPTIONS.map((opt) => ({
                  value: String(opt.value),
                  label: copy.chatCadences[opt.value] ?? opt.label,
                }))}
              />
            </div>

            <div className="vw-field-col--compact">
              <label className="vw-field-label" htmlFor="sbx-sc-interval">
                {copy.scIntervalLabel}
              </label>
              <Select
                id="sbx-sc-interval"
                value={String(scIntervalMs)}
                onChange={(event) => {
                  const next = Number.parseInt(event.target.value, 10);
                  if (Number.isFinite(next)) onScIntervalChange?.(next);
                }}
                options={SC_INTERVAL_OPTIONS.map((opt) => ({
                  value: String(opt.value),
                  label: copy.scIntervals[opt.value] ?? opt.label,
                }))}
              />
            </div>
          </div>
        </div>
      </section>

      {role === "DEMO_STAGE_VIEWER" ? (
        <div className="vw-stack-md">
          <section className="vw-panel-card">
            <EmptyState
              tone="warning"
              title={copy.viewerDeniedTitle}
              description={copy.viewerDeniedDesc}
            />
          </section>
          {canStage ? (
            <>
              <div className="vw-panel-card">
                <strong>{copy.tabs.overlay}</strong>
                <div className="vw-obs-preview-frame" data-sandbox-obs-preview="">
                  <StageView state={sandboxStageState} previewMode locale={resolvedLocale} />
                </div>
              </div>
              <PureDockSurface
                channelId={dockSnap.channel.channelId}
                api={sandboxDockApi}
                initialSnapshot={dockSnap}
                pollIntervalMs={30000}
                locale={resolvedLocale}
              />
            </>
          ) : null}
        </div>
      ) : (
        <div className="vw-stack-md">
          <SandboxWalkthroughBar
            copy={showcaseCopy.walkthrough}
            snapshot={snapshot}
            exercisedIds={exercisedIds}
            onTryItem={handleTryWalkthrough}
          />
          <SandboxMetricsStrip copy={showcaseCopy.metrics} metrics={snapshot?.metrics} />
          <div ref={tabsAnchorRef} aria-hidden="true" />
          <SectionTabs
            label={copy.tabsAria}
            selectedId={tab}
            onSelect={(id) => {
              setTab(id);
              if (id === "logs") markExercised("logs-chain");
            }}
            items={[
              { id: "moderation", label: copy.tabLabels.moderation },
              { id: "anatomy", label: copy.tabLabels.anatomy },
              { id: "overlay", label: copy.tabLabels.overlay },
              { id: "logs", label: copy.tabLabels.logs },
              { id: "ai", label: copy.tabLabels.ai },
              { id: "data", label: copy.tabLabels.data },
              { id: "governance", label: copy.tabLabels.governance },
              { id: "dock", label: copy.tabLabels.dock },
              { id: "subjects", label: copy.tabLabels.subjects },
            ]}
          >
            {tab === "moderation" ? (
              canModerate ? (
                <div className="vw-stack-md">
                  <ModerationWorkbench
                    channelId={dockSnap.channel.channelId}
                    api={sandboxModerationApi}
                    initialSnapshot={dockSnap}
                    pollIntervalMs={30000}
                    locale={resolvedLocale}
                  />
                  <Card tone="quiet">
                    <div className="vw-stack-sm">
                      <strong>{showcaseCopy.feed.heading}</strong>
                      {(snapshot?.recentEvents?.length ?? 0) === 0 ? (
                        <span className="vw-caption vw-muted">{showcaseCopy.feed.empty}</span>
                      ) : (
                        (snapshot?.recentEvents ?? []).slice(0, 8).map((ev) => (
                          <Card key={ev.eventId} tone="neutral">
                            <div className="vw-row-between">
                              <div className="vw-row-wrap">
                                <Badge tone={ev.classification === "BLOCK" ? "danger" : ev.classification === "PENDING_REVIEW" ? "warning" : "positive"}>
                                  {ev.classification === "ALLOW_MEANINGFUL"
                                    ? modCopy.classAllowScore
                                    : ev.classification === "ALLOW_NOISE"
                                      ? modCopy.classAllowNoScore
                                      : ev.classification === "BLOCK"
                                        ? modCopy.classBlock
                                        : ev.classification === "PENDING_REVIEW"
                                          ? modCopy.pendingBadge
                                          : ev.classification}
                                </Badge>
                                <Badge tone="accent">
                                  {showcaseCopy.feed.sourceLabels[ev.decisionSource] ?? ev.decisionSource}
                                </Badge>
                                <UntrustedText text={ev.text} />
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="quiet"
                                onClick={() => traceCorrelation(ev.correlationId)}
                              >
                                {showcaseCopy.feed.traceBtn}
                              </Button>
                            </div>
                          </Card>
                        ))
                      )}
                    </div>
                  </Card>
                </div>
              ) : (
                <div className="vw-panel-card">
                  <EmptyState
                    tone="warning"
                    title={copy.noModRoleTitle}
                    description={copy.noModRoleDesc}
                  />
                </div>
              )
            ) : tab === "anatomy" ? (
              <SandboxAnatomyPanel
                copy={showcaseCopy.anatomy}
                labels={showcaseCopy.labels}
                traceLabel={showcaseCopy.feed.traceBtn}
                onTrace={traceCorrelation}
                role={role}
                capabilities={capabilities}
                subjects={snapshot?.subjects ?? []}
                api={api}
                onSnapshot={applySnapshot}
                onExercised={markExercised}
              />
            ) : tab === "dock" ? (
              <PureDockSurface
                channelId={dockSnap.channel.channelId}
                api={sandboxDockApi}
                initialSnapshot={dockSnap}
                pollIntervalMs={30000}
                locale={resolvedLocale}
              />
            ) : tab === "overlay" ? (
              <SandboxOutputPanel
                copy={showcaseCopy.output}
                labels={showcaseCopy.labels}
                previewHeading={copy.tabs.overlay}
                role={role}
                capabilities={capabilities}
                outputState={snapshot?.outputState}
                approvedStage={snapshot?.approvedStage ?? []}
                fallbackStageState={sandboxStageState}
                locale={resolvedLocale}
                api={api}
                onSnapshot={applySnapshot}
                onExercised={markExercised}
              />
            ) : tab === "logs" ? (
              <LogViewerSurface
                key={selectedCorrelationId ?? "all"}
                channelIdParam={dockSnap.channel.channelId}
                fetchImpl={logsFetch}
                initialCorrelationId={selectedCorrelationId}
              />
            ) : tab === "ai" ? (
              <SandboxAiFaultsPanel
                copy={showcaseCopy.aiFaults}
                copyLabel={showcaseCopy.labels.copyLabel}
                role={role}
                capabilities={capabilities}
                faults={snapshot?.faults}
                inspection={snapshot?.lastAiInspection}
                api={api}
                onSnapshot={applySnapshot}
                onExercised={markExercised}
              />
            ) : tab === "data" ? (
              canPrivacy ? (
                <div className="vw-stack-md">
                  <Card tone="quiet">
                    <div className="vw-row-wrap">
                      <span className="vw-caption vw-muted">{showcaseCopy.labels.dataSubjectHint}</span>
                      {(snapshot?.subjects ?? []).map((s) => (
                        <Button
                          key={s.subjectKey}
                          type="button"
                          size="sm"
                          variant={dataQuickPick === s.subjectKey ? "primary" : "secondary"}
                          onClick={() => setDataQuickPick(s.subjectKey)}
                        >
                          {s.subjectKey}
                        </Button>
                      ))}
                    </div>
                  </Card>
                  <DataComplianceSurface
                    key={dataQuickPick || "empty"}
                    channelId={dockSnap.channel.channelId}
                    api={sandboxDataApi}
                    forceDataHandle={canPrivacy}
                    locale={resolvedLocale}
                    initialQuery={dataQuickPick}
                  />
                </div>
              ) : (
                <div className="vw-panel-card">
                  <EmptyState
                    tone="warning"
                    title={copy.dataRoleHintTitle}
                    description={copy.dataRoleHintDesc}
                    action={
                      <Button type="button" variant="primary" onClick={() => onSelectRole("DEMO_PRIVACY_AUDITOR")}>
                        {copy.dataRoleHintBtn}
                      </Button>
                    }
                  />
                </div>
              )
            ) : tab === "governance" ? (
              <SandboxGovernanceTab
                copy={showcaseCopy.governance}
                labels={showcaseCopy.labels}
                role={role}
                capabilities={capabilities}
                wordlistVersion={snapshot?.wordlistVersion ?? 1}
                api={api}
                onSnapshot={applySnapshot}
                onExercised={markExercised}
              />
            ) : (
              <div className="vw-stack-md">
                <section className="vw-panel-card">
                  <strong>{copy.subjectsHeading}</strong>
                  <TableShell
                    label={copy.subjectsTableLabel}
                    columns={[
                      { key: "subject", label: copy.colSubject },
                      { key: "score", label: copy.colScore },
                      { key: "gen", label: copy.colGen },
                      { key: "exception", label: copy.colException },
                    ]}
                    rows={(snapshot?.subjects ?? []).map((s) => ({
                      subject: <UntrustedText text={s.subjectKey} />,
                      score: s.currentScore,
                      gen: s.processingGeneration,
                      exception: s.hasException ? copy.exceptionActive : copy.exceptionNormal,
                    }))}
                    emptyState={<EmptyState title={copy.emptySubjects} />}
                  />
                </section>
              </div>
            )}
          </SectionTabs>
        </div>
      )}
    </main>
  );
}

type SandboxErrorKey = keyof (typeof SANDBOX_COPY)["en"]["errors"];

export function SandboxPage({ api }: { readonly api?: SandboxApi }) {
  const client = useMemo(() => api ?? createSandboxApi(), [api]);
  const [role, setRole] = useState<DemoRole>("DEMO_STREAMER");
  const [capabilities, setCapabilities] = useState<readonly string[]>([
    "sandbox.scenario",
    "review.decide",
    "stage.read",
  ]);
  const [snapshot, setSnapshot] = useState<SandboxSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<SandboxErrorKey | null>(null);

  const initialFeed = useMemo(() => createInitialSimulatedFeed(), []);
  const [simulatedChats, setSimulatedChats] = useState<readonly SimulatedChatEntry[]>(
    () => initialFeed.chats,
  );
  const [simulatedScs, setSimulatedScs] = useState<readonly SimulatedScEntry[]>(
    () => initialFeed.scs,
  );
  const [streamRunning, setStreamRunning] = useState(true);
  const [chatIntervalMs, setChatIntervalMs] = useState(DEFAULT_CHAT_INTERVAL_MS);
  const [scIntervalMs, setScIntervalMs] = useState(DEFAULT_SC_INTERVAL_MS);
  const [nextScInSec, setNextScInSec] = useState(() => Math.ceil(DEFAULT_SC_INTERVAL_MS / 1000));
  const [streamStats, setStreamStats] = useState(() => ({
    chatCount: initialFeed.chats.length,
    scCount: initialFeed.scs.length,
  }));

  const chatSeqRef = useRef(initialFeed.nextChatSeq);
  const scSeqRef = useRef(initialFeed.nextScSeq);
  const nextScAtRef = useRef(0);
  const tickInFlightRef = useRef(false);
  const capabilitiesRef = useRef<readonly string[]>(capabilities);
  capabilitiesRef.current = capabilities;
  const offlineRef = useRef(true);

  const pushBackendTick = useCallback(
    async (kind: "chat" | "sc", nowMs: number, intervalMs: number) => {
      const localFallback = () => {
        if (kind === "sc") {
          const seq = scSeqRef.current;
          scSeqRef.current += 1;
          const entry = nextSimulatedSuperChat(seq, nowMs);
          setSimulatedScs((prev) => appendBounded(prev, entry, MAX_SIMULATED_SCS));
          setStreamStats((prev) => ({ ...prev, scCount: prev.scCount + 1 }));
          nextScAtRef.current = nowMs + intervalMs;
          setNextScInSec(Math.max(1, Math.ceil(intervalMs / 1000)));
        } else {
          const seq = chatSeqRef.current;
          chatSeqRef.current += 1;
          const entry = nextSimulatedChat(seq, nowMs);
          setSimulatedChats((prev) => appendBounded(prev, entry, MAX_SIMULATED_CHATS));
          setStreamStats((prev) => ({ ...prev, chatCount: prev.chatCount + 1 }));
        }
      };

      if (offlineRef.current || tickInFlightRef.current || !capabilitiesRef.current.includes("sandbox.scenario")) {
        localFallback();
        return;
      }
      tickInFlightRef.current = true;
      try {
        const res = await client.ingestStreamTick(role, kind);
        setSnapshot(res.snapshot);
        if (kind === "sc") {
          setStreamStats((prev) => ({ ...prev, scCount: prev.scCount + 1 }));
          nextScAtRef.current = nowMs + intervalMs;
          setNextScInSec(Math.max(1, Math.ceil(intervalMs / 1000)));
        } else {
          setStreamStats((prev) => ({ ...prev, chatCount: prev.chatCount + 1 }));
        }
      } catch {
        localFallback();
      } finally {
        tickInFlightRef.current = false;
      }
    },
    [client, role],
  );

  const pushNextSc = useCallback(
    (nowMs: number, intervalMs: number) => {
      void pushBackendTick("sc", nowMs, intervalMs);
    },
    [pushBackendTick],
  );

  useEffect(() => {
    if (!streamRunning) {
      return;
    }
    const timer = window.setInterval(() => {
      void pushBackendTick("chat", Date.now(), scIntervalMs);
    }, chatIntervalMs);
    return () => window.clearInterval(timer);
  }, [streamRunning, chatIntervalMs, scIntervalMs, pushBackendTick]);

  useEffect(() => {
    if (!streamRunning) {
      return;
    }
    if (nextScAtRef.current <= Date.now()) {
      const nowMs = Date.now();
      nextScAtRef.current = nowMs + scIntervalMs;
      setNextScInSec(Math.max(1, Math.ceil(scIntervalMs / 1000)));
    }
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      const remainingMs = nextScAtRef.current - nowMs;
      if (remainingMs <= 80) {
        pushNextSc(nowMs, scIntervalMs);
        return;
      }
      setNextScInSec(Math.max(1, Math.ceil(remainingMs / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [streamRunning, scIntervalMs, pushNextSc]);

  const loadState = useCallback(
    async (targetRole: DemoRole) => {
      setLoading(true);
      try {
        const next = await client.getState(targetRole);
        offlineRef.current = false;
        setRole(next.role);
        setCapabilities(next.capabilities);
        setSnapshot(next.snapshot);
        setErrorKey(null);
      } catch {
        offlineRef.current = true;
        setErrorKey("connect");
      } finally {
        setLoading(false);
      }
    },
    [client],
  );

  useEffect(() => {
    void loadState("DEMO_STREAMER");
  }, [loadState]);

  const handleSelectRole = async (nextRole: DemoRole) => {
    await loadState(nextRole);
  };

  const handleTriggerScenario = async (scenario: ScenarioId) => {
    setLoading(true);
    try {
      const nextSnap = await client.runScenario(role, scenario);
      setSnapshot(nextSnap);
      setErrorKey(null);
    } catch {
      setErrorKey("scenario");
    } finally {
      setLoading(false);
    }
  };

  const handleDecideReview = async (taskId: string, classification: "ALLOW" | "BLOCK") => {
    setLoading(true);
    try {
      const nextSnap = await client.decideReview(role, taskId, classification);
      setSnapshot(nextSnap);
      setErrorKey(null);
    } catch {
      setErrorKey("decide");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setLoading(true);
    try {
      const nextSnap = await client.reset(role);
      setSnapshot(nextSnap);
      const resetFeed = createInitialSimulatedFeed();
      chatSeqRef.current = resetFeed.nextChatSeq;
      scSeqRef.current = resetFeed.nextScSeq;
      nextScAtRef.current = Date.now() + scIntervalMs;
      setSimulatedChats(resetFeed.chats);
      setSimulatedScs(resetFeed.scs);
      setStreamStats({
        chatCount: resetFeed.chats.length,
        scCount: resetFeed.scs.length,
      });
      setNextScInSec(Math.max(1, Math.ceil(scIntervalMs / 1000)));
      setErrorKey(null);
    } catch {
      setErrorKey("reset");
    } finally {
      setLoading(false);
    }
  };

  return (
    <VoxWardShell
      activeNavId="sandbox"
      standaloneMode
      showChannelSelector={false}
      topBanner={(locale) => {
        const c = pickLocale(SANDBOX_COPY, locale);
        return (
          <EnvironmentBanner
            label={c.bannerLabel}
            state={{ state: "local_only", label: c.bannerStateLabel }}
            tone="warning"
            locale={locale}
          />
        );
      }}
      pageTitle={(locale) => pickLocale(SANDBOX_COPY, locale).pageTitle}
      pageDescription={(locale) => pickLocale(SANDBOX_COPY, locale).pageDescription}
    >
      <SandboxShellBody
        role={role}
        capabilities={capabilities}
        snapshot={snapshot}
        loading={loading}
        errorKey={errorKey}
        api={client}
        onSnapshotUpdate={setSnapshot}
        simulatedChats={simulatedChats}
        simulatedScs={simulatedScs}
        streamRunning={streamRunning}
        chatIntervalMs={chatIntervalMs}
        scIntervalMs={scIntervalMs}
        nextScInSec={nextScInSec}
        streamStats={streamStats}
        onSelectRole={(r) => void handleSelectRole(r)}
        onTriggerScenario={(s) => void handleTriggerScenario(s)}
        onDecideReview={(id, cls) => void handleDecideReview(id, cls)}
        onReset={() => void handleReset()}
        onToggleStream={() => setStreamRunning((prev) => !prev)}
        onChatIntervalChange={(ms) => setChatIntervalMs(ms)}
        onScIntervalChange={(ms) => {
          setScIntervalMs(ms);
          nextScAtRef.current = Date.now() + ms;
          setNextScInSec(Math.max(1, Math.ceil(ms / 1000)));
        }}
        onPushScNow={() => pushNextSc(Date.now(), scIntervalMs)}
      />
    </VoxWardShell>
  );
}

function SandboxShellBody({
  errorKey,
  ...rest
}: Omit<SandboxViewProps, "error" | "locale"> & { readonly errorKey: SandboxErrorKey | null }) {
  const { locale } = useVoxWardShell();
  const error = errorKey === null ? null : pickLocale(SANDBOX_COPY, locale).errors[errorKey];
  return <SandboxView {...rest} error={error} showInlineBanner={false} locale={locale} />;
}
