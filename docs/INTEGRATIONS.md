# Integrations

Every outside service PaperWeave uses, what it's for, its free-tier limits and what happens when it fails. Account setup steps: [DEPLOY.md](DEPLOY.md). All are free tiers with no billing linked.

| Service | Used for | Limits that matter | If it fails or runs out |
|---|---|---|---|
| **Groq** | answer LLM `openai/gpt-oss-120b`; router LLM `qwen/qwen3.8-27b` | 8K tokens/min and 200K tokens/day **per model**; ~2.8K tokens per question | next model in the chain; wait 8 s + 15 s and retry; then the "busy" message |
| **Google Gemini** (AI Studio key) | backup LLM `gemini-3.5-flash-lite` | 15 requests/min, 500/day; free tier: Google may use prompts to improve its products | busy message; keep its project without billing |
| **Ollama** (local) | entity extraction `qwen3:4b-instruct`; agent fallback when no keys are set | owner's GPU; ~11 s per paper | pipeline resumes on re-run |
| **Neo4j AuraDB Free** | knowledge graph | 200K nodes / 400K relationships; pauses after 3 idle days | `/health` returns 503; resume in the Aura console; `rebuild.py` restores from `data/` |
| **Qdrant Cloud Free** | hybrid search with cloud inference | 1 GB; suspended after 1 idle week | `/health` returns 503; `rebuild.py` restores |
| **Semantic Scholar API** | paper metadata, citations, topic volumes (pipeline) | slow without `S2_API_KEY`; results cached in `data/.s2_cache/` | pipeline retries and resumes |
| **arXiv API** | live search for "latest papers" questions; paper links | rate-limited | falls back to Semantic Scholar search |
| **Render** | backend Docker service, auto-deploy from `main` | 512 MB, ~0.1 CPU, sleeps after 15 min idle, 750 h/month in its own workspace | kept awake by pings; cold start shows a "waking up" banner |
| **Vercel** | frontend, auto-deploy from `main` | free hobby plan | the site never sleeps |
| **UptimeRobot** | pings `/health` every 5 min (keeps Render, AuraDB and Qdrant active) | 50 monitors | GitHub "Keep warm" workflow is the backup |
| **GitHub** | code, CI (`ci.yml`), keep-warm (`keep-warm.yml`), Dependabot, secret scanning | scheduled runs may be delayed or disabled after 60 days without activity | UptimeRobot covers keep-warm |
| **Notion** (owner's workspace) | progress page and checklists, via the AI coding assistant | none | development only, not part of the app |

## Model churn

Providers retire models every few weeks. `llm.pick()` reads each provider's live model list at startup and every 6 hours and swaps a retired model for the best one available. `/health` lists the models currently in use. Override with `GROQ_ANSWER_MODEL`, `GROQ_ROUTER_MODEL` and `GEMINI_MODEL`.

## Data terms

- Groq: no training on API data; no retention by default.
- Gemini free tier: prompts may be used to improve Google products and read by human reviewers (disclosed on `/privacy`).
- arXiv: "Thank you to arXiv for use of its open access interoperability" is shown on About.
- Paper titles and abstracts belong to their authors; answers summarize and link to the originals.

## Adding an integration

Check its free-tier limits, data and age terms, and failure behaviour first; add a row here, its key to [SECURITY.md](SECURITY.md) and the Notion Security Checklist, and disclose it on `/privacy` if user questions reach it (ask the owner first).
