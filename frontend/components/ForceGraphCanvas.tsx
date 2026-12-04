"use client";

// Loaded only in the browser (GraphView imports it with ssr: false): the library needs `window`.
import { useEffect, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";

import type { GraphLink, GraphNode } from "@/lib/types";

type PositionedNode = GraphNode & { x?: number; y?: number };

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
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    // Spread nodes out: the defaults pack 20+ nodes into an unreadable clump.
    graph.current?.d3Force("charge")?.strength(-160);
    graph.current?.d3Force("link")?.distance(55);
    graph.current?.d3ReheatSimulation();
  }, [nodes]);

  return (
    <ForceGraph2D
      ref={graph}
      graphData={{ nodes, links }}
      width={width}
      height={height}
      cooldownTicks={150}
      // Keep repainting after the layout settles, so highlights from the answer show up.
      autoPauseRedraw={false}
      onEngineStop={() => graph.current?.zoomToFit(400, 30)}
      linkColor={() => colors.link}
      linkDirectionalArrowLength={3}
      linkDirectionalArrowRelPos={1}
      nodeLabel={(node) => (node as PositionedNode).label}
      onNodeHover={(node) => {
        const n = node as PositionedNode | null;
        setHovered(n ? String(n.id) : null);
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
        ctx.globalAlpha = highlight && !lit ? 0.3 : 1;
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
        if (n.type !== "Paper" || scale > 2.2 || hovered === n.id || lit) {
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
  );
}
