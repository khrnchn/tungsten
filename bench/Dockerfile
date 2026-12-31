# Every contender ends up in one image, so all of them run on the same system.

FROM debian:trixie-slim AS blood
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates clang curl git libsqlite3-dev lld
ARG TARGETARCH
RUN case "$TARGETARCH" in \
        arm64) archive=blood-0.0.28-linux-arm64.tar.gz sha=657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce ;; \
        amd64) archive=blood-0.0.28-linux-x86_64.tar.gz sha=6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b ;; \
        *) echo "Blood has no Linux release for $TARGETARCH" >&2; exit 1 ;; \
    esac \
    && curl -fsSL "https://github.com/anomalyco/blood/releases/download/v0.0.28/$archive" -o /tmp/blood.tar.gz \
    && echo "$sha  /tmp/blood.tar.gz" | sha256sum -c \
    && mkdir /opt/blood && tar -xzf /tmp/blood.tar.gz -C /opt/blood && rm /tmp/blood.tar.gz
ENV PATH="/opt/blood:$PATH"
COPY . /src
WORKDIR /src/bench/blood
RUN mkdir /out && for program in *.blood; do \
        grep -q '^pub fn main' "$program" || continue; \
        blood build "bench.${program%.blood}.main" -o "/out/${program%.blood}" || exit 1; \
    done

FROM node:26.15.1-trixie-slim AS drizzle
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev
WORKDIR /bench/drizzle
COPY bench/drizzle/package.json bench/drizzle/package-lock.json ./
# better-sqlite3 brings its own binary, so its build script is not needed.
RUN npm ci --ignore-scripts --no-audit --no-fund
# PHP links Debian's older SQLite. This is the one in better-sqlite3, with the same options.
RUN cd node_modules/better-sqlite3/deps \
    && gcc -O3 -std=c99 -w -fPIC -shared $(grep -oE "(HAVE|SQLITE)_[A-Z0-9_]+(=-?[0-9]+)?" defines.gypi | sed 's/^/-D/') \
        sqlite3/sqlite3.c -o /libsqlite3.so.0 -Wl,-soname,libsqlite3.so.0 -lm

FROM composer:2.11.4 AS laravel
WORKDIR /bench/laravel
COPY bench/laravel/composer.json bench/laravel/composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress

FROM oven/bun:1.5.0-debian AS bun

FROM php:8.5.14-cli-trixie
RUN apt-get update && apt-get install -y --no-install-recommends time && rm -rf /var/lib/apt/lists/*
COPY --from=drizzle /usr/local/bin/node /usr/local/bin/node
COPY --from=drizzle /libsqlite3.so.0 /usr/local/lib/libsqlite3.so.0
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY --from=drizzle /bench/drizzle/node_modules /bench/drizzle/node_modules
COPY --from=laravel /bench/laravel/vendor /bench/laravel/vendor
COPY --from=blood /out /bench/blood
COPY bench/contenders.json bench/run.ts bench/seed.ts /bench/
COPY bench/drizzle/*.ts /bench/drizzle/
COPY bench/laravel/*.php /bench/laravel/
COPY bench/laravel/php.ini /usr/local/etc/php/php.ini
ENV NODE_ENV=production LD_LIBRARY_PATH=/usr/local/lib
WORKDIR /work
ENTRYPOINT ["node", "/bench/run.ts"]
