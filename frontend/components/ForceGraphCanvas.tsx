"use client";

// Loaded only in the browser (GraphView imports it with ssr: false): the library needs `window`.
import { useEffect, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";

import type { GraphLink, GraphNode } from "@/lib/types";

type PositionedNode = GraphNode & { x?: number; y?: number };

// Keeps the graph from shrinking to dots or flying off the panel.
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 8;

function shorten(label: string, max = 26) {
  return label.length > max ? label.slice(0, max - 1) + "…" : label;
}

export default function ForceGraphCanvas({
  nodes,
  links,
  width,
  height,
  colors,
  onPaper,
  highlight,
  onHoverPaper,
}: {
  nodes: GraphNode[];
  links: GraphLink[];
  width: number;
  height: number;
  colors: Record<string, string>;
  onPaper?: (arxivId: string) => void;
  highlight?: string | null; // arXiv ID to emphasise (hovered in the answer)
  onHoverPaper?: (arxivId: string | null) => void;
}) {
  const graph = useRef<ForceGraphMethods | undefined>(undefined);
  const [hovered, setHovered] = useState<PositionedNode | null>(null);

  useEffect(() => {
    // Spread nodes out, more for bigger graphs: the defaults clump 20+ nodes, but a fixed wide
    // spread leaves a 5-node graph scattered across the panel.
    graph.current?.d3Force("charge")?.strength(-Math.min(160, 40 + nodes.length * 4));
    graph.current?.d3Force("link")?.distance(nodes.length < 12 ? 35 : 55);
    graph.current?.d3ReheatSimulation();
    // Frame it early, so the first thing people see isn't the layout still flying apart.
    const timer = window.setTimeout(() => graph.current?.zoomToFit(300, 40), 500);
    return () => window.clearTimeout(timer);
  }, [nodes]);

  const zoomBy = (factor: number) => {
    const k = graph.current?.zoom();
    if (k) graph.current?.zoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k * factor)), 250);
  };

  return (
    <div className="relative">
      <ForceGraph2D
      ref={graph}
      graphData={{ nodes, links }}
      width={width}
      height={height}
      cooldownTicks={150}
      // Keep repainting after the layout settles, so highlights from the answer show up.
      autoPauseRedraw={false}
      onEngineStop={() => graph.current?.zoomToFit(400, 40)}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      // Let the page scroll over the graph: mouse-wheel zoom needs Ctrl/Cmd (trackpad pinch sends
      // Ctrl), like an embedded map. Dragging, double-click and touch pinch still work.
      enableZoomInteraction={(e) => e.type !== "wheel" || e.ctrlKey || e.metaKey}
      linkColor={() => colors.link}
      linkDirectionalArrowLength={3}
      linkDirectionalArrowRelPos={1}
      nodeLabel={(node) => (node as PositionedNode).label}
      onNodeHover={(node) => {
        const n = node as PositionedNode | null;
        setHovered(n);
        onHoverPaper?.(n?.type === "Paper" && n.arxiv_id ? n.arxiv_id : null);
      }}
      onNodeClick={(node) => {
        const n = node as PositionedNode;
        if (n.type === "Paper" && n.arxiv_id) onPaper?.(n.arxiv_id);
      }}
      nodeCanvasObject={(node, ctx, scale) => {
        const n = node as PositionedNode;
        if (n.x === undefined || n.y === undefined) return;
        const r = n.type === "Paper" ? 6 : 4.5;
        const lit = Boolean(highlight) && n.arxiv_id === highlight;
        // Dim the rest only when the highlight comes from the answer, not while exploring the graph.
        const fromGraph = hovered?.arxiv_id !== undefined && hovered.arxiv_id === highlight;
        ctx.globalAlpha = highlight && !lit && !fromGraph ? 0.3 : 1;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
        ctx.fillStyle = colors[n.type] ?? "#888";
        ctx.fill();
        if (lit) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, r + 3.5, 0, 2 * Math.PI);
          ctx.strokeStyle = colors[n.type] ?? "#888";
          ctx.lineWidth = 2 / scale;
          ctx.stroke();
        }
        // Paper titles are long: show them when zoomed in, hovered or highlighted; entity names always.
        if (n.type !== "Paper" || scale > 2.2 || hovered?.id === n.id || lit) {
          ctx.font = `${lit ? "600 " : ""}${11 / scale}px sans-serif`;
          ctx.fillStyle = colors.text;
          ctx.textAlign = "center";
          ctx.fillText(shorten(n.label), n.x, n.y + r + 10 / scale);
        }
        ctx.globalAlpha = 1;
      }}
      nodePointerAreaPaint={(node, color, ctx) => {
        const n = node as PositionedNode;
        if (n.x === undefined || n.y === undefined) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 8, 0, 2 * Math.PI);
        ctx.fill();
      }}
      />
      <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-md border border-border bg-background/90 text-sm shadow-sm">
        <ZoomButton label="+" title="Zoom in" onClick={() => zoomBy(1.6)} />
        <ZoomButton label="−" title="Zoom out" onClick={() => zoomBy(1 / 1.6)} />
        <ZoomButton label="⤢" title="Fit the whole graph" onClick={() => graph.current?.zoomToFit(400, 40)} />
      </div>
    </div>
  );
}

function ZoomButton({ label, title, onClick }: { label: string; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="h-8 w-8 border-b border-border last:border-b-0 hover:bg-accent-soft hover:text-accent"
    >
      {label}
    </button>
  );
}
