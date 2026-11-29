import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InlineAlert,
  RawPayloadBox,
  Select,
} from "@tcrn/ui-react/approved";
import type { SandboxShowcaseCopy } from "../../i18n/sandbox-showcase";
import type {
  AiFaultMode,
  AiInspectionView,
  DemoRole,
  PlatformFaultMode,
  SandboxApi,
  SandboxFaultState,
  SandboxSnapshot,
} from "./api";

export interface SandboxAiFaultsPanelProps {
  readonly copy: SandboxShowcaseCopy["aiFaults"];
  readonly copyLabel?: string;
  readonly role: DemoRole;
  readonly capabilities: readonly string[];
  readonly faults: SandboxFaultState | undefined;
  readonly inspection: AiInspectionView | null | undefined;
  readonly api?: SandboxApi;
  readonly onSnapshot: (snap: SandboxSnapshot) => void;
  readonly onExercised?: (id: string) => void;
}

const AI_MODE_KEYS: readonly AiFaultMode[] = [
  "normal",
  "slow",
  "timeout",
  "invalid-json",
  "schema-mismatch",
  "refusal",
];

const PLATFORM_MODE_KEYS: readonly PlatformFaultMode[] = [
  "normal",
  "quota-warning",
  "stream-reconnecting",
];

function prettyJson(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export function SandboxAiFaultsPanel({
  copy,
  copyLabel,
  role,
  capabilities,
  faults,
  inspection,
  api,
  onSnapshot,
  onExercised,
}: SandboxAiFaultsPanelProps) {
  const canMutate =
    capabilities.includes("review.decide") || capabilities.includes("sandbox.scenario");
  const [aiMode, setAiMode] = useState<AiFaultMode>(faults?.aiMode ?? "normal");
  const [platformMode, setPlatformMode] = useState<PlatformFaultMode>(faults?.platformMode ?? "normal");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (faults) {
      setAiMode(faults.aiMode);
      setPlatformMode(faults.platformMode);
    }
  }, [faults]);

  async function applyFaults() {
    if (!api || !canMutate) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.setFaults(role, { aiMode, platformMode });
      onSnapshot(res.snapshot);
      if (aiMode !== "normal") onExercised?.("ai-fault");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function sendProbe(isPaid: boolean) {
    if (!api || !canMutate) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.ingestCustom(role, {
        subjectKey: "demo-viewer-alice",
        text: isPaid
          ? "Supa support from Tokyo! Enjoy the stream tonight!"
          : "Borderline ambiguous remark on stream tonight, please review",
        language: "en",
        isPaid,
        amountDisplay: isPaid ? "$20.00" : null,
      });
      onSnapshot(res.snapshot);
      onExercised?.("ai-privacy");
      if (res.snapshot.faults?.aiMode !== "normal" || (res.snapshot.metrics?.aiDegradedCount ?? 0) > 0) {
        onExercised?.("ai-fault");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vw-stack-md">
      <Card tone="neutral">
        <div className="vw-stack-md">
          <div className="vw-stack-sm">
            <strong>{copy.heading}</strong>
            <span className="vw-caption vw-muted">{copy.description}</span>
          </div>

          <div className="vw-row-wrap">
            <div className="vw-field-col--compact">
              <label htmlFor="sbx-ai-mode" className="vw-caption">
                {copy.aiModeLabel}
              </label>
              <Select
                id="sbx-ai-mode"
                aria-label={copy.aiModeLabel}
                value={aiMode}
                options={AI_MODE_KEYS.map((k) => ({ value: k, label: copy.aiModes[k] ?? k }))}
                onChange={(e) => setAiMode(e.currentTarget.value as AiFaultMode)}
              />
            </div>

            <div className="vw-field-col--compact">
              <label htmlFor="sbx-platform-mode" className="vw-caption">
                {copy.platformModeLabel}
              </label>
              <Select
                id="sbx-platform-mode"
                aria-label={copy.platformModeLabel}
                value={platformMode}
                options={PLATFORM_MODE_KEYS.map((k) => ({ value: k, label: copy.platformModes[k] ?? k }))}
                onChange={(e) => setPlatformMode(e.currentTarget.value as PlatformFaultMode)}
              />
            </div>
          </div>

          <div className="vw-row-wrap">
            <Button
              type="button"
              variant="primary"
              disabled={busy || !api || !canMutate}
              onClick={() => void applyFaults()}
            >
              {copy.applyBtn}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !api || !canMutate}
              onClick={() => void sendProbe(false)}
            >
              {copy.testAmbiguousBtn}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !api || !canMutate}
              onClick={() => void sendProbe(true)}
            >
              {copy.testScBtn}
            </Button>
          </div>

          {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
          {faults?.modelFault ? (
            <InlineAlert tone="warning">
              {faults.modelFault.code}: {faults.modelFault.message}
            </InlineAlert>
          ) : null}
          {faults?.platformFault ? (
            <InlineAlert tone="warning">
              {faults.platformFault.code}: {faults.platformFault.message}
            </InlineAlert>
          ) : null}
        </div>
      </Card>

      {inspection ? (
        <div className="vw-stack-md">
          <div className="vw-grid-2">
            <RawPayloadBox
              label={copy.localPrivateHeading}
              payload={JSON.stringify(inspection.redactedLocalOnly, null, 2)}
              copyable
              copyLabel={copyLabel}
            />
            <RawPayloadBox
              label={copy.outboundPayloadHeading}
              payload={JSON.stringify(inspection.outboundPromptPayload, null, 2)}
              copyable
              copyLabel={copyLabel}
            />
          </div>
          <Card tone="quiet">
            <div className="vw-stack-sm">
              <div className="vw-row-between">
                <strong>{copy.validationHeading}</strong>
                <Badge tone={inspection.validationOutcome.ok ? "positive" : "warning"}>
                  {inspection.validationOutcome.ok
                    ? copy.validPass
                    : `${copy.validFailDegraded} (${inspection.validationOutcome.errorCode ?? "ERR"})`}
                </Badge>
              </div>
              <RawPayloadBox
                label={copy.rawOutputHeading}
                payload={prettyJson(inspection.rawModelOutput)}
                copyable
                copyLabel={copyLabel}
              />
            </div>
          </Card>
        </div>
      ) : (
        <EmptyState title={copy.validationHeading} description={copy.noInspection} />
      )}
    </div>
  );
}
