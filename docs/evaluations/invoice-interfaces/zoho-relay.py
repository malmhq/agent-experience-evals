#!/usr/bin/env python3
"""Forward MCP HTTP without putting Zoho's credential-bearing URL in eval evidence."""
import json
import secrets
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
import uvicorn
from starlette.applications import Starlette
from starlette.background import BackgroundTask
from starlette.responses import JSONResponse, StreamingResponse
from starlette.routing import Route

config = json.loads(Path("/private/upstream.json").read_text())
client = httpx.AsyncClient(timeout=httpx.Timeout(None, connect=15), follow_redirects=False)
hop_headers = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
               "te", "trailer", "transfer-encoding", "upgrade"}

@asynccontextmanager
async def lifespan(app):
    yield
    await client.aclose()

async def relay(request):
    expected = "Bearer " + config["relay_token"]
    if not secrets.compare_digest(request.headers.get("authorization", "").encode(), expected.encode()):
        return JSONResponse({"error": "Unauthorized"}, status_code=401)
    headers = {k: v for k, v in request.headers.items()
               if k.lower() not in hop_headers | {"authorization", "host", "content-length"}}
    try:
        response = await client.send(client.build_request(
            request.method, config["url"], headers=headers, content=await request.body(),
        ), stream=True)
    except httpx.HTTPError:
        return JSONResponse({"error": "Upstream MCP connection failed"}, status_code=502)
    if response.is_redirect:
        await response.aclose()
        return JSONResponse({"error": "Upstream MCP unexpectedly redirected"}, status_code=502)
    headers = {k: v for k, v in response.headers.items()
               if k.lower() not in hop_headers | {"location", "content-length"}}
    return StreamingResponse(response.aiter_raw(), status_code=response.status_code,
                             headers=headers, background=BackgroundTask(response.aclose))

app = Starlette(routes=[Route("/mcp", relay, methods=["GET", "POST", "DELETE"])], lifespan=lifespan)
uvicorn.run(app, host="0.0.0.0", port=8540, access_log=False, log_level="warning")
