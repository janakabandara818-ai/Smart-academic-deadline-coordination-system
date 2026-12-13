#!/usr/bin/env bash
set -euo pipefail

source_tree=$(cd "${1:?Pass the project source directory}" && pwd)
test_dir=$(cd "$(dirname "$0")" && pwd)
jq_path=$(command -v jq)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
mkdir "$scratch/bin" "$scratch/verified"
cp "$test_dir/publishing-mocks/"{docker,gh} "$scratch/bin/"
ln -s "$jq_path" "$scratch/bin/jq"
mock_path="$scratch/bin:/usr/bin:/bin"
for service in frontend backend; do
  printf 'sha256:%064d\n' 1 > "$scratch/verified/$service.config-digest"
done

for scenario in fresh already conflict denied partial stale advanced login-failed bad-digest promotion-failed promotion-mismatch; do
  state="$scratch/$scenario"
  mkdir "$state"
  touch "$state/docker.calls"
  code=0
  env -i PATH="$mock_path" SCENARIO="$scenario" MOCK_STATE="$state" \
    VALIDATED_DIR="$scratch/verified" GITHUB_STEP_SUMMARY="$state/summary" \
    GITHUB_SHA=1111111111111111111111111111111111111111 GITHUB_REPOSITORY=test/test \
    DOCKERHUB_USERNAME=praveenkarunarathne DOCKERHUB_NAMESPACE=praveenkarunarathne \
    DOCKERHUB_TOKEN=simulation-stdin bash -ec '
      test "$(command -v docker)" = "${MOCK_STATE%/*}/bin/docker"
      test "$(command -v gh)" = "${MOCK_STATE%/*}/bin/gh"
      exec bash "$1"
    ' _ "$source_tree/scripts/ci/publish.sh" > "$state/log" 2>&1 || code=$?
  pushes=$(awk '/^push /{n++} END{print n+0}' "$state/docker.calls")
  promotions=$(awk '/^buildx imagetools create /{n++} END{print n+0}' "$state/docker.calls")
  case "$scenario" in
    fresh) expected=0:2:2 ;;
    already) expected=0:0:2 ;;
    conflict|denied|login-failed|bad-digest) expected=1:0:0 ;;
    partial) expected=1:2:0 ;;
    stale) expected=0:0:0; test ! -s "$state/docker.calls" ;;
    advanced) expected=0:2:0 ;;
    promotion-failed) expected=1:2:2 ;;
    promotion-mismatch) expected=1:2:1 ;;
  esac
  if [[ "$code:$pushes:$promotions" != "$expected" ]]; then
    cat "$state/log" >&2
    exit 1
  fi
  if [[ $scenario == promotion-failed ]]; then
    grep -q '^frontend latest ' "$state/summary"
    if grep -q '^backend latest ' "$state/summary"; then exit 1; fi
  fi
  printf 'PASS %s exit=%d push_attempts=%d promotions=%d\n' "$scenario" "$code" "$pushes" "$promotions"
done
