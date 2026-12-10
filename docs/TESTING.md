# Testing & QA

Four layers: unit tests, pipeline checks, answer-quality evals, and manual checks in the browser. CI runs the first and the frontend build on every push.

## 1. Backend unit tests (pytest)

```bash
cd backend && ../.venv/Scripts/python -m pytest -q     # 74 tests, ~10 s
```

No database or LLM is needed: tests replace them with fakes.

| File | Covers |
|---|---|
| `test_api.py` | SSE streaming, cache replay, rate limit (429 + Retry-After), busy message, spoofed `X-Forwarded-For`, `client_ip`, trends cached once per field, `/health` retrying a database once |
| `test_cache_ratelimit.py` | answer cache expiry, sliding-window limit, forgetting IPs after the window |
| `test_citations.py` | citation repair/removal, 【id】 normalization |
| `test_cypher_guard.py` | write/procedure rejection, LIMIT enforcement |
| `test_llm.py` | fallback order, retired-model swaps (`pick`), refresh, `provider_names` builds no clients, wait-and-retry |
| `test_planner.py` | keyword fallback planner, off-topic routing and decline |
| `test_trends.py` | growth and share calculations |

## 2. Frontend checks

```bash
cd frontend && npm run lint && npm run build
```

ESLint includes the React Compiler rules (e.g. no setState at the top of an effect). The build type-checks every page.

## 3. CI (`.github/workflows/ci.yml`)

On every push to `main` and every pull request: backend `pip install` + `pytest` on Python 3.12, frontend `npm ci` + lint + build on Node 22. Read-only token. A failure with no backend change usually means an upstream release broke something (see [DEBUGGING.md](DEBUGGING.md)).

## 4. Pipeline checks

```bash
.venv/Scripts/python pipeline/check_graph.py    # counts, orphan entities, AuraDB limits
.venv/Scripts/python pipeline/check_search.py   # expects 7/7 test queries in hybrid top 5
```

Run after every `rebuild.py`.

## 5. Answer-quality evals

`backend/evals/golden.jsonl` holds 43 questions: 30 AI (10 lookup, 10 multi-hop, 10 comparison), 10 physics & math, 3 off-topic. `run_eval.py` compares the agent with vector-only RAG.

```bash
cd backend
../.venv/Scripts/python -m evals.run_eval              # retrieval only: context recall, hit rate (cheap)
../.venv/Scripts/python -m evals.run_eval --answers    # also citation recall (uses LLM quota)
../.venv/Scripts/python -m evals.run_eval --only C01,M02
```

Latest results (`evals/results.md`): context recall 71% -> 82%, citation recall 69% -> 78%, comparisons 65% -> 92%, multi-hop 32% -> 42%, off-topic declined 3/3.

**Quota warning:** a full `--answers` run with the production Groq key uses the day's 200K tokens and starves the live site. Run retrieval-only, or split `--answers` into nightly batches with `--only`.

## 6. Manual QA (before calling a change done)

- Browser preview at desktop and phone (375 px) widths; light and dark if visual.
- Ask a lookup, a comparison, a follow-up and an off-topic question; check steps, citations and the graph.
- Home example plays to the end; `/trends`, `/paper/[id]`, `/privacy` load.
- Reduced motion: nothing stays hidden.
- After deploy: `/health` is 200 and lists the models; the live site shows the change.

**Browser-pane caveat:** when the AI assistant's window isn't in view, the page gets 0 animation frames. The graph canvas stays blank and animations freeze. Check `requestAnimationFrame` actually ticks before calling it a bug.
