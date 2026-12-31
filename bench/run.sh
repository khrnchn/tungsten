#!/bin/sh
# Builds the benchmark image and runs it. Arguments go to run.ts: --rounds N, --only id,id
set -eu
cd "$(dirname "$0")/.."
mkdir -p bench/out
docker build -q -t tungsten-bench -f bench/Dockerfile . >/dev/null
exec docker run --rm --name tungsten-bench \
    --cpuset-cpus "${BENCH_CPUS:-2,3}" --memory 2g --memory-swap 2g --network none \
    --tmpfs /work:size=512m \
    -v "$PWD/bench/out:/out" \
    tungsten-bench "$@"
