# Debugging

Where to look first, and the problems already seen with their fixes.

## First checks

1. **`/health`**: `https://paperweave-api.onrender.com/health`. 200 lists paper count and models; 503 shows `neo4j_error` or `qdrant_error`.
2. **Render logs** (dashboard -> `paperweave-api` -> Logs): `/health` logs why a database check failed; the agent logs failures with a traceback but not the question (privacy); reproduce with the same question locally.
3. **Render Events / Metrics**: restarts, "out of memory", the memory graph (should stay flat at ~170–180 MB).
4. **GitHub Actions**: CI and keep-warm runs.
5. **Browser devtools**: Network (the `/api/chat` event stream), Console.
6. **Provider dashboards**: Groq usage, AI Studio rate limits, Aura console, Qdrant console.

Reproduce locally where you can: `../.venv/Scripts/python -m app.agent.graph "your question"` prints every agent step.

## Known problems

| Symptom | Cause | Fix |
|---|---|---|
| "Waking up the server" for ~a minute | Render free instance slept (no pings) | check UptimeRobot points at `/health` of the API, not the Vercel site; keep-warm needs the `BACKEND_URL` repo variable |
| Render deploy times out on health checks | bad database URL (e.g. trailing space in `QDRANT_URL` -> `LocationParseError`) | read the `/health` warning in the logs; temporarily set the health check path to `/` to get the service up |
| Render emails "server failure" / `/health` 503 with `qdrant_error` | Qdrant Cloud (free) dropped a request (seen Dec 2026) | `/health` now retries each database once after 2 s; if it still fails, check the Qdrant Cloud console and the `health:` log line |
| `/health` 503 with `neo4j_error` | AuraDB paused after 3 idle days, or wrong user (it's the instance ID, not `neo4j`) | resume in the Aura console; check env vars |
| "PaperWeave is at its free-tier AI limit" | every model rate-limited (8K tokens/min or 200K/day per Groq model) | wait; check Groq usage; don't run full evals on the production key |
| Errors after a provider change | model retired | `pick()` swaps it within 6 h; `/health` shows current models; override with env vars |
| Gemini reply looks like a list / empty | newer Gemini returns content parts | read `.text`, not `.content` |
| Citations like 【2005.11401】 dropped | model used CJK brackets | `citations.py` maps them to [ ] |
| Render "exceeded memory limit" | something allocating per request; once, `/health` built 3 LLM clients per call | measure in Docker with `--memory 512m --cpus 0.1`; keep `/health` allocation-free |
| CI fails with no backend change | an upstream release (e.g. `opentelemetry-api` 1.46 broke FastAPI telemetry) | diff "Successfully installed" versions between green and red runs; cap the culprit with a `shortcut:` comment |
| `npm ci` fails in CI | lock file made with npm 11 | regenerate with npm 10 (`npx npm@10 install`) |
| Hero or content invisible until JS loads | entrance animation triggered by JavaScript | use the `pw-*` CSS classes |
| "Transition was aborted ... Document hidden" | React ViewTransition in a hidden tab | don't use page crossfades |
| Graph blank or animations frozen in the browser pane | the pane is hidden, 0 frames per second | bring the window into view; check `requestAnimationFrame` ticks |
| Lint: "Cannot access refs during render" | closures over refs built during render | move them into a small component |
| Planner shows "keyword fallback" | router LLM rate-limited | harmless; re-run if it was for saved examples |
| A general question is declined | library has no close match (< 0.5) | expected: answers come only from the papers |
| Local npm broken after an interrupted install | half-written `node_modules` | delete `node_modules` and `.next`, `npm ci` |

## Measuring memory like Render

```bash
docker build -t paperweave-api backend
docker run --rm -p 8010:8000 --memory 512m --cpus 0.1 --env-file .env.production paperweave-api
docker stats   # watch while calling /health in a loop
```

## When stuck

Write down the symptom, the exact error line and what changed since it last worked (deploy, dependency, provider). Change one thing at a time and verify on the live site after each deploy.
