"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { askHref } from "@/lib/examples";

const PLACEHOLDER = "Ask about AI research, e.g. What improved on RAG?";

/** Types example questions into the placeholder, one after another, to show what's worth asking. */
function useCyclingPlaceholder(examples?: readonly string[]) {
  const [text, setText] = useState(PLACEHOLDER);
  useEffect(() => {
    if (!examples?.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let index = 0;
    let chars = 0;
    let timer = 0;
    const tick = () => {
      const q = examples[index % examples.length];
      if (chars <= q.length) {
        setText(`Try: ${q.slice(0, chars++)}`);
        timer = window.setTimeout(tick, 38);
      } else {
        index += 1;
        chars = 0;
        timer = window.setTimeout(tick, 2400); // hold the full question before the next one
      }
    };
    timer = window.setTimeout(tick, 2600); // start after the hero entrance
    return () => window.clearTimeout(timer);
  }, [examples]);
  return text;
}

export default function AskBox({
  initial = "",
  autoFocus = false,
  cyclePlaceholders,
}: {
  initial?: string;
  autoFocus?: boolean;
  cyclePlaceholders?: readonly string[];
}) {
  const router = useRouter();
  const [question, setQuestion] = useState(initial);
  const placeholder = useCyclingPlaceholder(cyclePlaceholders);
  const valid = question.trim().length >= 3;

  return (
    <div className="w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          router.push(askHref(question));
          // Next keeps visited pages alive, so without this the home box still shows the old question.
          if (!initial) setQuestion("");
        }}
        className="flex w-full gap-2"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label="Your question"
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-4 py-3 text-base outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={!valid}
          className="rounded-lg bg-accent px-5 py-3 font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          Ask
        </button>
      </form>
      {/* Tell visitors up front that an AI answers and where their question goes. */}
      <p className="mt-2 text-xs text-muted">
        Answered by AI (Groq, Google Gemini). Don&apos;t include personal
        information.{" "}
        <Link href="/privacy" className="underline hover:text-foreground">
          Privacy &amp; terms
        </Link>
      </p>
    </div>
  );
}
