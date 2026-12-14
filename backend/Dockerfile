FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS bun

FROM node:24.24.0-alpine3.24@sha256:0a86784c21bbebb1d901d01fcfb06659da580c0d7e81a712d93e4fa2fb3a89f0 AS base

FROM base AS dependencies
WORKDIR /app
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile --production

FROM alpine:3.24@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf
ARG REVISION=unknown
LABEL org.opencontainers.image.source="https://github.com/janakabandara818-ai/Smart-academic-deadline-coordination-system" \
      org.opencontainers.image.revision="${REVISION}"
# Apply the available security updates until the pinned base includes them.
RUN apk add --no-cache \
      busybox=1.37.0-r32 busybox-binsh=1.37.0-r32 ssl_client=1.37.0-r32 \
      libcrypto3=3.5.10-r0 libssl3=3.5.10-r0 zlib=1.4-r0 \
      libstdc++=15.2.0-r5
COPY --from=base /usr/local/bin/node /usr/local/bin/node
COPY --from=base /usr/local/LICENSE /usr/local/share/licenses/node/LICENSE
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5030
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER 1000:1000
EXPOSE 5030
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=5 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/modules', {signal: AbortSignal.timeout(2000)}).then(async r => { if (!r.ok || !Array.isArray((await r.json()).modules)) process.exitCode = 1 }).catch(() => { process.exitCode = 1 })"]
ENTRYPOINT ["node", "src/app.js"]
