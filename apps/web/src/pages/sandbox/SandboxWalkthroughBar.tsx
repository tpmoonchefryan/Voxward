import { useState } from "react";
import { Badge, Button, Card, CollapsibleRegion } from "@tcrn/ui-react/approved";
import type { SandboxShowcaseCopy } from "../../i18n/sandbox-showcase";
import type { SandboxSnapshot } from "./api";

export interface SandboxWalkthroughBarProps {
  readonly copy: SandboxShowcaseCopy["walkthrough"];
  readonly snapshot: SandboxSnapshot | null;
  readonly exercisedIds: ReadonlySet<string>;
  readonly onTryItem: (itemId: string) => void;
}

function isItemDone(
  id: string,
  snapshot: SandboxSnapshot | null,
  exercisedIds: ReadonlySet<string>,
): boolean {
  if (exercisedIds.has(id)) return true;
  if (!snapshot) return false;
  switch (id) {
    case "fast-pass":
      return (
        (snapshot.metrics?.fastPassNoiseCount ?? 0) +
          (snapshot.metrics?.fastPassScoreCount ?? 0) >
        0
      );
    case "multi-rules":
      return (snapshot.recentEvents ?? []).some((ev) => ev.matchedRuleIds.length > 0);
    case "ai-privacy":
      return Boolean(snapshot.lastAiInspection);
    case "ai-fault":
      return (
        snapshot.faults?.aiMode !== "normal" ||
        (snapshot.metrics?.aiDegradedCount ?? 0) > 0
      );
    case "candidates":
      return (
        (snapshot.wordlistVersion ?? 1) > 1 ||
        (snapshot.candidateCards ?? []).some((c) => c.status === "CONFIRMED")
      );
    case "logs-chain":
      // Marked only when the visitor opens the trace viewer (Trace Chain button or the logs tab).
      return false;
    case "privacy-2phase":
      return snapshot.dataRequests.some((r) => r.executionState === "EXECUTED");
    case "output-ws":
      // Requires an explicit grant revoke / rotate / retract action in the output tab.
      return false;
    default:
      return false;
  }
}

export function SandboxWalkthroughBar({
  copy,
  snapshot,
  exercisedIds,
  onTryItem,
}: SandboxWalkthroughBarProps) {
  const [expanded, setExpanded] = useState(true);
  const doneCount = copy.items.filter((item) => isItemDone(item.id, snapshot, exercisedIds)).length;

  return (
    <Card tone="quiet">
      <div className="vw-stack-sm">
        <div className="vw-row-between">
          <div className="vw-row-wrap">
            <strong>{copy.title}</strong>
            <Badge tone={doneCount === copy.items.length ? "positive" : "accent"}>
              {copy.subtitle(doneCount, copy.items.length)}
            </Badge>
          </div>
          <Button
            type="button"
            variant="quiet"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? copy.toggleHide : copy.toggleShow}
          </Button>
        </div>
        <CollapsibleRegion expanded={expanded}>
          <div className="vw-grid-2">
            {copy.items.map((item) => {
              const done = isItemDone(item.id, snapshot, exercisedIds);
              return (
                <Card key={item.id} tone="neutral">
                  <div className="vw-row-between">
                    <div className="vw-stack-sm">
                      <div className="vw-row-wrap">
                        <strong>{item.title}</strong>
                        <Badge tone={done ? "positive" : "neutral"}>
                          {done ? copy.doneBadge : copy.pendingBadge}
                        </Badge>
                      </div>
                      <span className="vw-caption vw-muted">{item.desc}</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => onTryItem(item.id)}
                    >
                      {copy.tryBtn}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </CollapsibleRegion>
      </div>
    </Card>
  );
}
