"use client";

import { useEffect, useState } from "react";

import type { Step } from "@/lib/types";

const LABELS: Record<string, string> = {
  plan: "Plan",
  graph: "Graph",
  search: "Search",
  live: "arXiv",
  check: "Check",
  rewrite: "Retry",
  answer: "Answer",
  subgraph: "Graph view",
};

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** A live clock for the step that is still running. */
function Elapsed({ from }: { from: number }) {
  const [now, setNow] = useState(from);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="ml-2 text-xs tabular-nums text-muted">{seconds(now - from)}</span>;
}

/** The agent's timeline: finished steps with a check and the time they finished, then the running one. */
export default function AgentSteps({
  steps,
  running,
  startedAt,
}: {
  steps: Step[];
  running: boolean;
  startedAt?: number;
}) {
  if (!steps.length && !running) return null;
  return (
    <ol className="space-y-2.5 border-l border-border pl-5" aria-label="Agent steps">
      {steps.map((s, i) => (
        <li key={i} className="pw-rise relative text-sm">
          <span
            aria-hidden
            className="absolute -left-[29px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-on-accent"
          >
            ✓
          </span>
          <span className="mr-2 font-medium">{LABELS[s.node] ?? s.node}</span>
          <span className="text-muted">{s.message}</span>
          {s.ms !== undefined && <span className="ml-2 text-xs tabular-nums text-muted">{seconds(s.ms)}</span>}
        </li>
      ))}
      {running && (
        <li className="pw-rise relative text-sm" aria-live="polite">
          <span
            aria-hidden
            className="pw-breathe absolute -left-[29px] top-0.5 h-4 w-4 rounded-full border-2 border-accent bg-surface"
          />
          <span className="mr-2 font-medium">{steps.length ? "Working" : "Starting"}…</span>
          <span aria-hidden className="pw-shimmer inline-block h-2 w-20 align-middle" />
          {startedAt !== undefined && <Elapsed from={startedAt} />}
        </li>
      )}
    </ol>
  );
}
