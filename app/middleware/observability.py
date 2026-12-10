import logging
import time
import uuid
from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = logging.getLogger("api.observability")


class RequestObservabilityMiddleware:
    """Pure ASGI middleware attaching X-Request-ID and X-Process-Time-Ms to every HTTP response."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start_time = time.perf_counter()

        # Reuse incoming X-Request-ID if present, otherwise generate a new UUIDv4
        incoming_headers = dict(scope.get("headers", []))
        raw_req_id = incoming_headers.get(b"x-request-id")
        request_id = raw_req_id.decode("latin-1") if raw_req_id else str(uuid.uuid4())

        # Save request_id in scope state so downstream routes/loggers can read it
        scope.setdefault("state", {})["request_id"] = request_id

        async def send_with_observability(message: Message) -> None:
            if message["type"] == "http.response.start":
                elapsed_ms = (time.perf_counter() - start_time) * 1000
                formatted_ms = f"{elapsed_ms:.2f}"

                headers = list(message.get("headers", []))
                headers.append((b"x-request-id", request_id.encode("latin-1")))
                headers.append((b"x-process-time-ms", formatted_ms.encode("latin-1")))
                message["headers"] = headers

                logger.info(
                    "%s %s -> %s | request_id=%s | latency=%sms",
                    scope.get("method"),
                    scope.get("path"),
                    message.get("status"),
                    request_id,
                    formatted_ms,
                )
            await send(message)

        await self.app(scope, receive, send_with_observability)