#!/usr/bin/env bash
set -euo pipefail

mode=${1:?Specify fs or image}
target=${2:?Specify a checkout directory or a Docker archive}
report=$(mktemp)
trap 'rm -f "$report"' EXIT

# Keep raw secret matches out of logs and artifacts. Read only selected fields below.
options=(--timeout 10m --no-progress --format json --output "$report" --list-all-pkgs --ignorefile '')
case "$mode" in
  fs) trivy fs "${options[@]}" --scanners vuln --include-dev-deps "$target" ;;
  image) trivy image "${options[@]}" --scanners vuln,secret --image-config-scanners secret --input "$target" ;;
  *) printf 'Unknown scan mode %s\n' "$mode" >&2; exit 2 ;;
esac

jq -er '
  if ([.Results[]?.Packages[]?] | length) == 0 then error("No packages inventoried") else
    "Inventoried \([.Results[]?.Packages[]?] | length) packages",
    (.Results[]? | .Vulnerabilities[]? | [.Severity, .VulnerabilityID, .PkgName, .InstalledVersion, .FixedVersion] | @tsv),
    "Secret findings \([.Results[]?.Secrets[]?] | length)"
  end
' "$report"

jq -e '
  all(.Results[]?.Vulnerabilities[]?; .Severity != "HIGH" and .Severity != "CRITICAL") and
  ([.Results[]?.Secrets[]?] | length) == 0
' "$report" >/dev/null || { echo "Blocking vulnerability or secret finding in $target." >&2; exit 1; }
