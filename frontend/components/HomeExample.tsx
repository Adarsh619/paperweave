"use client";

import { useInView } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import AgentSteps from "@/components/AgentSteps";
import Answer from "@/components/Answer";
import Citations from "@/components/Citations";
import GraphView, { GraphForming } from "@/components/GraphView";
import PaperPanel from "@/components/PaperPanel";
import { askHref, finishedAnswer, findExample } from "@/lib/examples";
import type { Citation } from "@/lib/types";
import { useSmoothText } from "@/lib/useSmoothText";

const SHOWCASE = "Compare GraphRAG, RAPTOR and HippoRAG";
const STEP_GAP_MS = 450;

type Finished = ReturnType<typeof finishedAnswer>;

/** A real saved answer, shown on the home page so visitors see the product before asking.
 *  Read from examples.json: no backend call, so it works while the server sleeps. */
export default function HomeExample() {
  const [answer, setAnswer] = useState<Finished | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    findExample(SHOWCASE).then((e) => e && setAnswer(finishedAnswer(e)));
  }, []);

  if (!answer) return null;
  // Keyed by run: "Replay" remounts the playback from the start.
  return <Playback key={run} answer={answer} onReplay={() => setRun((r) => r + 1)} />;
}

/** Plays the saved answer as it happened, once it scrolls into view: steps, typed answer, then sources and graph. */
function Playback({ answer, onReplay }: { answer: Finished; onReplay: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { once: true, amount: 0.25 });
  const [steps, setSteps] = useState(0);
  const [typing, setTyping] = useState(false);
  const [open, setOpen] = useState<Citation | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    if (!inView) return;
    const gap = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : STEP_GAP_MS;
    const timers = answer.steps.map((_, i) => window.setTimeout(() => setSteps(i + 1), gap * (i + 1)));
    timers.push(window.setTimeout(() => setTyping(true), gap * (answer.steps.length + 1)));
    return () => timers.forEach(window.clearTimeout);
  }, [inView, answer]);

  const text = useSmoothText(typing ? answer.text : "");
  const done = typing && text === answer.text;
  const openId = (id: string) => setOpen(answer.citations.find((c) => c.arxiv_id === id) ?? null);

  return (
    <div ref={box} className="rounded-xl border border-border bg-surface p-4 sm:p-6">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">Example question</div>
      <div className="mt-1 text-lg font-semibold">{SHOWCASE}</div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="min-w-0 space-y-5">
          <AgentSteps steps={answer.steps.slice(0, steps)} running={inView && !typing} />
          {typing && <Answer text={text} onCite={openId} active={focus} onHoverCite={setFocus} />}
          {done && (
            <div className="pw-rise">
              <Citations items={answer.citations} onOpen={setOpen} active={focus} onHover={setFocus} />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Graph behind the answer</div>
          {done ? (
            <div className="pw-rise">
              <GraphView graph={answer.graph} height={320} highlight={focus} onHoverPaper={setFocus} />
            </div>
          ) : (
            <GraphForming height={320} />
          )}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <Link href={askHref(SHOWCASE)} className="text-accent underline">
          Open it full-size, or ask your own →
        </Link>
        {done && (
          <button type="button" onClick={onReplay} className="text-muted hover:text-foreground">
            ↻ Replay
          </button>
        )}
      </div>
      <PaperPanel citation={open} onClose={() => setOpen(null)} />
    </div>
  );
}
