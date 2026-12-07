# Setup

Run PaperWeave locally, then (optionally) deploy it. Production deployment step by step: [DEPLOY.md](DEPLOY.md).

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Python | 3.12+ (3.14 works locally; Docker uses 3.12) | repo venv at `.venv/` |
| Node.js | 22 (CI) | npm 10 for the lock file |
| Docker Desktop | any | local Neo4j + Qdrant |
| Ollama | any | only for entity extraction or a fully local agent; models in `D:\Ollama Storage` on the owner's PC |

## 1. Clone and configure

```bash
git clone https://github.com/Adarsh619/paperweave.git
cd paperweave
cp .env.example .env                  # local defaults work as-is
cp frontend/.env.example frontend/.env.local   # NEXT_PUBLIC_API_URL=http://localhost:8010
```

Optional keys in `.env`: `GROQ_API_KEY` (fast answers), `GOOGLE_API_KEY` (backup), `S2_API_KEY` (faster pipeline). Without LLM keys the agent uses Ollama (`qwen3:4b-instruct`) and answers take 1–2 minutes.

## 2. Databases

```bash
docker compose up -d            # Neo4j :7474/:7687 (neo4j / paperweave-dev), Qdrant :6333
python -m venv .venv
.venv/Scripts/pip install -r pipeline/requirements.txt
.venv/Scripts/python pipeline/rebuild.py --fresh   # load the committed data/ snapshot (no API calls)
.venv/Scripts/python pipeline/check_graph.py
.venv/Scripts/python pipeline/check_search.py      # expects 7/7
```

(On Linux/macOS use `.venv/bin/` instead of `.venv/Scripts/`.)

## 3. Backend

```bash
cd backend
../.venv/Scripts/pip install -r requirements.txt pytest
../.venv/Scripts/python -m pytest -q                              # 73 tests, no services needed
../.venv/Scripts/python -m uvicorn app.main:app --reload --port 8010
```

Port 8010, because 8000 is used by another project on the owner's PC. Check: http://localhost:8010/health.

## 4. Frontend

```bash
cd frontend
npm ci
npm run dev        # http://localhost:3000 (matches the default CORS_ORIGINS)
```

## 5. Rebuilding the data (rare)

```bash
bash pipeline/build_all.sh   # fetch -> citations -> extract -> normalize -> rebuild -> stats -> checks
```

Unattended and resumable, but long: Semantic Scholar rate limits plus ~17 hours of Ollama extraction for ~9K papers.

## 6. Production

Production values live in the git-ignored `.env.production` (never print or commit them). To run a script against production:

```bash
set -a && . <(tr -d '\r' < .env.production) && set +a
```

Services and their setup: [DEPLOY.md](DEPLOY.md) and [INTEGRATIONS.md](INTEGRATIONS.md).

## Useful commands

| Task | Command (from `backend/` unless noted) |
|---|---|
| Ask the agent from the terminal | `../.venv/Scripts/python -m app.agent.graph "Compare GraphRAG and RAPTOR"` |
| Run evals | `../.venv/Scripts/python -m evals.run_eval [--answers] [--only C01,M02]` |
| Regenerate home examples | `../.venv/Scripts/python scripts/export_examples.py` (back up `frontend/public/examples.json` first) |
| Coverage stats | `.venv/Scripts/python pipeline/export_stats.py` (repo root) |
| Frontend checks | `npm run lint && npm run build` (from `frontend/`) |
