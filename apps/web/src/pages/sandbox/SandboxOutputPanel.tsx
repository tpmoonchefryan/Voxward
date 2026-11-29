import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InlineAlert,
  RawPayloadBox,
  TableShell,
} from "@tcrn/ui-react/approved";
import type { VoxWardLocale } from "../../i18n";
import type { SandboxShowcaseCopy } from "../../i18n/sandbox-showcase";
import { StageView } from "../overlay/Stage";
import {
  buildOverlaySubprotocols,
  buildOverlayWsUrl,
  createInitialStageState,
  parseNativeFrameJson,
  pruneExpiredStageItems,
  reduceStageFrame,
  type StageState,
} from "../overlay/api";
import type {
  DemoRole,
  SandboxApi,
  SandboxApprovedStageItem,
  SandboxOutputStateView,
  SandboxSnapshot,
} from "./api";

export interface SandboxOutputPanelProps {
  readonly copy: SandboxShowcaseCopy["output"];
  readonly labels: SandboxShowcaseCopy["labels"];
  readonly previewHeading: string;
  readonly role: DemoRole;
  readonly capabilities: readonly string[];
  readonly outputState: SandboxOutputStateView | undefined;
  readonly approvedStage: readonly SandboxApprovedStageItem[];
  readonly fallbackStageState: StageState;
  readonly locale: VoxWardLocale;
  readonly api?: SandboxApi;
  readonly onSnapshot: (snap: SandboxSnapshot) => void;
  readonly onExercised?: (id: string) => void;
}

export function SandboxOutputPanel({
  copy,
  labels,
  previewHeading,
  role,
  capabilities,
  outputState,
  approvedStage,
  fallbackStageState,
  locale,
  api,
  onSnapshot,
  onExercised,
}: SandboxOutputPanelProps) {
  const canMutate =
    capabilities.includes("review.decide") || capabilities.includes("sandbox.scenario");
  const activeObsGrant = useMemo(
    () =>
      outputState?.grants.find((g) => g.outputKind === "OBS_OVERLAY" && g.status === "ACTIVE") ??
      null,
    [outputState],
  );

  const [wsState, setWsState] = useState<StageState>(() => createInitialStageState("idle"));
  const [wsConnected, setWsConnected] = useState(false);
  const [wsRevoked, setWsRevoked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      !api ||
      !activeObsGrant ||
      typeof window === "undefined" ||
      typeof WebSocket === "undefined" ||
      !window.location.host
    ) {
      setWsConnected(false);
      return;
    }

    let closedByEffect = false;
    setWsRevoked(false);
    const ws = new WebSocket(
      buildOverlayWsUrl(window.location),
      buildOverlaySubprotocols(activeObsGrant.credential),
    );

    ws.addEventListener("open", () => {
      if (!closedByEffect) setWsConnected(true);
    });

    ws.addEventListener("message", (event) => {
      if (closedByEffect || typeof event.data !== "string") return;
      const frame = parseNativeFrameJson(event.data);
      if (frame) {
        setWsState((prev) => reduceStageFrame(prev, frame, Date.now(), locale));
      }
    });

    ws.addEventListener("close", (event) => {
      if (closedByEffect) return;
      setWsConnected(false);
      if (event.code === 4403 || event.code === 4401) setWsRevoked(true);
    });

    ws.addEventListener("error", () => {
      if (!closedByEffect) setWsConnected(false);
    });

    const pruneTimer = window.setInterval(() => {
      setWsState((prev) => pruneExpiredStageItems(prev, Date.now()));
    }, 1000);

    return () => {
      closedByEffect = true;
      window.clearInterval(pruneTimer);
      try {
        ws.close(1000);
      } catch {
        // Ignore mock or already closed WS errors
      }
    };
  }, [api, activeObsGrant?.grantId, activeObsGrant?.credential, locale]);

  const revokedStageState = useMemo(() => createInitialStageState("revoked"), []);
  const effectiveStageState = wsRevoked
    ? revokedStageState
    : wsConnected && (wsState.activeDeliveries.length > 0 || wsState.activeWard !== null)
      ? wsState
      : fallbackStageState;

  const latestFrame = outputState?.recentFrames[0] ?? null;

  return (
    <div className="vw-stack-md">
      <div className="vw-panel-card">
        <div className="vw-row-between">
          <strong>{previewHeading}</strong>
          <div className="vw-row-wrap">
            <span className="vw-caption vw-muted">{copy.wsStatusLabel}</span>
            <Badge tone={wsRevoked ? "danger" : wsConnected ? "positive" : "neutral"}>
              {wsRevoked
                ? copy.wsRevoked
                : wsConnected
                  ? copy.wsConnected
                  : copy.wsDisconnected}
            </Badge>
          </div>
        </div>
        {wsRevoked ? <InlineAlert tone="danger">{labels.revokedStageNotice}</InlineAlert> : null}
        <div className="vw-obs-preview-frame" data-sandbox-obs-preview="">
          <StageView state={effectiveStageState} previewMode={!wsRevoked} locale={locale} />
        </div>
      </div>

      <Card tone="neutral">
        <div className="vw-stack-sm">
          <div className="vw-row-between">
            <strong>{copy.grantsHeading}</strong>
            <div className="vw-row-wrap">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy || !api || !canMutate}
                onClick={async () => {
                  if (!api) return;
                  setBusy(true);
                  setError(null);
                  try {
                    const snap = await api.rotateOutputGrant(role, "OBS_OVERLAY");
                    onSnapshot(snap);
                    onExercised?.("output-ws");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {copy.rotateBtn}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy || !api || !canMutate || approvedStage.length === 0}
                onClick={async () => {
                  if (!api || approvedStage.length === 0) return;
                  setBusy(true);
                  setError(null);
                  try {
                    const snap = await api.retractDelivery(role, approvedStage[0]!.eventId);
                    onSnapshot(snap);
                    onExercised?.("output-ws");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {copy.retractBtn}
              </Button>
            </div>
          </div>

          {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}

          <TableShell
            label={copy.grantsHeading}
            columns={[
              { key: "kind", label: labels.grantColKind },
              { key: "cred", label: labels.grantColCredential },
              { key: "status", label: labels.grantColStatus },
              { key: "action", label: labels.grantColAction, align: "end" },
            ]}
            rows={(outputState?.grants ?? []).map((grant) => ({
              kind: grant.outputKind,
              cred: <span className="vw-mono">{`${grant.credential.slice(0, 14)}…`}</span>,
              status: (
                <Badge tone={grant.status === "ACTIVE" ? "positive" : "danger"}>
                  {grant.status === "ACTIVE" ? copy.activeBadge : copy.revokedBadge}
                </Badge>
              ),
              action:
                grant.status === "ACTIVE" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="quiet"
                    disabled={busy || !api || !canMutate}
                    onClick={async () => {
                      if (!api) return;
                      setBusy(true);
                      setError(null);
                      try {
                        const snap = await api.revokeOutputGrant(role, grant.grantId);
                        onSnapshot(snap);
                        onExercised?.("output-ws");
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {copy.revokeBtn}
                  </Button>
                ) : (
                  <span className="vw-caption vw-muted">—</span>
                ),
            }))}
            emptyState={<EmptyState title={copy.grantsHeading} description={copy.noFrames} />}
          />
        </div>
      </Card>

      {latestFrame ? (
        <div className="vw-grid-2">
          <RawPayloadBox
            label={copy.nativeFrameHeading}
            payload={JSON.stringify(latestFrame.nativeFrame, null, 2)}
            copyable
            copyLabel={labels.copyLabel}
          />
          <RawPayloadBox
            label={copy.blivechatFrameHeading}
            payload={JSON.stringify(latestFrame.blivechatFrame, null, 2)}
            copyable
            copyLabel={labels.copyLabel}
          />
        </div>
      ) : (
        <EmptyState title={copy.nativeFrameHeading} description={copy.noFrames} />
      )}
    </div>
  );
}
