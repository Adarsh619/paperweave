# API

FastAPI backend (`backend/app`). Production base URL: `https://paperweave-api.onrender.com`. Locally: `http://localhost:8010`.

No authentication: the API is public and read-only. Browsers can call it only from origins in `CORS_ORIGINS` (GET and POST only).

| Method | Path | Returns |
|---|---|---|
| POST | `/api/chat` | Server-Sent Events stream: agent steps, answer, citations, graph |
| GET | `/api/papers/{arxiv_id}` | paper card |
| GET | `/api/graph/paper/{arxiv_id}` | a paper's neighborhood graph |
| GET | `/api/trends?field=&topic=` | trend measurements |
| GET, HEAD | `/health` | database checks + models in use |
| GET | `/` | API name and links |
| GET | `/docs` | interactive OpenAPI docs (FastAPI) |

## POST /api/chat

Request (JSON):

```json
{
  "question": "Compare GraphRAG and RAPTOR",
  "history": [{"question": "What is GraphRAG?", "answer": "..."}]
}
```

| Field | Rules |
|---|---|
| `question` | 3–500 characters |
| `history` | optional, at most 3 turns; each `question` <= 500 and `answer` <= 6,000 characters. Sent by the browser so follow-ups work without server sessions |

Response: `text/event-stream`. Events, in order (types in `frontend/lib/types.ts`; change both together):

| Event | Data | Notes |
|---|---|---|
| `step` | `{node, message}` | one per agent step (plan, retrieve, check, rewrite, answer, subgraph, decline) |
| `token` | `{text}` | live answer text, not stored in the cache |
| `answer` | `{text}` | the final answer after citation checks; replaces the streamed tokens |
| `citations` | `[{arxiv_id, title, year, abs_url, source}]` | `source`: graph, entity, search or live |
| `subgraph` | `{nodes: [{id, type, label, arxiv_id?, year?}], links: [{source, target, type}]}` | for the graph view |
| `error` | `{message}` | a friendly message; the "busy" message when every LLM is rate-limited |
| `done` | `{cached}` | `true` when replayed from the cache |

Errors before streaming:

| Status | When | Body |
|---|---|---|
| 422 | invalid body (length limits) | FastAPI validation error |
| 429 | more than `RATE_LIMIT_PER_HOUR` (15) new questions in an hour from one visitor | `{"error": "..."}` + `Retry-After` header (seconds) |

Behaviour:
- Standalone questions are cached for 7 days; cached replies don't count toward the limit. Follow-ups are never cached.
- The visitor is identified by Cloudflare's `CF-Connecting-IP`, else the last `X-Forwarded-For` entry (the first is client-written and spoofable).
- Header `X-Accel-Buffering: no` stops proxies holding the stream back.

Example:

```bash
curl -N -X POST https://paperweave-api.onrender.com/api/chat \
  -H "Content-Type: application/json" -d '{"question":"What is LoRA?"}'
```

## GET /api/papers/{arxiv_id}

`arxiv_id`: versionless, pattern `^\d{4}\.\d{4,5}$` (e.g. `2005.11401`). 404 if not in the library.

Returns: `arxiv_id, title, abstract, year, venue, citation_count, abs_url, pdf_url, authors[], proposes[], datasets[], tasks[], cites_in_corpus, cited_by_in_corpus`.

## GET /api/graph/paper/{arxiv_id}

Same ID rules and 404. Returns the paper, its methods/datasets/tasks, and up to 10 most-cited papers it cites and 10 that cite it, as `{nodes, links}` for the graph view.

## GET /api/trends

Query: `field` and `topic`, optional, each <= 60 characters. Returns:

```
field, recent_years [y1, y2], earlier_years [y1, y2],
topics: [{topic, field, papers, growth}],
rising_methods: [{method, recent_papers, share_recent, share_earlier, change}],
breakout_papers: [{arxiv_id, title, year, citations, per_year}]
```

Measurements only, never forecasts. Results are cached in memory per process (about 4 s of AuraDB queries otherwise).

## GET /health

Returns 200 `{"status": "ok", "papers": 9153, "vectors_ok": true, "models": [...]}` when Neo4j and Qdrant both answer. Otherwise 503 with `"status": "degraded"` and `neo4j_error` / `qdrant_error` (the reason is logged in Render). Each database check is retried once after 2 s before reporting a failure. Also accepts HEAD (UptimeRobot). Runs ~430 times a day, so it must stay cheap: it reads model **names** only and never builds LLM clients (that leaked memory once).

## Configuration

Set as environment variables (template `.env.example`; production values in Render):

| Variable | Default | Purpose |
|---|---|---|
| `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` | local Docker | graph database |
| `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_CLOUD_INFERENCE`, `QDRANT_COLLECTION` | local, `false`, `papers` | search index |
| `GROQ_API_KEY`, `GROQ_ANSWER_MODEL`, `GROQ_ROUTER_MODEL` | -, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b` | main LLMs |
| `GOOGLE_API_KEY`, `GEMINI_MODEL` | -, `gemini-3.5-flash-lite` | backup LLM |
| `OLLAMA_URL`, `OLLAMA_MODEL`, `LLM_LOCAL_FALLBACK` | local, `qwen3:4b-instruct`, `false` | local LLM |
| `CACHE_PATH`, `CACHE_TTL_S` | `backend/.cache/answers.sqlite`, 7 days | answer cache |
| `RATE_LIMIT_PER_HOUR` | 15 | per-visitor limit |
| `CORS_ORIGINS` | `http://localhost:3000` | allowed browser origins |
| `CONTEXT_ABSTRACT_CHARS` | 450 | abstract length in the answer prompt |
| `S2_API_KEY` | - | optional, faster Semantic Scholar (pipeline) |
