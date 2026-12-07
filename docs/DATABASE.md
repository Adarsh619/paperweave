# Database

PaperWeave has three stores. None holds user data except the short-lived answer cache.

| Store | Holds | Written by | Read by |
|---|---|---|---|
| Neo4j (AuraDB Free in production) | the knowledge graph | `pipeline/load_neo4j.py` (via `rebuild.py`) | backend, read-only |
| Qdrant (Qdrant Cloud Free) | the hybrid search index | `pipeline/load_qdrant.py` | backend, read-only |
| SQLite `backend/.cache/answers.sqlite` | cached answers, 7 days | backend | backend |

The source of truth for the first two is the committed snapshot in `data/`.

## Snapshot files (`data/`)

| File | One line per | Made by |
|---|---|---|
| `papers.jsonl` | paper: arxiv_id, title, abstract, authors, year, venue, citation counts, links, topics | `fetch_papers.py` |
| `citations.jsonl` | citation inside the library: `{source, target}` | `fetch_citations.py` |
| `topic_stats.jsonl` | field-wide paper counts per topic and year (Semantic Scholar totals) | `fetch_papers.py` |
| `entities_raw.jsonl` | the LLM's raw extraction per paper | `extract_entities.py` |
| `entities.jsonl` | cleaned methods, datasets, tasks, improves_on per paper | `normalize.py` |
| `entity_index.jsonl` | every entity with the spellings merged into it (for review) | `normalize.py` |

## Neo4j graph

Schema: `pipeline/schema.cypher` (idempotent; applied by the loader).

| Node | Key | Notes |
|---|---|---|
| `Paper` | `arxiv_id` (unique) | title, abstract, year (indexed), venue, citation_count, abs_url, pdf_url; full-text index on title + abstract |
| `Author` | `name` (unique) | |
| `Method`, `Dataset`, `Task` | `name` (unique) | from LLM extraction, normalized |
| `Topic` | `name` (unique) | `years[]` and `counts[]`: field-wide volume, used by trends |
| `Field` | `name` (unique) | AI, CS, physics, math |

| Relationship | Meaning |
|---|---|
| `(Author)-[:WROTE {position}]->(Paper)` | authorship |
| `(Paper)-[:CITES]->(Paper)` | citation inside the library |
| `(Paper)-[:PROPOSES]->(Method)` | the paper introduces the method |
| `(Paper)-[:USES]->(Method)` | the paper builds on an existing method |
| `(Paper)-[:EVALUATES_ON]->(Dataset)` | benchmark used |
| `(Paper)-[:ADDRESSES]->(Task)` | research problem |
| `(Method)-[:IMPROVES_ON]->(Method)` | method lineage |
| `(Paper)-[:IN_TOPIC]->(Topic)-[:PART_OF]->(Field)` | coverage and trends |

**Size:** about 126K nodes and 333K relationships, inside AuraDB Free's 200K / 400K. `rebuild.py` estimates counts before loading and refuses if a limit would be exceeded (fallback: store authors as a property instead of nodes).

**Access rules:** every query goes through `stores.read()`: a READ transaction with a 10 s timeout. LLM-written Cypher must also pass `tools/cypher_guard.check()` (one read query, no writes or procedures, LIMIT enforced). Production AuraDB's username is the instance ID, not `neo4j`.

## Qdrant index

Layout shared by `pipeline/qdrant_store.py` and `backend/app/tools/vector_search.py`; change both together.

- Collection `papers` (`QDRANT_COLLECTION`), one point per paper (title + abstract).
- Vectors: `dense` = MiniLM `all-MiniLM-L6-v2` (384 dims, cosine); `bm25` = sparse `Qdrant/bm25` with IDF.
- Search runs both and merges with Reciprocal Rank Fusion.
- Payload: arxiv_id, title, abstract, authors, year, venue, citation_count, abs_url, pdf_url, methods, datasets, tasks, topics. Indexed: arxiv_id, year, methods, datasets.
- Locally, fastembed embeds the text; on Qdrant Cloud set `QDRANT_CLOUD_INFERENCE=true` so the server embeds it.

## Answer cache (SQLite)

- Table `answers(key TEXT PRIMARY KEY, events TEXT, created REAL)`.
- `key` = SHA-256 of the normalized question; `events` = the streamed events (steps, answer, citations, subgraph). No IP or visitor data.
- Expires after `CACHE_TTL_S` (7 days). Follow-ups are never cached. The disk is wiped on every Render restart.

## Rebuild and recovery

```bash
.venv/Scripts/python pipeline/rebuild.py --fresh   # wipe and reload both databases from data/
.venv/Scripts/python pipeline/check_graph.py      # counts, orphans, sanity checks
.venv/Scripts/python pipeline/check_search.py     # expects 7/7 in hybrid top 5
```

Point `.env` at production (see [SETUP.md](SETUP.md)) to rebuild AuraDB and Qdrant Cloud. Fix entity names in `normalize.py`, then re-run `normalize.py` and `rebuild.py`; never patch graph nodes by hand.
