# CLAUDE.md

Guidance for Claude Code working in this repository.

## Project

PaperWeave is an agentic GraphRAG research assistant over arXiv papers in AI, computer science, physics and math (30 topics in `pipeline/config.py` `TOPICS`, 9,153 papers in the v2 snapshot; v1 was 500 AI/LLM papers).
- **Offline pipeline** (`pipeline/`): builds a Neo4j knowledge graph and a Qdrant hybrid index from a committed `data/` snapshot.
- **Backend** (`backend/`): a LangGraph agent behind a streaming FastAPI API.
- **Frontend** (`frontend/`): Next.js.

Everything is designed for free tiers (Render, Vercel, AuraDB, Qdrant Cloud, Groq). See `README.md` for features and its Documentation table for the full docs set in `docs/` (PRD, architecture, database, API, agents, design, setup, security, MCP, integrations, testing, debugging, ...); `docs/DEPLOY.md` for deployment.

**Live since 2026-11-23:** site https://paperweave-woad.vercel.app (Vercel, auto-deploys from `main`); API https://paperweave-api.onrender.com (Render free Docker service in its own `paperweave` workspace, auto-deploys from `main`, `render.yaml`). `/health` lists the LLMs in use. UptimeRobot pings `/health` every 5 min and `.github/workflows/keep-warm.yml` every 10 min (repo variable `BACKEND_URL`); each ping also keeps AuraDB and Qdrant from pausing.

**Owner's Notion trackers** (update the matching one when work changes what they record): progress page "PaperWeave: How It Works", "AI Legal Checklist", "Security Checklist", "Project Docs Checklist" and "Sale & Handover Checklist". Each checklist has one row per item per project, so they're reused for future projects.

## Git rules (from the owner)

- **Never commit, push or stage unless the user explicitly asks in the current request.** Approval for one commit does not carry over to the next.
- Leave changes uncommitted so the user can review them in VS Code Source Control.
- Never commit `.env`, `.env.local`, `backend/.cache/` or any API keys.

## Environment

- Windows. Use the repo venv: `.venv/Scripts/python`. Local Python is 3.14; the Docker image uses 3.12.
- `docker compose up -d` starts Neo4j (`localhost:7474`/`7687`, `neo4j` / `paperweave-dev`) and Qdrant (`localhost:6333`). Docker Desktop may need starting first.
- Ollama (`qwen3:4b-instruct`) runs locally for entity extraction, and for the agent when no `GROQ_API_KEY`/`GOOGLE_API_KEY` is set. Local answers take 1–2 minutes. **Models live in `D:\Ollama Storage`** (set in the Ollama app; drive C is nearly full). Don't download models to C:.
- Semantic Scholar is slow without `S2_API_KEY` (rate limits); `fetch_papers.py` caches each topic-year in `data/.s2_cache/`, so re-runs resume.
- **Port 8000 is used by another project.** Run the API on **8010**. The frontend runs on 3000, which matches the default `CORS_ORIGINS`.
- Config comes from the repo-root `.env` (template: `.env.example`). The frontend uses `frontend/.env.local` with `NEXT_PUBLIC_API_URL`.
- **Production values** live in the git-ignored repo-root `.env.production` (AuraDB, Qdrant Cloud, Groq, Google keys). Never print them or paste them into chat; the owner types them into Render. To run a script against production, export them first (`set -a && . <(tr -d '\r' < .env.production) && set +a`); `load_dotenv` doesn't override variables that are already set. The AuraDB username is the instance ID, not `neo4j`.
- **Free-tier limits that bite:** Groq allows 8K tokens/min and 200K tokens/day *per model*, shared with the live site. One question costs ~2.8K tokens, so a full `run_eval --answers` with the production key starves the live site for hours; run retrieval-only evals instead. Gemini Flash-Lite allows 15 requests/min and 500/day. Testing the live API from this machine uses up the owner's own 15 questions/hour.
- Render's free plan has 512 MB and ~0.1 CPU. Anything `/health` does runs ~430 times a day, so keep it cheap and allocation-free (building LLM clients there once leaked memory until Render killed the service).
- `backend/requirements.txt` sets minimum versions only, so CI and every Render build install the newest releases. A breaking upstream release can fail CI on a change that never touched the backend, and would crash the next Render build. Diagnose by diffing the "Successfully installed" versions between the last green and the failing CI run, then cap the culprit with a `shortcut:` comment saying when to remove it (e.g. `opentelemetry-api<1.46`, for FastAPI's built-in telemetry). The frontend is pinned by `package-lock.json` (`npm ci`; regenerate it with npm 10, the version CI uses).

## Commands

Pipeline (run from the repo root):

```bash
.venv/Scripts/python pipeline/rebuild.py [--fresh]   # load Neo4j + Qdrant from data/ (no API calls)
.venv/Scripts/python pipeline/check_graph.py         # graph sanity checks
.venv/Scripts/python pipeline/check_search.py        # search sanity checks (expects 7/7 in hybrid top 5)
.venv/Scripts/python pipeline/export_stats.py        # frontend/public/stats.json (coverage on the site)
# Full rebuild of the snapshot, unattended and resumable (hours: S2 rate limits + ~18 h of Ollama for 10K):
bash pipeline/build_all.sh   # fetch -> citations -> extract -> normalize -> rebuild --fresh -> stats -> checks
```

Backend (run from `backend/`):

```bash
../.venv/Scripts/python -m pytest -q                                  # 74 tests, no DB/LLM needed
../.venv/Scripts/python -m uvicorn app.main:app --reload --port 8010
../.venv/Scripts/python -m app.agent.graph "Compare GraphRAG and RAPTOR"   # CLI run of the agent
../.venv/Scripts/python -m evals.run_eval [--answers] [--only C01,M02]
../.venv/Scripts/python scripts/export_examples.py                    # regenerates frontend/public/examples.json
```

Frontend (run from `frontend/`): `npm run dev`, `npm run lint`, `npm run build`.

## Architecture notes

- **Agent** (`backend/app/agent/`): `plan → retrieve → check → (rewrite ≤2) → answer → subgraph`; `plan → decline → END` for off-topic questions.
  - Off-topic: the planner's `off_topic` call is overruled when the library's best match is ≥ `LIBRARY_MATCH` (0.5). General-knowledge questions ("Speed of Light", product comparisons) score ~0.34–0.43 and are declined on purpose: answers come only from the papers. The `DECLINE` text in `nodes.py` says the library has no papers on it and hardcodes the paper count (9,153); update it if the library grows.
  - The LLM only fills a JSON `Plan` (intent and entities). Plain code in `nodes.retrieve` picks the tools. Keep it that way: small models are unreliable at free-form tool calling.
  - Intents: lookup, lineage, compare, dataset, top_cited, recent, graph, trend, off_topic. `heuristic_plan` is the keyword fallback when the planner LLM fails.
  - Follow-ups: the browser sends the last ≤3 turns as `history`; `plan` rewrites the question to stand alone (`CONTEXTUALIZE` prompt). No server-side sessions (free tiers restart). Follow-ups are never cached.
- **Trends** (`graph_query.trends`, `/api/trends`, `frontend/app/trends`): topic growth from Semantic Scholar volume on `Topic.years/counts`, method share change, breakout papers. Measurements only, never forecasts. Equal per-(topic, year) quotas in `fetch_papers.py` are what make per-year shares comparable; keep them.
- **LLMs** (`backend/app/agent/llm.py`): answer chain Groq `GROQ_ANSWER_MODEL` → Groq `GROQ_ROUTER_MODEL` (separate quota) → Gemini `GEMINI_MODEL` → Ollama; planning uses the router chain, then `heuristic_plan`.
  - Providers retire models every few weeks. `pick()` checks configured names against each provider's live model list (at startup and every 6 h) and swaps a retired one for the best model on offer. Override with the env vars above.
  - When every answer model is busy (`is_busy`: 429/503/"high demand"), `_patient` waits 8 s then 15 s and retries; real errors fail at once.
  - `provider_names()` reads names via `_model_names()` and must never build clients.
  - Read model output with `.text`, not `.content`: newer Gemini models return a list of parts.
  - `config.CONTEXT_ABSTRACT_CHARS` (450) trims abstracts in the answer prompt. Keep `MAX_CONTEXT_PAPERS` at 12: fewer papers costs context recall (82% → 77% at 10).
- **Tools** (`backend/app/tools/`):
  - Cypher templates in `cypher_templates.py`
  - `graph_query.py`: entity resolution with a `prefer` kind, and a title-match fallback for a method's origin paper
  - `vector_search.py`: hybrid MiniLM + BM25 search with RRF
  - `arxiv_live.py`: live arXiv search with a Semantic Scholar fallback
- **Safety:**
  - Every Cypher query goes through `stores.read()`, which runs a READ transaction with a 10 s timeout.
  - LLM-written Cypher must also pass `cypher_guard.check()`.
  - Answers pass through `citations.validate()`, which repairs or drops arXiv IDs not in the evidence.
- **API** (`backend/app/api/chat.py`): SSE events `step`, `token`, `answer`, `citations`, `subgraph`, `error`, `done`.
  - The frontend types for these events live in `frontend/lib/types.ts`. Change both together.
  - There is a SQLite answer cache and a per-visitor rate limit (`RATE_LIMIT_PER_HOUR`, 15); cached questions don't count toward it.
  - `client_ip()` trusts only proxy-written addresses: Cloudflare's `CF-Connecting-IP`, else the *last* `X-Forwarded-For` entry. The first entry is client-written and spoofable.
  - LLM rate limits produce the `BUSY` message, not a generic error.
  - `/api/trends` results are cached in memory per process (`papers._trends`): ~4 s of AuraDB queries per field otherwise.
- **Qdrant:** the index layout is shared by `pipeline/qdrant_store.py` and `backend/app/tools/vector_search.py`.
  - Locally, fastembed embeds the text. On Qdrant Cloud, set `QDRANT_CLOUD_INFERENCE=true`.
  - Model names are overridable with `QDRANT_DENSE_MODEL` and `QDRANT_SPARSE_MODEL`.
- **Example questions:** `EXAMPLE_QUESTIONS` in `frontend/lib/examples.ts` and `QUESTIONS` in `backend/scripts/export_examples.py` must stay identical.
  - Regenerate them with the production keys (last done 2026-12-07 on Groq gpt-oss-120b; ~3 min, ~34K tokens). The script overwrites `examples.json` as it goes, so back it up first. Afterwards check each example's plan step: a "keyword fallback" means the planner was rate-limited, so re-run just that question and splice it in.
- **Data quality:** entities come from a 4B model and are noisy. Fix entity-name problems in `pipeline/normalize.py`, which handles aliases, generic names and abbreviation rules. Then re-run `normalize.py` and `rebuild.py`. Don't patch individual graph nodes.

## Frontend

- Next.js 16 with Cache Components enabled. **Read `frontend/AGENTS.md`** and the docs in `frontend/node_modules/next/dist/docs/` before writing Next.js code; the APIs differ from older versions.
- Client components that use `useSearchParams` or `useParams` must render inside `<Suspense>` (see `app/ask/page.tsx` and `app/paper/[id]/page.tsx`).
- The ESLint rule `react-hooks/set-state-in-effect` is enforced. Reset state by remounting with a `key`, not by calling setState at the top of an effect.
- The force graph needs `window`. `ForceGraphCanvas` is loaded with `dynamic(..., { ssr: false })` from `GraphView`.
- Design: "paper & ink" editorial look. Colors are tokens in `app/globals.css` (light + dark); serif headings use `font-serif` (Fraunces). Don't hardcode colors; use tokens like `bg-accent text-on-accent`.
- `components/reactbits/` is vendored from reactbits.dev (Threads, SpotlightCard, BlurText, CountUp), kept as published; `eslint.config.mjs` relaxes two React Compiler rules for that folder only. Site-specific wrappers live in `components/Motion.tsx`. Use animation sparingly; motion respects the OS reduce-motion setting.
- `public/stats.json` (coverage) is generated by `pipeline/export_stats.py`; `public/examples.json` by `backend/scripts/export_examples.py`.
- Pages: `/` (home), `/ask`, `/trends`, `/paper/[id]`, `/how-it-works` (pipeline, agent, eval table), `/about` (why, limits, credits), `/privacy` (privacy notice + terms, linked from the footer and the ask box). The favicon is `app/icon.svg`.
- **Legal/AI disclosure:** the ask box, every answer and the footer say answers are AI-generated. `/privacy` lists what is sent where (Groq; Gemini's free tier, which may train on prompts; arXiv/S2; Render/Vercel logs), the 7-day cache, the in-memory IP rate limit, no medical/legal advice, and 18+ (Gemini API terms). Keep it in step when providers, retention or logging change. **Ask the owner before changing any legal or privacy wording**, and update the matching row in the owner's Notion database "AI Legal Checklist".
- Next keeps visited pages alive (React Activity), so component state survives navigation: clear form state yourself where it matters (see `AskBox`).
- `components/Sidebars.tsx` (`WithSidebars`, `QuestionRail`, `LibraryPanel`, `PageOutline`) adds side columns at `xl` widths only; smaller screens are unchanged. Recent questions are stored per browser by `lib/recent.ts` (localStorage, read with `useSyncExternalStore`, `clearRecent()` behind the "Clear" button). They never reach the server, so visitors can't see each other's history.
- **No accounts, by the owner's decision (Dec 2026):** no sign-in or server-side history. It adds friction for visitors, needs a user database, and overlaps the owner's separate Groundwork project. Revisit only if history across devices is asked for.
- Motion that must not wait for JavaScript (the hero headline, entrances, shimmers, bar growth, the travelling dot) uses the `pw-*` CSS classes in `app/globals.css`, all disabled under `prefers-reduced-motion`. Keep the hero headline server-rendered text: it used to be a JS-triggered React Bits `BlurText` and stayed invisible until hydration.
- Don't add page crossfades with React's `<ViewTransition>`: browsers refuse view transitions in hidden tabs, and React surfaces it as "Transition was aborted … Document hidden" (it was tried and removed).
- Answer, Sources and the graph share one highlighted paper (`focus` in `AskView`/`HomeExample`): hovering a citation rings its node and dims the rest; hovering a paper node lights its citations but doesn't dim (that would get in the way of exploring). `ForceGraphCanvas` uses `autoPauseRedraw={false}` so highlights repaint after the layout settles.
- Graph interaction (`ForceGraphCanvas`): the mouse wheel must scroll the page, so wheel zoom needs Ctrl/Cmd (`enableZoomInteraction` filter; trackpad pinch sends Ctrl). There are + / − / Fit buttons and `MIN_ZOOM`/`MAX_ZOOM` limits, and node spacing scales with node count so small graphs don't scatter.
- `lib/useSmoothText.ts` reveals streamed answers at a steady pace (Groq sends a whole answer in about a second).
- **Testing in the browser pane:** when the Claude window isn't in view, the page gets 0 animation frames per second. The graph canvas stays blank, typed answers look stuck, and CSS animations freeze. That's a testing artifact, not a bug: check `requestAnimationFrame` actually ticks before concluding anything, and ask the owner to bring the window into view.

## Security (reviewed 2026-12-07; tracked in the owner's Notion "Security Checklist")

- Secrets: only in Render env vars and the git-ignored `.env.production`. Never prefix a secret with `NEXT_PUBLIC_`; the frontend's only env var is `NEXT_PUBLIC_API_URL`. GitHub secret scanning and push protection are on.
- `frontend/next.config.ts` `headers()` sets X-Frame-Options DENY, CSP `frame-ancestors 'none'`, nosniff and Referrer-Policy. Keep them when editing the config.
- Workflows run with `permissions: contents: read`; widen only for a job that truly needs to write.
- `main` has a `protect-main` ruleset (no force push, no deletion); pull requests are not required. Dependabot alerts and security updates are on: fix new alerts promptly (`npm audit fix` with npm 10 for the frontend).
- Google AI Studio keys get their tier from their Cloud project: keep the Gemini key's project without billing so it stays free. A billing "upgrade" prompt once moved an old project to paid; check AI Studio's API keys page if anything looks off. The current Gemini key is hidden in AI Studio's "Default Gemini Project" and can't be restricted; if it's rotated, create the new one in Cloud console and restrict it to the Generative Language API.
- Never log question text or visitor data (e.g. the agent-failure log in `api/chat.py` records only the error and whether it was a follow-up): `/privacy` doesn't list logs as a place questions are kept.

## Licensing and data terms (reviewed 2026-12-08)

- The code is MIT (`LICENSE`, Copyright (c) 2026 Adarsh Pradhan). Vendored React Bits in `frontend/components/reactbits/` is MIT + Commons Clause: keep its notice and don't strip attribution.
- arXiv metadata (titles, abstracts) is CC0. Semantic Scholar API data needs attribution with a link back to `https://www.semanticscholar.org/?utm_source=api` (README and About link it) and is licensed for non-commercial use only.
- `/privacy` has a "Legal basis and your rights" section (approved and live since 2026-12-08: legitimate interests, rights, US transfers, complaints); data requests go through GitHub issues with a no-personal-details note. The About page links Semantic Scholar as its terms require. The data breach procedure is in `docs/SECURITY.md`.
- If the project is ever sold, follow the owner's Notion "Sale & Handover Checklist": the published MIT code stays free for anyone, Semantic Scholar data and Gemini's free tier aren't suitable for commercial use, and the buyer creates all accounts and keys (never hand over the owner's keys).

## Style

- Match the existing code: short docstrings explaining *why*, comments only where intent isn't obvious, and type hints throughout the Python.
- Run `pytest` (backend) and `npm run lint && npm run build` (frontend) before saying work is done.
- Keep `docs/` in step with the code: a change to endpoints, events, schema, config, integrations, security or known problems updates the matching doc (`docs/API.md`, `DATABASE.md`, `INTEGRATIONS.md`, `SECURITY.md`, `DEBUGGING.md`, ...). The owner tracks the docs in the Notion "Project Docs Checklist".
