# Architecture

How PaperWeave fits together. Details per area: [DATABASE.md](DATABASE.md), [API.md](API.md), [AGENTS.md](AGENTS.md), [INTEGRATIONS.md](INTEGRATIONS.md).

## Two halves

| Half | Runs on | When | Job |
|---|---|---|---|
| **Offline pipeline** (`pipeline/`) | the owner's PC (GPU for Ollama) | once, then occasional refreshes | collect papers, citations and entities; load the graph and the search index |
| **Online app** (`backend/`, `frontend/`) | Render + Vercel (free) | 24/7 | answer questions with a LangGraph agent and stream the result |

Heavy work (LLM extraction over 9,153 abstracts, about 17 hours) happens once on the PC. The live server only answers questions, so it fits a 512 MB free instance.

```
OFFLINE (owner's PC)
  Semantic Scholar -> data/papers.jsonl, citations.jsonl, topic_stats.jsonl
  Ollama qwen3:4b  -> data/entities_raw.jsonl -> normalize.py -> entities.jsonl
  rebuild.py       -> Neo4j (graph)  +  Qdrant (hybrid index)
  export_stats.py  -> frontend/public/stats.json

ONLINE
  Browser -> Next.js 16 (Vercel) --SSE--> FastAPI + LangGraph agent (Render, Docker)
                                            |- graph_query   -> Neo4j AuraDB (read-only)
                                            |- vector_search -> Qdrant Cloud (dense + BM25)
                                            |- arxiv_live    -> arXiv API (Semantic Scholar fallback)
                                            '- LLMs: Groq gpt-oss-120b -> Groq qwen3.8-27b -> Gemini 3.5 Flash-Lite
```

## Request flow (`POST /api/chat`)

1. The browser sends the question (plus up to 3 earlier turns for follow-ups).
2. The API checks the SQLite answer cache. A hit replays instantly and doesn't count toward the rate limit.
3. Otherwise the per-visitor rate limit (15/hour) is checked, then the agent runs: `plan -> retrieve -> check -> (rewrite <= 2) -> answer -> subgraph`, or `plan -> decline` for off-topic questions.
4. Each node's progress streams as `step` events; the answer streams as `token` events, then the verified `answer`, `citations`, `subgraph` and `done`.
5. Standalone answers are cached for 7 days.

## Key design decisions

| Decision | Why |
|---|---|
| The LLM only fills a JSON plan; plain code picks the tools | small/free models are unreliable at open-ended tool calling; this is predictable and model-agnostic |
| Graph (Neo4j) + hybrid search (Qdrant) | multi-hop questions need links; lookups need meaning and exact terms |
| Every citation checked against the evidence | no invented IDs reach the user |
| Fallback chain of free LLMs, live model lists, wait-and-retry | free tiers rate-limit and retire models every few weeks |
| No accounts, no server sessions | free servers restart; follow-ups send history from the browser |
| Data snapshot committed in `data/` | databases can be rebuilt any time with `rebuild.py`, no API calls |
| Saved example answers in the frontend | the demo works even while the backend sleeps |

## Code map

```
pipeline/            offline: fetch, extract, normalize, load, checks, rebuild
backend/app/
  main.py            FastAPI app, CORS, /health, lifespan
  api/chat.py        POST /api/chat (SSE), cache, rate limit, client_ip
  api/papers.py      /api/papers, /api/graph/paper, /api/trends
  agent/             graph.py (wiring), nodes.py, state.py, prompts.py, llm.py, citations.py
  tools/             graph_query, cypher_templates, cypher_guard, vector_search, arxiv_live
  stores.py          Neo4j driver + read-only transactions, Qdrant client
  cache.py, ratelimit.py, config.py
backend/evals/       golden questions + run_eval
frontend/app/        pages: /, /ask, /paper/[id], /trends, /how-it-works, /about, /privacy
frontend/components/ AskView, AgentSteps, Answer, Citations, GraphView, ForceGraphCanvas, Sidebars...
frontend/lib/        api.ts (SSE client), types.ts (event types), recent.ts, examples.ts
```

## Deployment

| Part | Host | Notes |
|---|---|---|
| Frontend | Vercel | auto-deploys from `main` |
| Backend | Render free Docker service (`render.yaml`) | auto-deploys from `main`; sleeps after 15 min idle, kept awake by UptimeRobot + GitHub keep-warm |
| Graph | Neo4j AuraDB Free | pauses after 3 idle days; `/health` touches it |
| Search | Qdrant Cloud Free | cloud inference embeds text server-side |

Step-by-step: [DEPLOY.md](DEPLOY.md).
