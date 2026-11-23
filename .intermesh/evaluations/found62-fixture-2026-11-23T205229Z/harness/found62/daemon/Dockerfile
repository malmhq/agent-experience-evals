# FOUND-62 daemon rehearsal image (trial pod, model, guard and upstream).
# Public base image only, pinned by digest like the FOUND-47 fixture.
# OpenCode stays at the version pinned by apps/evals/src/coding-agents/opencode.
FROM node:22.23.2-bookworm-slim@sha256:48e4b67d85f87bd551df43704e24d252f56cc5f8e9718841aace50f19948f0f9

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates git ripgrep tini=0.19.0-1+b3 \
    && rm -rf /var/lib/apt/lists/* \
    && usermod --login malm --home /home/malm --move-home node \
    && groupmod --new-name malm node \
    && mkdir -p /workspace/outputs /logs/agent /opt/found62 \
    && chown -R malm:malm /workspace /logs/agent /opt/found62

# Installed at build time; the trial never resolves a package at run time.
RUN npm install --global --libc=glibc --no-audit --no-fund opencode-ai@1.19.4 \
    && rm -rf /root/.npm \
    && test "$(opencode --version)" = 1.19.4

# Build context is .local/factory/found62.
COPY mcp-server.mjs /usr/local/bin/found62-mcp
COPY daemon/model.mjs /opt/found62/model.mjs
COPY k3s/image/guard.mjs /opt/found62/guard.mjs
COPY k3s/image/upstream.mjs /opt/found62/upstream.mjs

RUN chmod 755 /usr/local/bin/found62-mcp /opt/found62/guard.mjs /opt/found62/upstream.mjs \
    && chmod 644 /opt/found62/model.mjs

ENV HOME=/home/malm
USER 1000:1000
WORKDIR /workspace
