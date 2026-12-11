from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from .config import settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Small in-process limiter suitable for the single-instance MVP.

    Production deployments behind multiple workers should use a shared limiter
    such as Redis. This still protects a solo-hosted instance from accidental
    and basic abusive traffic.
    """

    def __init__(self, app):
        super().__init__(app)
        self.window_seconds = 60
        self.general_limit = 180
        self.admin_limit = 12
        self._requests: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if not settings.rate_limit_enabled or not request.url.path.startswith("/api"):
            return await call_next(request)

        client = request.client.host if request.client else "unknown"
        is_admin = request.url.path.startswith("/api/admin")
        bucket = "admin" if is_admin else "public"
        limit = self.admin_limit if is_admin else self.general_limit
        now = time.monotonic()
        key = (f"{bucket}:{client}", bucket)
        queue = self._requests[key]

        while queue and now - queue[0] > self.window_seconds:
            queue.popleft()
        if len(queue) >= limit:
            retry_after = max(1, int(self.window_seconds - (now - queue[0])))
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Too many requests. Please slow down and try again shortly.",
                    "retry_after": retry_after,
                },
                headers={"Retry-After": str(retry_after)},
            )
        queue.append(now)
        return await call_next(request)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        return response
