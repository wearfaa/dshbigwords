# syntax=docker/dockerfile:1

# The build is plain Node with no npm dependencies, so there is no dependency
# layer to cache: the source is the build context.
# Base images are pinned by digest; Dependabot proposes updates.
FROM node:24-alpine@sha256:ebfe2f90462722a7a4de65e91990e97fe0d401c70e0e762c5b53302f905ec1c1 AS build
WORKDIR /src
COPY . .
# The real MQTT credentials are not in the repository; fall back to the
# placeholder so a plain `docker compose up --build` works out of the box.
RUN [ -f src/remote/local_settings.js ] || cp src/remote/local_settings.example.js src/remote/local_settings.js
# Optional build settings (see the README), e.g.
# docker build --build-arg SITE_URL=https://signs.example.com .
ARG SITE_URL
ARG NOINDEX
ARG OPERATOR_DOCS
ARG MQTT_URL
RUN node scripts/build.mjs

# The stock Caddy image, with only the site and its Caddyfile added.
FROM caddy:2-alpine@sha256:d44355d3c2149dc580ce2cac735955d1c08d3d00882c30489c241aa51a5c10d9
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist /usr/share/caddy
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q --spider http://127.0.0.1/ || exit 1
