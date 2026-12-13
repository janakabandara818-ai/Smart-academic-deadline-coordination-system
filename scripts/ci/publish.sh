#!/usr/bin/env bash
set -euo pipefail

: "${GITHUB_SHA:?}" "${GITHUB_REPOSITORY:?}" "${GITHUB_STEP_SUMMARY:?}" "${VALIDATED_DIR:?}"
[[ ${DOCKERHUB_NAMESPACE:-} == praveenkarunarathne && ${DOCKERHUB_USERNAME:-} == praveenkarunarathne ]] || {
  echo 'Unexpected Docker Hub account or namespace.' >&2
  exit 1
}

current_main() {
  gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha
}

main=$(current_main)
if [[ "$main" != "$GITHUB_SHA" ]]; then
  echo "Skipped publication for stale main revision $GITHUB_SHA." | tee -a "$GITHUB_STEP_SUMMARY"
  exit 0
fi

export DOCKER_CONFIG
DOCKER_CONFIG=$(mktemp -d)
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
printf '%s' "${DOCKERHUB_TOKEN:?Missing protected Docker Hub token}" |
  env -u DOCKERHUB_TOKEN docker login docker.io --username "$DOCKERHUB_USERNAME" --password-stdin
unset DOCKERHUB_TOKEN

inspect_digest() {
  docker buildx imagetools inspect --format '{{.Manifest.Digest}}' "$1"
}

publish_commit() {
  local service=$1 repo="docker.io/$DOCKERHUB_NAMESPACE/sadcs-$1"
  local tag="sha-$GITHUB_SHA" result validated_config_digest registry_config_digest
  validated_config_digest=$(cat "$VALIDATED_DIR/$service.config-digest") || return 1
  [[ "$validated_config_digest" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
  if ! result=$(inspect_digest "$repo:$tag" 2>&1); then
    if [[ "$result" != *"$repo:$tag: not found"* ]]; then
      printf '%s\n' "$result" >&2
      return 1
    fi
    docker tag "sadcs-$service:ci" "$repo:$tag" || return 1
    docker push --platform linux/amd64 "$repo:$tag" >&2 || return 1
    result=$(inspect_digest "$repo:$tag") || return 1
  fi
  if [[ ! "$result" =~ ^sha256:[a-f0-9]{64}$ ]]; then
    echo "Invalid registry digest for $repo:$tag" >&2
    return 1
  fi
  registry_config_digest=$(docker buildx imagetools inspect --raw "$repo@$result" | jq -er '.config.digest') || return 1
  if [[ "$registry_config_digest" != "$validated_config_digest" ]]; then
    echo "Registry configuration differs from validated image for $repo:$tag." >&2
    return 1
  fi
  printf '%s\n' "$result"
}

printf '### Docker Hub revision %s\n\n' "$GITHUB_SHA" >> "$GITHUB_STEP_SUMMARY"
for service in frontend backend; do
  digest=$(publish_commit "$service")
  printf '%s %s\n' "$service" "$digest" | tee -a "$GITHUB_STEP_SUMMARY"
  printf '%s\n' "$digest" > "$DOCKER_CONFIG/$service.digest"
done

main=$(current_main)
if [[ "$main" != "$GITHUB_SHA" ]]; then
  echo 'Main advanced while writing commit tags. Skipped latest promotion.' | tee -a "$GITHUB_STEP_SUMMARY"
  exit 0
fi

# Promote the verified single-platform manifests by digest. Registries update each repo independently.
for service in frontend backend; do
  repo="docker.io/$DOCKERHUB_NAMESPACE/sadcs-$service"
  digest=$(cat "$DOCKER_CONFIG/$service.digest")
  docker buildx imagetools create --prefer-index=false --tag "$repo:latest" "$repo@$digest"
  latest=$(inspect_digest "$repo:latest")
  [[ "$latest" == "$digest" ]]
  printf '%s latest %s\n' "$service" "$latest" | tee -a "$GITHUB_STEP_SUMMARY"
done
