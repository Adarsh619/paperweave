"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

import type { NodeType, Subgraph } from "@/lib/types";

// The force graph draws on a canvas and needs `window`, so it only loads in the browser.
const ForceGraphCanvas = dynamic(() => import("./ForceGraphCanvas"), { ssr: false });

const COLOR_VARS: Record<NodeType, string> = {
  Paper: "--paper",
  Method: "--method",
  Dataset: "--dataset",
  Task: "--task",
};

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";
}

export default function GraphView({
  graph,
  onPaper,
  height = 420,
  highlight,
  onHoverPaper,
}: {
  graph: Subgraph;
  onPaper?: (arxivId: string) => void;
  height?: number;
  highlight?: string | null;
  onHoverPaper?: (arxivId: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [colors, setColors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const readColors = () =>
      setColors({
        ...Object.fromEntries(Object.entries(COLOR_VARS).map(([type, v]) => [type, cssVar(v)])),
        text: cssVar("--foreground"),
        link: cssVar("--border"),
      });
    readColors();
    media.addEventListener("change", readColors);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", readColors);
    };
  }, []);

  // The graph library mutates nodes and links (adds x/y, replaces ids with objects); give it copies.
  const data = useMemo(
    () => ({ nodes: graph.nodes.map((n) => ({ ...n })), links: graph.links.map((l) => ({ ...l })) }),
    [graph],
  );

  const present = new Set(graph.nodes.map((n) => n.type));

  return (
    <div>
      <div ref={box} className="overflow-hidden rounded-lg border border-border bg-surface" style={{ height }}>
        {width > 0 && graph.nodes.length > 0 && (
          <ForceGraphCanvas
            nodes={data.nodes}
            links={data.links}
            width={width}
            height={height}
            colors={colors}
            onPaper={onPaper}
            highlight={highlight}
            onHoverPaper={onHoverPaper}
          />
        )}
        {graph.nodes.length === 0 && <p className="p-6 text-sm text-muted">No graph for this answer.</p>}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
        {(Object.keys(COLOR_VARS) as NodeType[])
          .filter((t) => present.has(t))
          .map((t) => (
            <span key={t} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[t] }} />
              {t}
            </span>
          ))}
        <span>
          · hover for titles, drag to move, Ctrl + scroll or pinch to zoom
          {onPaper && present.has("Paper") ? ", click a paper to open it" : ""}
        </span>
      </div>
    </div>
  );
}

/** Placeholder while the agent works: a faint network that breathes until the real graph arrives. */
export function GraphForming({ height = 420 }: { height?: number }) {
  const dots: [number, number][] = [[60, 70], [150, 40], [240, 90], [110, 160], [200, 190], [290, 150], [170, 110]];
  const edges = [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 2], [3, 4], [0, 1]];
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border" style={{ height }}>
      <svg aria-hidden viewBox="0 0 350 230" className="w-3/4 max-w-xs text-border">
        {edges.map(([a, b], i) => (
          <line key={i} x1={dots[a][0]} y1={dots[a][1]} x2={dots[b][0]} y2={dots[b][1]} stroke="currentColor" strokeWidth="2" />
        ))}
        {dots.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === 6 ? 9 : 6}
            className="pw-breathe"
            fill={i % 3 === 0 ? "var(--paper)" : i % 3 === 1 ? "var(--method)" : "var(--dataset)"}
            style={{ animationDelay: `${i * 0.3}s` }}
          />
        ))}
      </svg>
      <p className="text-sm text-muted">The graph forms when the answer is ready…</p>
    </div>
  );
}
