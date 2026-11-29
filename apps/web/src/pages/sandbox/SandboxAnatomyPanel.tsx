import { useState } from "react";
import type { IdentityKind } from "@voxward/contracts";
import {
  Badge,
  Button,
  Card,
  Divider,
  InlineAlert,
  KeyValueList,
  Select,
  Switch,
  Textarea,
} from "@tcrn/ui-react/approved";
import { UntrustedText } from "../../components/untrusted-text/UntrustedText";
import type { SandboxShowcaseCopy } from "../../i18n/sandbox-showcase";
import type {
  DemoRole,
  MessageAnatomyResult,
  SandboxApi,
  SandboxSnapshot,
  SandboxSubjectView,
} from "./api";

export interface SandboxAnatomyPanelProps {
  readonly copy: SandboxShowcaseCopy["anatomy"];
  readonly labels: SandboxShowcaseCopy["labels"];
  readonly traceLabel?: string;
  readonly onTrace?: (correlationId: string) => void;
  readonly role: DemoRole;
  readonly capabilities: readonly string[];
  readonly subjects: readonly SandboxSubjectView[];
  readonly api?: SandboxApi;
  readonly onSnapshot: (snap: SandboxSnapshot) => void;
  readonly onExercised?: (id: string) => void;
}

const IDENTITY_KINDS: readonly IdentityKind[] = [
  "UNKNOWN",
  "VERIFIED_ACCOUNT",
  "PAID_MEMBER",
  "MODERATOR",
  "CHANNEL_OWNER",
];

const LANGUAGE_VALUES = [
  { value: "en", key: "en" },
  { value: "ja", key: "ja" },
  { value: "zh-Hans", key: "zh" },
  { value: "ko", key: "ko" },
  { value: "fr", key: "fr" },
] as const;

export function SandboxAnatomyPanel({
  copy,
  labels,
  traceLabel,
  onTrace,
  role,
  capabilities,
  subjects,
  api,
  onSnapshot,
  onExercised,
}: SandboxAnatomyPanelProps) {
  const canRead = capabilities.includes("sandbox.read") && role !== "DEMO_STAGE_VIEWER";
  const canMutate =
    capabilities.includes("review.decide") || capabilities.includes("sandbox.scenario");

  const viewerOptions =
    subjects.length > 0
      ? subjects.map((s) => ({
          value: s.subjectKey,
          label: labels.viewerOption(s.subjectKey, s.currentScore, s.identityKind ?? null),
        }))
      : [
          { value: "demo-viewer-alice", label: "demo-viewer-alice" },
          { value: "demo-viewer-bob", label: "demo-viewer-bob" },
          { value: "demo-viewer-carol", label: "demo-viewer-carol" },
        ];

  const [subjectKey, setSubjectKey] = useState(viewerOptions[0]?.value ?? "demo-viewer-alice");
  const [language, setLanguage] = useState("en");
  const [text, setText] = useState(copy.presets[0]?.text ?? "8888888");
  const [isPaid, setIsPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [committedId, setCommittedId] = useState<string | null>(null);
  const languageOptions = LANGUAGE_VALUES.map((l) => ({ value: l.value, label: labels.languageOptions[l.key] }));
  const [result, setResult] = useState<MessageAnatomyResult | null>(null);

  async function runInspect(commit: boolean) {
    if (!api || !canRead) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setCommittedId(null);
    try {
      const res = await api.inspectAnatomy(role, {
        subjectKey,
        text,
        language,
        isPaid,
        amountDisplay: isPaid ? "$5.00" : null,
        commit,
      });
      setResult(res.anatomy);
      onSnapshot(res.snapshot);
      onExercised?.("anatomy");
      if (res.anatomy.hits.length > 0) onExercised?.("multi-rules");
      if (res.anatomy.noiseClass === "NOISE" || res.anatomy.truthTablePlan.verdictSource === "TRUST_THRESHOLD") {
        onExercised?.("fast-pass");
      }
      if (commit && res.anatomy.committedCorrelationId) {
        setNotice(copy.committedNotice(res.anatomy.committedCorrelationId));
        setCommittedId(res.anatomy.committedCorrelationId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(kind: IdentityKind) {
    if (!api || !canMutate) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.transitionIdentity(role, subjectKey, kind);
      onSnapshot(res.snapshot);
      onExercised?.("anatomy");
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
            <span className="vw-caption vw-muted">{copy.presetsLabel}</span>
            {copy.presets.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setText(preset.text);
                  setLanguage(preset.language);
                  setIsPaid(Boolean(preset.isPaid));
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <div className="vw-row-wrap">
            <div className="vw-field-col">
              <label htmlFor="sbx-anatomy-viewer" className="vw-caption">
                {copy.viewerLabel}
              </label>
              <Select
                id="sbx-anatomy-viewer"
                aria-label={copy.viewerLabel}
                value={subjectKey}
                options={viewerOptions}
                onChange={(e) => setSubjectKey(e.currentTarget.value)}
              />
            </div>
            <div className="vw-field-col--compact">
              <label htmlFor="sbx-anatomy-lang" className="vw-caption">
                {copy.languageLabel}
              </label>
              <Select
                id="sbx-anatomy-lang"
                aria-label={copy.languageLabel}
                value={language}
                options={languageOptions}
                onChange={(e) => setLanguage(e.currentTarget.value)}
              />
            </div>
            <Switch
              label={copy.paidCheckLabel}
              checked={isPaid}
              onChange={(e) => setIsPaid(e.currentTarget.checked)}
            />
          </div>

          <div className="vw-field-col--wide">
            <label htmlFor="sbx-anatomy-text" className="vw-caption">
              {copy.textLabel}
            </label>
            <Textarea
              id="sbx-anatomy-text"
              aria-label={copy.textLabel}
              rows={2}
              value={text}
              placeholder={copy.textPlaceholder}
              onChange={(e) => setText(e.currentTarget.value)}
            />
          </div>

          <div className="vw-row-wrap">
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !api || !canRead || text.trim() === ""}
              onClick={() => void runInspect(false)}
            >
              {copy.inspectBtn}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={busy || !api || !canMutate || text.trim() === ""}
              onClick={() => void runInspect(true)}
            >
              {copy.commitBtn}
            </Button>
          </div>

          {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
          {notice ? (
            <InlineAlert tone="positive">
              <div className="vw-row-between">
                <span>{notice}</span>
                {committedId && onTrace && traceLabel ? (
                  <Button type="button" size="sm" variant="secondary" onClick={() => onTrace(committedId)}>
                    {traceLabel}
                  </Button>
                ) : null}
              </div>
            </InlineAlert>
          ) : null}
        </div>
      </Card>

      <Card tone="quiet">
        <div className="vw-stack-sm">
          <strong>{copy.identityHeading}</strong>
          <div className="vw-row-wrap">
            {IDENTITY_KINDS.map((kind) => (
              <Button
                key={kind}
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy || !api || !canMutate}
                onClick={() => void handleTransition(kind)}
              >
                {copy.identityBtnPrefix}: {kind}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {result ? (
        <Card tone="neutral">
          <div className="vw-stack-md">
            <KeyValueList
              items={[
                { key: "raw", label: copy.rawLabel, value: <UntrustedText text={result.rawText} /> },
                {
                  key: "normalized",
                  label: copy.normalizedLabel,
                  value: <UntrustedText text={result.normalizedText} />,
                },
                {
                  key: "reading",
                  label: copy.readingLabel,
                  value: <UntrustedText text={result.readingText} />,
                },
                {
                  key: "noise",
                  label: copy.noiseLabel,
                  value: <Badge tone={result.noiseClass === "NOISE" ? "positive" : "neutral"}>{result.noiseClass}</Badge>,
                },
                {
                  key: "route",
                  label: copy.routeLabel,
                  value: (
                    <Badge
                      tone={
                        result.baseRoute === "BLOCK"
                          ? "danger"
                          : result.baseRoute === "REVIEW"
                            ? "warning"
                            : "positive"
                      }
                    >
                      {result.baseRoute}
                    </Badge>
                  ),
                },
                {
                  key: "truth",
                  label: copy.truthPlanLabel,
                  value: `${result.truthTablePlan.kind} / ${result.truthTablePlan.reason}${
                    result.truthTablePlan.classification ? ` -> ${result.truthTablePlan.classification}` : ""
                  }`,
                },
              ]}
            />
            <Divider />
            <div className="vw-grid-2">
              <div className="vw-stack-sm">
                <strong>{copy.hitsHeading}</strong>
                {result.hits.length === 0 ? (
                  <span className="vw-caption vw-muted">{copy.noHits}</span>
                ) : (
                  result.hits.map((hit) => (
                    <Card key={hit.ruleId} tone="quiet">
                      <div className="vw-row-between">
                        <span>
                          {hit.groupId} ({hit.action.kind}
                          {hit.action.deduction !== undefined ? ` ${hit.action.deduction}` : ""})
                        </span>
                        <span className="vw-mono">
                          {hit.matchedSlices.map((s, idx) => (
                            <UntrustedText key={`${hit.ruleId}-${idx}`} text={s.text} />
                          ))}
                        </span>
                      </div>
                    </Card>
                  ))
                )}
              </div>
              <div className="vw-stack-sm">
                <strong>{copy.whitelistHeading}</strong>
                {result.whitelistMatches.length === 0 ? (
                  <span className="vw-caption vw-muted">{copy.noHits}</span>
                ) : (
                  result.whitelistMatches.map((hit) => (
                    <Card key={hit.ruleId} tone="quiet">
                      <div className="vw-row-between">
                        <span>{hit.groupId}</span>
                        <span className="vw-mono">
                          {hit.matchedSlices.map((s, idx) => (
                            <UntrustedText key={`${hit.ruleId}-w-${idx}`} text={s.text} />
                          ))}
                        </span>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
