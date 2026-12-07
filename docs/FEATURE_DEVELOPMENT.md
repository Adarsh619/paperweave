# Feature development

How to add or change a feature in PaperWeave without breaking the live site or the free tiers.

## Workflow

1. **Agree what and why.** Write a short note (goal, non-goals, who it's for). Bigger features get a plan in `docs/` first.
2. **Find what already exists.** Reuse helpers, components and patterns (see [ARCHITECTURE.md](ARCHITECTURE.md) code map). Don't add a dependency for a few lines.
3. **Build the smallest complete version**, including every caller, test and type the change touches.
4. **Test locally** (below), then check it in the browser at desktop and phone widths.
5. **Update the docs** this change affects (this folder, `README.md`, `CLAUDE.md`).
6. **Commit and push only when the owner asks.** Pushing to `main` auto-deploys Vercel and Render, so treat a push as a release.
7. **Check the live site** after the deploy, then record the change in the Notion progress page.

## Where things go

| Change | Files |
|---|---|
| New question type (intent) | `agent/state.py` (`Intent`), `agent/prompts.py` (`PLANNER`), `agent/nodes.py` (`retrieve`, `heuristic_plan`), maybe `tools/cypher_templates.py`; tests in `tests/test_planner.py` |
| New graph query | `tools/cypher_templates.py` + a function in `tools/graph_query.py` returning `GraphResult` facts |
| New API endpoint | `api/*.py`, registered in `main.py`; keep it read-only and cheap; document in [API.md](API.md) |
| New SSE event or field | `api/chat.py` **and** `frontend/lib/types.ts` together |
| New page | `frontend/app/<route>/page.tsx`; client components using `useSearchParams`/`useParams` go inside `<Suspense>` |
| New example question | `EXAMPLE_QUESTIONS` in `frontend/lib/examples.ts` **and** `QUESTIONS` in `backend/scripts/export_examples.py` (must match), then regenerate `examples.json` |
| Entity name fixes | `pipeline/normalize.py`, then `normalize.py` + `rebuild.py`; never patch nodes by hand |
| Search index layout | `pipeline/qdrant_store.py` **and** `backend/app/tools/vector_search.py` together |
| New LLM or provider | `agent/llm.py` chains + `config.py`; keep `provider_names()` client-free |
| Legal or privacy wording | ask the owner first; update `/privacy` and the Notion "AI Legal Checklist" |

## Rules that keep it working

- **Free tiers:** each question costs ~2.8K Groq tokens; don't add LLM calls per request without measuring. Anything on `/health` runs ~430 times a day: keep it allocation-free.
- **The LLM plans, code acts:** don't switch to free-form tool calling.
- **Frontend:** Next.js 16 with Cache Components. Read `frontend/AGENTS.md` and the bundled docs first. Reset state by remounting with a `key`, not setState in an effect (lint rule). Use design tokens, never raw colors ([DESIGN.md](DESIGN.md)). Motion must respect reduced motion.
- **Dependencies:** backend requirements are minimum versions, so new upstream releases can break CI; cap a culprit with a `shortcut:` comment. Frontend is pinned by `package-lock.json` (regenerate with npm 10).
- **Security:** keys stay on the server; database access stays read-only ([SECURITY.md](SECURITY.md)).

## Definition of done

- `pytest` passes (backend) and `npm run lint && npm run build` pass (frontend).
- New non-trivial logic has a test.
- Checked in the browser (desktop + phone, light + dark if visual).
- Docs updated; CI green after push; live site checked.
