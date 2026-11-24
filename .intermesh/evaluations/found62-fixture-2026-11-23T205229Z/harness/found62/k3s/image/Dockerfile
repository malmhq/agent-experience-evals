# FOUND-62 disposable k3s trial image.
#
# It supplies exactly what the real Malm trial pod command needs:
# /usr/bin/tini, /usr/bin/sleep, a shell, node, and the fixture guard/upstream
# and pod/adapter probes. No Malm package, database client or hosted credential
# is baked into the image.
FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends tini=0.19.0-1+b3 \
    && rm -rf /var/lib/apt/lists/*

COPY guard.mjs upstream.mjs pod-probe.mjs adapter-probe.mjs /opt/found62/

WORKDIR /opt/found62
