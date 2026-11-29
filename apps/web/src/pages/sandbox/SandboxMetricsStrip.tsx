import { StatCard } from "@tcrn/ui-react/approved";
import type { SandboxShowcaseCopy } from "../../i18n/sandbox-showcase";
import type { SandboxMetricsView } from "./api";

export interface SandboxMetricsStripProps {
  readonly copy: SandboxShowcaseCopy["metrics"];
  readonly metrics: SandboxMetricsView | undefined;
}

export function SandboxMetricsStrip({ copy, metrics }: SandboxMetricsStripProps) {
  const m = metrics ?? {
    totalEvents: 0,
    fastPassNoiseCount: 0,
    fastPassScoreCount: 0,
    baseRuleBlockCount: 0,
    aiEscalatedCount: 0,
    aiDegradedCount: 0,
    manualDecidedCount: 0,
    deliveredCount: 0,
    retractedCount: 0,
    avgLatencyMs: 0,
  };

  return (
    <div className="vw-grid-4">
      <StatCard
        label={copy.totalLabel}
        value={String(m.totalEvents)}
        note={copy.subTotal(m.avgLatencyMs)}
        tone="neutral"
      />
      <StatCard
        label={copy.fastPassLabel}
        value={String(m.fastPassNoiseCount + m.fastPassScoreCount)}
        note={copy.subFastPass(m.fastPassNoiseCount, m.fastPassScoreCount, m.baseRuleBlockCount)}
        tone="positive"
      />
      <StatCard
        label={copy.aiLabel}
        value={String(m.aiEscalatedCount)}
        note={copy.subAi(m.aiDegradedCount, m.manualDecidedCount)}
        tone={m.aiDegradedCount > 0 ? "warning" : "accent"}
      />
      <StatCard
        label={copy.outputLabel}
        value={String(m.deliveredCount)}
        note={copy.subOutput(m.retractedCount)}
        tone={m.retractedCount > 0 ? "warning" : "neutral"}
      />
    </div>
  );
}
