"""API tests with the databases and agent replaced by fakes, so they run without Docker or an LLM."""

import json

import pytest
from fastapi.testclient import TestClient

from app import main
from app.api import chat
from app.cache import AnswerCache
from app.ratelimit import RateLimiter


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(chat, "cache", AnswerCache(tmp_path / "c.sqlite", ttl_s=60))
    monkeypatch.setattr(chat, "limiter", RateLimiter(limit=2))
    return TestClient(main.app)


def parse_sse(body: str) -> list[tuple[str, dict]]:
    events = []
    for block in body.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


def test_health_ok_touches_both_databases(client, monkeypatch):
    monkeypatch.setattr(main, "check_databases", lambda: {"papers": 500, "vectors_ok": True})
    resp = client.get("/health")
    assert resp.status_code == 200 and resp.json()["status"] == "ok"


def test_health_degraded_when_a_database_fails(client, monkeypatch):
    monkeypatch.setattr(main, "check_databases", lambda: {"papers": 500, "qdrant_error": "ConnectError"})
    resp = client.get("/health")
    assert resp.status_code == 503 and resp.json()["status"] == "degraded"


def fake_agent(calls):
    async def agent_events(question, history):
        calls.append(question)
        yield "step", {"node": "plan", "message": "Planned"}
        yield "token", {"text": "Hel"}
        yield "answer", {"text": "Hello [2005.11401]"}
        yield "citations", [{"arxiv_id": "2005.11401"}]
        yield "subgraph", {"nodes": [], "links": []}
    return agent_events


def test_chat_streams_events_then_replays_from_cache(client, monkeypatch):
    calls = []
    monkeypatch.setattr(chat, "agent_events", fake_agent(calls))

    first = parse_sse(client.post("/api/chat", json={"question": "What is RAG?"}).text)
    assert [e for e, _ in first] == ["step", "token", "answer", "citations", "subgraph", "done"]
    assert first[-1][1] == {"cached": False}

    second = parse_sse(client.post("/api/chat", json={"question": "what is rag"}).text)
    assert calls == ["What is RAG?"]  # agent not run again
    assert "token" not in [e for e, _ in second]
    assert second[-1][1] == {"cached": True}


def test_rate_limit_applies_to_new_questions_only(client, monkeypatch):
    monkeypatch.setattr(chat, "agent_events", fake_agent([]))
    for q in ("question one", "question two"):
        assert client.post("/api/chat", json={"question": q}).status_code == 200
    assert client.post("/api/chat", json={"question": "question three"}).status_code == 429
    assert client.post("/api/chat", json={"question": "question one"}).status_code == 200  # cached


def test_chat_validates_input(client):
    assert client.post("/api/chat", json={"question": "x"}).status_code == 422
    assert client.post("/api/chat", json={"question": "x" * 501}).status_code == 422


def test_agent_failure_becomes_error_event_and_is_not_cached(client, monkeypatch):
    async def broken(question, history):
        yield "step", {"node": "plan", "message": "Planned"}
        raise RuntimeError("LLM down")

    monkeypatch.setattr(chat, "agent_events", broken)
    events = parse_sse(client.post("/api/chat", json={"question": "Will this fail?"}).text)
    assert events[-1][0] == "error"
    assert chat.cache.get("Will this fail?") is None


def test_paper_id_is_validated(client):
    assert client.get("/api/papers/not-an-id").status_code == 422


def test_follow_ups_pass_history_and_skip_the_cache(client, monkeypatch):
    seen = []

    async def agent_events(question, history):
        seen.append(history)
        yield "answer", {"text": "ok"}

    monkeypatch.setattr(chat, "agent_events", agent_events)
    turn = {"question": "Compare GraphRAG and RAPTOR", "answer": "GraphRAG ... RAPTOR ..."}
    for _ in range(2):
        events = parse_sse(client.post("/api/chat", json={"question": "Which is newer?", "history": [turn]}).text)
        assert events[-1] == ("done", {"cached": False})
    assert seen == [[turn], [turn]]  # ran twice: follow-ups are never served from cache
    assert chat.cache.get("Which is newer?") is None


def test_llm_rate_limits_get_a_busy_message_not_a_generic_error(client, monkeypatch):
    class RateLimitError(Exception):
        pass

    async def agent_events(question, history):
        raise RateLimitError("Error code: 429 - tokens per day")
        yield  # pragma: no cover - makes this an async generator

    monkeypatch.setattr(chat, "agent_events", agent_events)
    events = parse_sse(client.post("/api/chat", json={"question": "What is RAG?"}).text)
    assert events == [("error", {"message": chat.BUSY})]


def test_trends_are_computed_once_per_field(client, monkeypatch):
    from app.api import papers

    calls = []
    monkeypatch.setattr(papers.graph_query, "trends", lambda f, t, y: calls.append(f) or {"field": f})
    papers._trends.cache_clear()
    try:
        for field in ["Physics", "Physics", None]:
            assert client.get("/api/trends", params={"field": field} if field else {}).json() == {"field": field}
    finally:
        papers._trends.cache_clear()
    assert calls == ["Physics", None]


def test_spoofed_forwarded_for_cannot_dodge_the_rate_limit(client, monkeypatch):
    """A script that writes a new X-Forwarded-For each time is still one visitor to Cloudflare."""
    monkeypatch.setattr(chat, "agent_events", fake_agent([]))
    for i, q in enumerate(("question one", "question two", "question three")):
        headers = {"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": f"10.0.0.{i}"}
        status = client.post("/api/chat", json={"question": q}, headers=headers).status_code
        assert status == (429 if i == 2 else 200)


@pytest.mark.parametrize("headers,ip", [
    ({"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "1.2.3.4"}, "203.0.113.7"),
    ({"X-Forwarded-For": "6.6.6.6, 198.51.100.2"}, "198.51.100.2"),  # first entry is client-written
    ({}, "testclient"),
])
def test_client_ip_uses_only_proxy_written_addresses(headers, ip):
    from starlette.requests import Request

    scope = {"type": "http", "headers": [(k.lower().encode(), v.encode()) for k, v in headers.items()],
             "client": ("testclient", 50000)}
    assert chat.client_ip(Request(scope)) == ip


def test_health_retries_a_database_once(monkeypatch):
    """One dropped request (Qdrant Cloud, Dec 2026) mustn't turn into a 503 and a Render failure alert."""
    monkeypatch.setattr(main, "HEALTH_RETRY_S", 0)
    monkeypatch.setattr(main.stores, "read", lambda q: [{"n": 9153}])
    calls = []

    class FlakyQdrant:
        def scroll(self, *a, **k):
            calls.append(1)
            if len(calls) == 1:
                raise ConnectionError("dropped")
            return [object()], None

    monkeypatch.setattr(main.stores, "qdrant", lambda: FlakyQdrant())
    assert main.check_databases() == {"papers": 9153, "vectors_ok": True}
    assert len(calls) == 2

    class DownQdrant:
        def scroll(self, *a, **k):
            raise ConnectionError("down")

    monkeypatch.setattr(main.stores, "qdrant", lambda: DownQdrant())
    assert main.check_databases()["qdrant_error"] == "ConnectionError"
