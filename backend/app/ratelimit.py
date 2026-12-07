"""Per-IP sliding-window rate limit, in memory (one backend instance on Render)."""

import threading
import time
from collections import defaultdict, deque


class RateLimiter:
    def __init__(self, limit: int, window_s: float = 3600):
        self.limit, self.window_s = limit, window_s
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self._last_sweep = 0.0

    def check(self, key: str, now: float | None = None) -> tuple[bool, int]:
        """Record a hit if allowed. Returns (allowed, seconds until the next slot frees up)."""
        now = time.monotonic() if now is None else now
        with self._lock:
            # Forget visitors with no hits left in the window, so IPs aren't kept past the hour.
            if now - self._last_sweep >= self.window_s:
                self._hits = defaultdict(deque, {k: v for k, v in self._hits.items() if v and now - v[-1] < self.window_s})
                self._last_sweep = now
            hits = self._hits[key]
            while hits and now - hits[0] >= self.window_s:
                hits.popleft()
            if len(hits) >= self.limit:
                return False, int(self.window_s - (now - hits[0])) + 1
            hits.append(now)
            return True, 0
