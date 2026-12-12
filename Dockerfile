# Build RIFTBOUND with the original source, existing fixes, and the asset-aware frontier world.
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache xz
COPY riftbound-source.parts/ /tmp/riftbound-source.parts/
COPY riftbound-fixes.parts/ /tmp/riftbound-fixes.parts/
COPY src/world.js /tmp/riftbound-asset-update/world.js
RUN set -eux; \
  cat /tmp/riftbound-source.parts/part-*.bin > /tmp/riftbound-source.tar.xz; \
  tar -xJf /tmp/riftbound-source.tar.xz -C /app; \
  cat /tmp/riftbound-fixes.parts/part-*.b64 | base64 -d > /tmp/riftbound-fixes.tar.xz; \
  tar -xJf /tmp/riftbound-fixes.tar.xz -C /app; \
  mkdir -p /app/src; cp /tmp/riftbound-asset-update/world.js /app/src/world.js; \
  sed -i '/this.createLighting();/d' /app/src/world.js; \
  sed -i "s#const WEAPON_ROOT = 'KayKit_Adventurers_2.0_FREE/Assets/gltf/';#const WEAPON_ROOT = 'KayKit_FantasyWeaponsBits_1.0_FREE/Assets/gltf/';#" /app/src/game.js; \
  sed -i "s/weapon: 'sword_1handed'/weapon: 'sword_A'/" /app/src/game.js; \
  sed -i "s/weapon: 'dagger'/weapon: 'dagger_A'/" /app/src/game.js; \
  sed -i "s/weapon: 'staff'/weapon: 'staff_A'/" /app/src/game.js; \
  sed -i "s/weapon: 'bow_withString'/weapon: 'bow_A_withString'/" /app/src/game.js; \
  sed -i 's#${WEAPON_ROOT}sword_2handed.gltf#${WEAPON_ROOT}axe_C.gltf#' /app/src/game.js; \
  sed -i 's#${WEAPON_ROOT}dagger.gltf#${WEAPON_ROOT}dagger_B.gltf#' /app/src/game.js; \
  sed -i 's/Building the city…/Raising the frontier…/' /app/src/game.js; \
  test -s /app/src/world.js; npm install --no-audit --no-fund; npm run build; test -s /app/dist/index.html
FROM nginx:alpine
ENV PORT=10000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist/ /usr/share/nginx/html/
EXPOSE 10000
CMD ["nginx", "-g", "daemon off;"]
