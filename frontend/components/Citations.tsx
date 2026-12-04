import type { Citation } from "@/lib/types";

export default function Citations({
  items,
  onOpen,
  active,
  onHover,
}: {
  items: Citation[];
  onOpen: (c: Citation) => void;
  active?: string | null; // a paper highlighted in the graph
  onHover?: (arxivId: string | null) => void;
}) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="text-sm font-medium uppercase tracking-wide text-muted">Sources</h2>
      <ul className="mt-2 space-y-1.5">
        {items.map((c) => (
          <li key={c.arxiv_id} className="text-sm">
            <button
              type="button"
              onClick={() => onOpen(c)}
              onMouseEnter={() => onHover?.(c.arxiv_id)}
              onMouseLeave={() => onHover?.(null)}
              onFocus={() => onHover?.(c.arxiv_id)}
              onBlur={() => onHover?.(null)}
              className={`-mx-1.5 rounded px-1.5 text-left transition-colors hover:text-accent ${
                active === c.arxiv_id ? "bg-accent-soft" : ""
              }`}
            >
              <span className="mr-2 font-mono text-xs text-accent">{c.arxiv_id}</span>
              {c.title}
              {c.year ? <span className="text-muted"> ({c.year})</span> : null}
              {c.source === "live" && (
                <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-xs text-accent">live arXiv</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
