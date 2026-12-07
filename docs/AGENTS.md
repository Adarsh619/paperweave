# Agents

Two kinds of agent matter here:
1. **The PaperWeave agent**: the LangGraph agent inside the backend that answers questions.
2. **AI coding agents** (Claude Code and others) working on this repo: their rules live in [`CLAUDE.md`](../CLAUDE.md) and [`frontend/AGENTS.md`](../frontend/AGENTS.md).

## 1. The PaperWeave agent (`backend/app/agent/`)

```
START -> plan --off_topic--> decline -> END
           '--> retrieve -> check --evidence thin (max 2)--> rewrite -> retrieve
                             '--enough--> answer -> subgraph -> END
```

| Node | Does | LLM? |
|---|---|---|
| `plan` | turns follow-ups into standalone questions (`CONTEXTUALIZE`), then fills a JSON `Plan`: intent, entities, search query, min_year, needs_live | yes (router chain); `heuristic_plan` keyword fallback |
| `decline` | fixed reply for questions the library can't answer (`DECLINE`), no retrieval | no |
| `retrieve` | code picks tools from the intent: Cypher templates, hybrid search, live arXiv, or LLM-written Cypher for `graph` questions | only for generated Cypher |
| `check` | enough evidence? fewer than 2 papers and no facts, or a graph tool came back empty, means "thin" | no |
| `rewrite` | writes a better plan using what was missing | yes |
| `answer` | writes the cited answer from up to 12 papers (abstracts trimmed to 450 chars), then `citations.validate()` repairs or drops any arXiv ID not in the evidence | yes (answer chain) |
| `subgraph` | builds the graph of papers, methods and datasets behind the answer | no |

State: `AgentState` in `state.py`. Every node appends to `steps`, which the API streams as `step` events.

### Intents and tools

| Intent | Example | Tools |
|---|---|---|
| `lookup` | "How does HyDE work?" | hybrid search (+ entity search) |
| `lineage` | "What improved on RAG?" | graph lineage + search |
| `compare` | "Compare ReAct and Reflexion" | graph compare + search |
| `dataset` | "Who evaluates on HotpotQA?" | graph dataset users |
| `top_cited` | "Most cited papers on hallucination since 2023" | graph ranking |
| `recent` | "Latest papers on agent memory" | live arXiv (Semantic Scholar fallback) + search |
| `trend` | "What's trending in quantum computing?" | graph trend measurements |
| `graph` | "Which authors wrote the most papers?" | LLM-written Cypher, guarded |
| `off_topic` | "Speed of light" | none: decline |

**Why code picks the tools:** small and free models are unreliable at open-ended tool calling. The LLM only fills a small JSON plan; plain Python decides what runs. Keep it that way.

**Off-topic rule:** the planner's `off_topic` call is overruled when the library's best match is >= 0.5 (MiniLM cosine). General-knowledge questions score ~0.34–0.43 and are declined on purpose.

### LLMs (`llm.py`)

| Role | Chain |
|---|---|
| answer | Groq `openai/gpt-oss-120b` -> Groq `qwen/qwen3.8-27b` -> Gemini `gemini-3.5-flash-lite` -> Ollama (if enabled) |
| router (plan, rewrite, Cypher) | Groq `qwen/qwen3.8-27b` -> Gemini -> `heuristic_plan` |

- `pick()` checks configured model names against each provider's live model list at startup and every 6 hours, and swaps a retired model for the best one on offer.
- `is_busy()` spots rate limits (429/503/"high demand"); `_patient` waits 8 s then 15 s and retries. Real errors fail at once.
- Read replies with `.text`, not `.content` (newer Gemini returns a list of parts).
- `provider_names()` reads names only and must never build clients (that leaked memory on `/health`).

### Prompts (`prompts.py`)

`PLANNER`, `CONTEXTUALIZE`, `REWRITE`, `TEXT_TO_CYPHER`, the answer prompt (cite every claim as `[arxiv_id]`, tables only for comparisons, no LaTeX). `citations.py` also maps 【id】 to [id] before validating.

### Quality

Measured by `backend/evals/run_eval.py` on 43 golden questions: see [TESTING.md](TESTING.md).

## 2. Rules for AI coding agents

- Read [`CLAUDE.md`](../CLAUDE.md) first: environment, commands, architecture notes, free-tier limits, security and the owner's git rules (never commit or push unless asked).
- Frontend: read [`frontend/AGENTS.md`](../frontend/AGENTS.md) and the Next.js 16 docs in `frontend/node_modules/next/dist/docs/` before writing Next.js code.
- Ask the owner before changing any legal or privacy wording.
- Don't print or paste secrets; production values live in the git-ignored `.env.production`.
