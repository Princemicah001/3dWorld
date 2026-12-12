# Build RIFTBOUND from the original source archive and apply the latest game fixes.
FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache xz

COPY riftbound-source.parts/ /tmp/riftbound-source.parts/
COPY riftbound-fixes.parts/ /tmp/riftbound-fixes.parts/

RUN set -eux; \
    cat /tmp/riftbound-source.parts/part-*.bin > /tmp/riftbound-source.tar.xz; \
    tar -xJf /tmp/riftbound-source.tar.xz -C /app; \
    cat /tmp/riftbound-fixes.parts/part-*.b64 | base64 -d > /tmp/riftbound-fixes.tar.xz; \
    tar -xJf /tmp/riftbound-fixes.tar.xz -C /app; \
    test -f /app/package.json; \
    npm install --no-audit --no-fund; \
    npm run build; \
    test -s /app/dist/index.html

# Only the built game is shipped in the runtime layer.
FROM nginx:alpine

ENV PORT=10000

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist/ /usr/share/nginx/html/

EXPOSE 10000

CMD ["nginx", "-g", "daemon off;"]
