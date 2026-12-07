# Project implementation

How PaperWeave was built, in order, and what changed along the way. The original plan is [PLAN.md](PLAN.md); the running log lives in the owner's Notion page "PaperWeave: How It Works".

## Phases

| Phase | Dates | Delivered |
|---|---|---|
| Week 1: data pipeline | Oct–Nov 2026 | Semantic Scholar fetch, citations, Ollama entity extraction, normalization, Neo4j + Qdrant loaders, checks, `rebuild.py`; 500 AI/LLM papers |
| Week 2: agent + API | Nov 2026 | LangGraph agent (plan/retrieve/check/rewrite/answer/subgraph), tools, Cypher guard, citation verification, FastAPI SSE API, cache, rate limit, Dockerfile |
| Week 3: UI + evals | Nov 2026 | Next.js UI, graph view, evals (agent beats vector-only RAG) |
| v2: scale + trends | Nov 2026 | 30 topics across AI, CS, physics and math; 9,153 papers; year-balanced fetch; trends page; follow-ups; off-topic guard; editorial redesign |
| Deploy | 22–23 Nov 2026 | Vercel + Render + AuraDB Free + Qdrant Cloud Free; UptimeRobot |
| Hardening | 24 Nov – 5 Dec 2026 | LLM fallbacks (Qwen, Gemini), retired-model swaps, wait-and-retry, unspoofable rate limit, memory-leak fix, UI and animation pass, graph usability, CI fix |
| Compliance | 6–7 Dec 2026 | clearer off-topic reply, Groq-generated examples, privacy & terms page, AI notices, security review (headers, Actions permissions, Dependabot) |

## Notable changes from the plan

- **Model providers:** Groq retired the planned Llama models; the app now uses GPT-OSS 120B + Qwen3 27B on Groq, with Gemini Flash-Lite as backup, and swaps retired models automatically.
- **Scale:** 500 -> 9,153 papers, kept inside AuraDB Free (126K nodes / 333K relationships).
- **No accounts:** sign-in was considered and declined (friction, user database, overlap with Groundwork).
- **Stretch goals not done:** multimodal (figures/tables) and multilingual questions.

## Lessons

| Problem | Cause | Fix |
|---|---|---|
| Render health checks timed out | trailing space in the Qdrant URL | strip values; `/health` logs the reason |
| Live site broke after an eval | full eval used Groq's 200K tokens/day | run retrieval-only evals; Qwen + Gemini fallbacks |
| Backend killed for memory | `/health` built 3 LLM clients per call | read model names only; measured flat at ~178 MB |
| CI failed with no backend change | `opentelemetry-api` 1.46 broke FastAPI telemetry | cap `<1.46` with a `shortcut:` comment |
| Hero headline invisible until JS | JS-triggered BlurText | server-rendered text + CSS animation |
| "Transition was aborted" overlay | React ViewTransition in hidden tabs | removed crossfades |

More in [DEBUGGING.md](DEBUGGING.md).

## Open items

- Measure citation recall on Groq (3 nightly batches).
- Diagnose multi-hop misses (naming fixes first, bigger extraction model only if links are missing).
- Remove the OpenTelemetry cap once FastAPI supports 1.46.
