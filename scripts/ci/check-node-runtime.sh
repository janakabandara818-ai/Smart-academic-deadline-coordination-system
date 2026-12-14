#!/usr/bin/env bash
set -euo pipefail

image=${1:?Specify the locally built backend image}
expected=${2:?Specify the pinned Node.js version}

versions=$(docker run --rm --pull never --network none --entrypoint node "$image" -p 'JSON.stringify(process.versions)')
actual=$(jq -er '.node | select(test("^[0-9]+\\.[0-9]+\\.[0-9]+$"))' <<< "$versions")
printf 'Expected Node.js %s. Found %s.\n' "$expected" "$actual"
[[ "$actual" == "$expected" ]]
jq '{node, openssl, undici, zlib, uv, v8}' <<< "$versions"

# Trivy inventories Alpine and application packages. Node.js publishes separate
# security releases for the runtime and its bundled libraries.
if ! releases=$(curl -fsS --proto '=https' --retry 2 --max-time 30 https://nodejs.org/dist/index.json); then
  echo 'Unable to verify the Node.js security release index.' >&2
  exit 1
fi

jq -er --arg version "$actual" '
    ($version | split(".") | map(tonumber)) as $current |
    ([.[] | select(.security == true) |
      .version | select(test("^v[0-9]+\\.[0-9]+\\.[0-9]+$")) |
      ltrimstr("v") | split(".") | map(tonumber) | select(.[0] == $current[0])] | max) as $minimum |
    if $minimum == null then error("No security release found for this Node.js major")
    elif $current < $minimum then error("Installed Node.js predates the latest security release in its major line")
    else "Latest Node.js security release in this major: \($minimum | join("."))" end
' <<< "$releases"
