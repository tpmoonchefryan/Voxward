import { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InlineAlert,
  Select,
  Switch,
  TableShell,
  Textarea,
} from "@tcrn/ui-react/approved";
import { UntrustedText } from "../../components/untrusted-text/UntrustedText";
import type { SandboxShowcaseCopy } from "../../i18n/sandbox-showcase";
import type {
  CsvPreviewResponse,
  DemoRole,
  RbacEffectiveRow,
  RbacRoleInput,
  SandboxApi,
  SandboxSnapshot,
  SandboxWordlistState,
} from "./api";

export interface SandboxGovernanceTabProps {
  readonly copy: SandboxShowcaseCopy["governance"];
  readonly labels: SandboxShowcaseCopy["labels"];
  readonly role: DemoRole;
  readonly capabilities: readonly string[];
  readonly wordlistVersion: number;
  readonly api?: SandboxApi;
  readonly onSnapshot: (snap: SandboxSnapshot) => void;
  readonly onExercised?: (id: string) => void;
}

const DEFAULT_CSV_SAMPLE = [
  "term,category,matchKind,language,action",
  '"toxic, bait phrase",abuse,CONTAINS,en,BLOCK',
  "jiaweixin,spam,PHONETIC,en,REVIEW",
  "badterm,spam,BOGUS_KIND,en,BLOCK",
].join("\n");

const PRESET_RBAC_ROLES: readonly RbacRoleInput[] = [
  {
    id: "role-moderator-grant",
    name: "Moderator Grant",
    permissions: {
      "queue.read": "GRANT",
      "review.decide": "GRANT",
      "list.edit": "GRANT",
      "data.handle": "NOT_SET",
    },
  },
  {
    id: "role-auditor-deny",
    name: "Auditor Explicit Deny",
    permissions: {
      "review.decide": "DENY",
      "subject.evidence": "GRANT",
      "data.handle": "GRANT",
    },
  },
  {
    id: "role-helper-sparse",
    name: "Helper Not-Set",
    permissions: {
      "logs.view": "GRANT",
    },
  },
];

export function SandboxGovernanceTab({
  copy,
  labels,
  role,
  capabilities,
  wordlistVersion,
  api,
  onSnapshot,
  onExercised,
}: SandboxGovernanceTabProps) {
  const canMutate =
    capabilities.includes("review.decide") || capabilities.includes("sandbox.scenario");
  const canRead = capabilities.includes("sandbox.read") && role !== "DEMO_STAGE_VIEWER";

  const [wordlist, setWordlist] = useState<SandboxWordlistState | null>(null);
  const [targetVersion, setTargetVersion] = useState(String(wordlistVersion));
  const [delimiter, setDelimiter] = useState<"," | ";" | "\t">(",");
  const [csvText, setCsvText] = useState(DEFAULT_CSV_SAMPLE);
  const [csvResult, setCsvResult] = useState<CsvPreviewResponse | null>(null);
  const [enabledRoleIds, setEnabledRoleIds] = useState<string[]>([
    "role-moderator-grant",
    "role-auditor-deny",
  ]);
  const [rbacRows, setRbacRows] = useState<readonly RbacEffectiveRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadWordlist = useCallback(async () => {
    if (!api || !canRead) return;
    try {
      const state = await api.getWordlist(role);
      setWordlist(state);
      setTargetVersion(String(state.versions[0]?.version ?? state.ruleVersion));
    } catch {
      // Ignore if role cannot read wordlist
    }
  }, [api, canRead, role]);

  useEffect(() => {
    void loadWordlist();
  }, [loadWordlist, wordlistVersion]);

  async function handleRollback() {
    if (!api || !canMutate) return;
    const versionNum = Number.parseInt(targetVersion, 10);
    if (!Number.isFinite(versionNum)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.rollbackWordlist(role, versionNum);
      onSnapshot(res.snapshot);
      setNotice(copy.rolledBackNotice(res.ruleVersion));
      onExercised?.("candidates");
      await loadWordlist();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCsv(commit: boolean) {
    if (!api) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.previewCsv(role, {
        csvText,
        delimiter,
        listKind: "BLACKLIST",
        defaultCategoryCode: "TOXICITY",
        commit,
      });
      setCsvResult(res);
      if (res.snapshot) {
        onSnapshot(res.snapshot);
      }
      onExercised?.("csv-rbac");
      if (commit) await loadWordlist();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRbacEval() {
    if (!api) return;
    setBusy(true);
    setError(null);
    try {
      const selected = PRESET_RBAC_ROLES.filter((r) => enabledRoleIds.includes(r.id));
      const rows = await api.previewRbac(role, selected);
      setRbacRows(rows);
      onExercised?.("csv-rbac");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vw-stack-md">
      {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
      {notice ? <InlineAlert tone="positive">{notice}</InlineAlert> : null}

      <Card tone="neutral">
        <div className="vw-stack-sm">
          <div className="vw-row-between">
            <strong>{copy.snapshotHeading}</strong>
            <Badge tone="accent">
              {copy.currentVersionLabel(wordlist?.ruleVersion ?? wordlistVersion)}
            </Badge>
          </div>
          <div className="vw-row-wrap">
            <div className="vw-field-col--compact">
              <Select
                id="sbx-wl-version"
                aria-label={copy.snapshotHeading}
                value={targetVersion}
                options={
                  wordlist?.versions.map((v) => ({
                    value: String(v.version),
                    label: labels.versionOption(v.version, v.entries.length),
                  })) ?? [{ value: String(wordlistVersion), label: `v${wordlistVersion}` }]
                }
                onChange={(e) => setTargetVersion(e.currentTarget.value)}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={
                busy ||
                !api ||
                !canMutate ||
                targetVersion === String(wordlist?.ruleVersion ?? wordlistVersion)
              }
              onClick={() => void handleRollback()}
            >
              {copy.rollbackBtn}
            </Button>
          </div>
        </div>
      </Card>

      <Card tone="neutral">
        <div className="vw-stack-md">
          <strong>{copy.csvHeading}</strong>
          <div className="vw-row-wrap">
            <div className="vw-field-col--compact">
              <label htmlFor="sbx-csv-delim" className="vw-caption">
                {copy.delimiterLabel}
              </label>
              <Select
                id="sbx-csv-delim"
                aria-label={copy.delimiterLabel}
                value={delimiter}
                options={[
                  { value: ",", label: labels.delimiterComma },
                  { value: ";", label: labels.delimiterSemicolon },
                  { value: "\t", label: labels.delimiterTab },
                ]}
                onChange={(e) => setDelimiter(e.currentTarget.value as "," | ";" | "\t")}
              />
            </div>
          </div>

          <div className="vw-field-col--wide">
            <label htmlFor="sbx-csv-text" className="vw-caption">
              {copy.csvLabel}
            </label>
            <Textarea
              id="sbx-csv-text"
              aria-label={copy.csvLabel}
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.currentTarget.value)}
            />
          </div>

          <div className="vw-row-wrap">
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !api}
              onClick={() => void handleCsv(false)}
            >
              {copy.csvPreviewBtn}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={busy || !api || !canMutate}
              onClick={() => void handleCsv(true)}
            >
              {copy.csvImportBtn}
            </Button>
            {csvResult ? (
              <Badge tone={csvResult.errors.length > 0 ? "warning" : "positive"}>
                {copy.csvResultSummary(csvResult.rows.length, csvResult.errors.length)}
              </Badge>
            ) : null}
          </div>

          {csvResult ? (
            <div className="vw-grid-2">
              <TableShell
                label={labels.csvRowsLabel}
                columns={[
                  { key: "line", label: labels.csvColLine },
                  { key: "term", label: labels.csvColTerm },
                  { key: "kind", label: labels.csvColMatch },
                ]}
                rows={csvResult.rows.map((r) => ({
                  line: String(r.line),
                  term: <UntrustedText text={r.term} />,
                  kind: `${r.matchKind} (${r.language})`,
                }))}
                emptyState={<EmptyState title={labels.csvRowsLabel} description={labels.csvNoRows} />}
              />
              <TableShell
                label={labels.csvErrorsLabel}
                columns={[
                  { key: "line", label: labels.csvColLine },
                  { key: "code", label: labels.csvColCode },
                  { key: "message", label: labels.csvColDetail },
                ]}
                rows={csvResult.errors.map((e) => ({
                  line: String(e.line),
                  code: <Badge tone="danger">{e.code}</Badge>,
                  message: <UntrustedText text={e.message} />,
                }))}
                emptyState={<EmptyState title={labels.csvErrorsLabel} description={labels.csvNoErrors} />}
              />
            </div>
          ) : null}
        </div>
      </Card>

      <Card tone="neutral">
        <div className="vw-stack-md">
          <div className="vw-stack-sm">
            <strong>{copy.rbacHeading}</strong>
            <span className="vw-caption vw-muted">{copy.rbacDesc}</span>
          </div>

          <div className="vw-row-wrap">
            <span className="vw-caption vw-muted">{copy.rbacRolesLabel}</span>
            {PRESET_RBAC_ROLES.map((preset) => {
              const checked = enabledRoleIds.includes(preset.id);
              return (
                <Switch
                  key={preset.id}
                  label={labels.rbacRoleNames[preset.id as keyof typeof labels.rbacRoleNames] ?? preset.name}
                  checked={checked}
                  onChange={(e) => {
                    const nextChecked = e.currentTarget.checked;
                    setEnabledRoleIds((prev) =>
                      nextChecked
                        ? [...prev.filter((id) => id !== preset.id), preset.id]
                        : prev.filter((id) => id !== preset.id),
                    );
                  }}
                />
              );
            })}
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !api}
              onClick={() => void handleRbacEval()}
            >
              {copy.rbacEvalBtn}
            </Button>
          </div>

          {rbacRows.length > 0 ? (
            <TableShell
              label={copy.rbacHeading}
              columns={[
                { key: "cap", label: copy.rbacColCap },
                { key: "effect", label: copy.rbacColEffect },
                { key: "rule", label: copy.rbacColRule },
                { key: "sources", label: copy.rbacColSources },
              ]}
              rows={rbacRows.map((row) => ({
                cap: <span className="vw-mono">{row.capability}</span>,
                effect: (
                  <Badge tone={row.effect === "ALLOW" ? "positive" : "danger"}>{row.effect}</Badge>
                ),
                rule: row.decidedBy,
                sources: row.sourceRoleIds.join(", ") || "—",
              }))}
            />
          ) : null}
        </div>
      </Card>
    </div>
  );
}
