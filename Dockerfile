# Build the Vite game from the split source archive already committed to this repo.
FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache xz

COPY riftbound-source.parts/ /tmp/riftbound-source.parts/

RUN set -eux; \
    cat /tmp/riftbound-source.parts/part-*.bin > /tmp/riftbound-source.tar.xz; \
    tar -xJf /tmp/riftbound-source.tar.xz -C /app; \
    test -f /app/package.json; \
    npm install --no-audit --no-fund; \
    npm run build; \
    test -s /app/dist/index.html

# Small production image: only the built game is shipped in the runtime layer.
FROM nginx:alpine

ENV PORT=10000

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist/ /usr/share/nginx/html/

EXPOSE 10000

CMD ["nginx", "-g", "daemon off;"]
