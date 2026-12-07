# MCP connection

**PaperWeave doesn't use or expose MCP (Model Context Protocol) today.** This page records that decision and how MCP could be added.

## Why not now

- The agent's tools (graph queries, hybrid search, live arXiv) are plain Python functions inside the backend, chosen by code from a JSON plan. They don't need a protocol between processes.
- Free-tier hosting (one 512 MB Render instance) favours one process with no extra servers.
- Small free models are unreliable at open-ended tool calling, which is what MCP clients usually rely on.

## Development-time MCP (not part of the app)

The owner's AI coding setup uses MCP connectors while building the project, for example Notion (progress page, checklists) and the browser preview. They have no access to production and nothing in the repo depends on them.

## If MCP is added later

**Option A: expose PaperWeave as an MCP server**, so other AI assistants can query the library.

- Wrap read-only functions as MCP tools: `search_papers(query, min_year)`, `paper(arxiv_id)`, `lineage(method)`, `compare(methods)`, `trends(field)`.
- Run it as a separate small service, or add an MCP endpoint (streamable HTTP) to the FastAPI app.
- Keep every tool read-only, reuse `stores.read()` and `cypher_guard`, and never expose LLM-written Cypher to outside callers.
- Add authentication (an API key per client) and its own rate limit; the public site's per-IP limit isn't enough.
- Document each tool's inputs and outputs in [API.md](API.md).

**Option B: let the agent call external MCP servers** (e.g. a full-text paper reader).

- Add each as a tool chosen by code from the plan, not by the LLM free-form.
- Treat everything it returns as untrusted data; keep citations checked against evidence.
- Check the server's own free-tier limits and data terms ([INTEGRATIONS.md](INTEGRATIONS.md)).

Before either: update [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md) and the Notion Security Checklist.
