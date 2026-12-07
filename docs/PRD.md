# PRD: PaperWeave

Product requirements. For how it is built, see [ARCHITECTURE.md](ARCHITECTURE.md); for the original plan and build schedule, [PLAN.md](PLAN.md).

## Problem

Research questions often span many papers: *"What improved on RAG, and which datasets did those papers use?"* or *"Compare GraphRAG, RAPTOR and HippoRAG."* Chatbots answer fluently but can't show where claims come from. Search engines list papers but not how they connect. Plain vector RAG retrieves similar abstracts but can't follow links between papers, methods and datasets.

## Users

- **Students** learning a research area and its lineage.
- **Researchers and engineers** checking what built on what, and who evaluated on which benchmark.
- **Hiring managers and reviewers** looking at the owner's portfolio: the project must be live, fast and easy to understand.

## Goals

1. Answer research questions with **every claim cited** to a real arXiv paper, and every citation checked against the retrieved evidence.
2. Follow **connections** (citations, methods, datasets, method lineage) that vector search alone misses, and show the graph behind each answer.
3. Cover **AI, computer science, physics and math**: 9,153 influential papers across 30 topics (2017–2026).
4. Report **trends as measurements** from the data (topic growth, rising methods, breakout papers), never forecasts.
5. Run **24/7 on free tiers only**, with no paid APIs or hosting.

## Non-goals

- Uploading your own PDFs or chatting with documents (the owner's separate Groundwork project does this).
- Full-text reading of papers: PaperWeave uses abstracts and metadata.
- General knowledge, coding help, news, or medical/legal/financial advice: these are declined.
- User accounts, sign-in or saved history across devices (owner decision, Dec 2026).
- Forecasts or opinions about where research is heading.

## Anti-goals (would be a failure even if it works)

- Invented citations, or answers that look sourced but aren't.
- Surprise bills: any feature that needs a card on file.
- Collecting personal data that isn't needed.

## Features

| Feature | Where |
|---|---|
| Ask a question; see the agent's steps live, a streamed cited answer, sources and an interactive graph | `/`, `/ask` |
| Follow-up questions that use the last 3 turns | `/ask` |
| Paper pages: metadata, methods, datasets, citations in the library, neighborhood graph | `/paper/[id]` |
| Trends by field: fastest-growing topics, rising methods, breakout papers | `/trends` |
| Saved example answers that play without the backend | home page "See it in action" |
| Recent questions, stored only in the visitor's browser | sidebars |
| How it works, About, Privacy & terms | `/how-it-works`, `/about`, `/privacy` |

## Success measures

- **Answer quality** (evals on 43 golden questions, agent vs vector-only RAG): context recall 71% → 82%, citation recall 69% → 78%, comparisons 65% → 92%. Multi-hop (42%) is the known weak spot.
- **Off-topic handling:** 3/3 off-topic questions declined.
- **Availability:** backend kept awake by UptimeRobot (every 5 min); `/health` stays 200.
- **Cost:** ₹0 / $0 per month.
- **Capacity:** about 400–600 questions a day on free tiers.

## Constraints

- Free tiers: Groq (8K tokens/min, 200K tokens/day per model), Gemini Flash-Lite (15 requests/min, 500/day), Render (512 MB, ~0.1 CPU), AuraDB Free (200K nodes, 400K relationships), Qdrant Cloud Free (1 GB).
- Per-visitor limit of 15 new questions an hour.
- Data is a committed snapshot, refreshed manually.

## Open questions / future

- Better multi-hop answers need better entity extraction (bigger local model).
- Citation recall on Groq hasn't been measured (needs ~2 days of free quota).
- Accounts only if visitors ask for history across devices.
