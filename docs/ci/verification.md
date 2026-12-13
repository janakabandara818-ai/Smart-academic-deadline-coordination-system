# SADC-122 implementation and verification

## Independent review remediation

The 13 December 2026 remediation stayed on `ci/SADC-122-deadline-workflow`
at base `f2863e1964605b6a622673611cc8f588f005b93f`. A read-only remote query
returned the same `origin/develop` SHA. PR #6 is open at the previously tested
`1db98ce1c64eff67f3c9185a44ae3192f6f76c8f`. The four browser failures from its
API-enabled run remain an integration dependency. GitHub's publishing-variable
API returned 404 to the current account. This does not establish whether the
variable is absent or inaccessible. Verify it remains unset or false in Settings.

The retained PR #6 failures cover the planner action, fixture-based list
fidelity, the empty-module reset, and the empty-dataset status. The current
`develop` browser suite passed all ten tests.

### Runtime and base-image decisions

- Before remediation the backend copied Node 24.22.0, and Trivy reported no
  findings in the final archive. The Node project subsequently published
  security fixes for 24.x. The release index identifies 24.24.0 as the latest
  24.x security release. Both Node builders and the CI runtime now use 24.24.0.
  The runtime check against the official release feed is mandatory.
- The minimal runtime retains the executable and license from the pinned
  official amd64 Node Alpine image. The official image build verifies the
  upstream binary archive against signed release checksums. The local
  verification compares the donor executable's SHA-256 against the runtime copy,
  records the ELF loader's dependencies with `ldd`, and reports bundled versions
  through `process.versions`.
- Trivy scans the final image filesystem for Alpine packages, application
  dependencies and secrets. The copied Node executable is outside the
  Node package inventory. The official release check covers the runtime and
  bundled fixes shipped in Node security releases. Component advisories that
  have yet to reach a Node release still need maintainer review.
- The maintained Nginx stable and Alpine 3.24 tags resolved to the same pinned
  digests as before. Both still carried old BusyBox and zlib packages. The
  backend Alpine base also had OpenSSL 3.5.9-r0. The base already included
  musl and musl-utils 1.2.6-r3, so their redundant pins were removed. The
  [maintenance table](README.md#security-policy-and-maintenance) explains the
  remaining security and runtime-library pins.

### Remediation checks

| Check | Local result |
| --- | --- |
| Frontend workload TAP | Eight individual results and eight passes. The TAP reporter is a Node option before the test filename. Passing the reporter after the filename had left the replay using the default reporter. |
| Frontend build and Playwright | Frozen install, lint, production build and ten Chrome browser tests passed under Node 24.24.0. |
| Backend | Frozen install, syntax check and six unit/API tests passed under Node 24.24.0. |
| CI regression tests | All 256 gate combinations, 5,376 publish/upload eligibility pairs, 11 publishing mock cases, and eight archive cases passed. Cases use the actual workflow gate, archive step and publishing script. |
| Static and source security checks | actionlint, ShellCheck, Hadolint, Compose config, Gitleaks history and both Trivy dependency scans passed locally. |
| Backend runtime gate | Actual image and official release feed passed. Local fixtures rejected 24.22.0 and an unavailable release feed with exit codes 5 and 1. |
| Final container build and startup | Rootless Docker 29.10.1, Compose 5.8.1 and Buildx 0.39.1 built both images. Both containers became healthy and passed the SPA, API, and CORS smoke checks. |
| Final vulnerability and secret scans | Both Trivy 0.77.0 scans passed with no vulnerability or secret findings. The schema-2 database was updated 13 December 2026 at 13:00:50 UTC. |
| Archive verification and cleanup | Image save, strict checksum verification, reload and image-ID and revision verification passed. The deliberately corrupted archive was rejected with exit 1. Compose removed both containers and the network. |

The backend executable and its donor matched SHA-256
`4b59b8e3f3fc8e01b0ae306bc62a5e1ab33f5dd3b37e48de6af0da6a75b7d5aa`.
The amd64 loader listed musl, `libstdc++.so.6` and `libgcc_s.so.1`.
No dynamic libatomic dependency appeared, so the runtime no longer installs
it. Node reported bundled OpenSSL 3.5.10, Undici 7.30.4, zlib
1.4-02826db, libuv 1.52.1, and V8 13.6.233.17-node.66. The final backend
inventory contained 18 Alpine and 69 Node application packages with zero
Node runtime package entries. The frontend inventory contained 21 packages.

| Final local image | Docker image ID |
| --- | --- |
| Frontend | `sha256:ef681870729fef29f56a1adfe320a941d846b79f7c903027be2828246dbb56a4` |
| Backend | `sha256:cd6e9f40ae2d5a334160cbe4f894ddacfca7aba53851e9edbdea3451a8c30052` |

Local disk quotas interrupted one build and a later backend scan. Pruning
disposable cache on the isolated daemon recovered space. The final backend
scan and reload checked the same saved archive from the successful build.

The remediation ZIP includes the original local command transcripts for this
iteration, including the container verification steps. The original review's
results below are historical. GitHub-hosted execution, live Docker Hub
authentication and image publication remain unverified.

### Sources for the runtime review

- [Node.js 24.24.0 release](https://nodejs.org/en/blog/release/v24.24.0/)
- [December 2026 Node.js security advisories](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)
- [Node.js release index](https://nodejs.org/dist/index.json)
- [Official Node Alpine build](https://github.com/nodejs/docker-node/blob/main/24/alpine3.24/Dockerfile)
- [Node.js bundled-component inventory](https://nodejs.org/docs/latest-v24.x/api/process.html#processversions)
- [Trivy Node.js artifact coverage](https://trivy.dev/docs/latest/guide/coverage/language/nodejs/)
- [Alpine package repositories](https://docs.alpinelinux.org/user-handbook/0.1a/Working/apk.html)
- [Docker digest pinning](https://docs.docker.com/build/building/best-practices/#pin-base-image-versions)

## Repository and baseline audit

The review started on 13 December 2026 at 22:43 Asia/Colombo. The local
`develop` worktree was clean and matched `origin/develop`. After
`git fetch origin --prune` exited 0, the base remained
`f2863e1964605b6a622673611cc8f588f005b93f`. The fetched `origin/main` was
`49b8981b5112b0ace75b770090b491d859fbcd8d`. The implementation branch is
`ci/SADC-122-deadline-workflow`, created from `origin/develop`. Verification
covers this working tree at that base SHA. No implementation commit, push,
merge, or repository settings change was performed.

The GitHub API confirmed this is a public repository and reported
`protected: false` for both target branches. Applicable rules API results were
empty. The detailed protection and publishing environment endpoints returned
404 under an account with repository write access and without administration
access. The actual environment configuration and configured secret names
still require owner confirmation. The secret value was never accessed.
The public Docker Hub API confirmed both `praveenkarunarathne/sadcs-frontend`
and `praveenkarunarathne/sadcs-backend` exist and are public.

The baseline uses React, React Router, Vite, Oxlint, Node tests and Chrome
Playwright on the frontend. The backend is Express with dotenv, CORS and
Node tests using the `registerHooks` module API in an isolated subprocess.
Both services have committed package-lock v3 files. Vite's dependency engine
supports Node 24.22.0. The frontend served demo data from its bundle without
environment variables. Backend fixtures use process memory and the baseline
binds only to loopback. Its real read endpoints are `/api/modules` and
`/api/deadlines`, plus a root status response. There was no workflow or Docker
configuration on `develop` or `main`.

The only open pull request returned by `gh pr list --state open` was
[PR #6](https://github.com/janakabandara818-ai/Smart-academic-deadline-coordination-system/pull/6).
Its tip `1db98ce1c64eff67f3c9185a44ae3192f6f76c8f` includes POST validation,
in-memory storage, a backend CI workflow, and frontend integration from
SADC-64. The branch changes the frontend planner and fixtures, assumes
`http://localhost:5030`, and touches the backend startup file. Coordinate
overlaps when merging the two PRs and remove duplicate backend CI once both
are integrated. The feature branch's backend suite passed 62 tests. Its
browser suite returned exit 1 with 4 passed and 6 failed without a backend.
With its API started and CORS explicitly allowing the Playwright origin, it
returned exit 1 with 6 passed and 4 failed. The remaining tests expect the
previous planner action and fixture-based viewer behavior. The application
owners need to reconcile these tests before merging the feature branch.

Baseline ran from a `git archive origin/develop` copy. Tools included Git
2.56.1, Node 24.22.0, Bun 1.4.5, Playwright 1.65.0, Chrome 156.0.8078.47, Docker
client 29.10.1, Compose 5.8.1, Buildx 0.39.1 and gh 2.106.0. Initial sandbox
runs denied localhost socket operations. Running the same checks with localhost
access resolved both the browser startup failure and backend API test failure.

| Baseline commands | Exit | Result |
| --- | --- | --- |
| `bun install --frozen-lockfile` in each service | 0, 0 | 32 frontend and 68 backend packages installed. No Bun lockfile written. |
| Frontend `bun run lint`, `bun run test`, `bun run build` | 0, 0, 0 | Clean lint, 8 unit tests, Vite produced HTML, CSS and JS. |
| Frontend `CI=true bun run test:ui` | 0 | 10 browser tests. The Vite test server served HTTP 200 and terminated. |
| Backend `bun run test --test-reporter=spec` | 0 | 6 tests including the empty-dataset HTTP response. |
| Backend `PORT=15030 node src/app.js` and `curl -fsS http://127.0.0.1:15030/api/modules` | 0 for HTTP check | 3 sample modules. |

## Local verification

| Command or check | Exit | Evidence |
| --- | --- | --- |
| Frozen frontend and backend installs in a clean implementation snapshot and frozen production backend install with only manifests | 0, 0, 0 | Lockfiles preserved. Production install resolved 68 packages. |
| Frontend `bun run lint` and `bun run test` | 0, 0 | Clean lint and 8 unit tests. |
| Frontend `bun run build` | 0 | Vite 8.3.6 built 2,079 modules. Produced `dist/index.html` and hashed CSS and JS. |
| Frontend `CI=true PLAYWRIGHT_JUNIT_OUTPUT_FILE=test-results/junit.xml bun run test:ui --reporter=list,junit --trace retain-on-failure` | 0 | 10 passed, JUnit contained 10 test cases. |
| Backend `node --check` for each source file and `bun run test --test-reporter=tap` | 0, 0 | Syntax validation and 6 passing tests. |
| Vite production preview, backend with `HOST=0.0.0.0`, `node scripts/ci/smoke.mjs`, then `SIGTERM` | 0 | HTML home and deep link, production JS, both sample API bodies and CORS passed. Backend stopped with exit 0. |
| `actionlint`, `shellcheck scripts/ci/*.sh`, `hadolint frontend/Dockerfile backend/Dockerfile`, `docker compose config --quiet`, `git diff --check` | 0 | actionlint 1.7.12, ShellCheck 0.12.0, Hadolint 2.16.1 and Compose 5.8.1. |
| `gitleaks git --redact=100 --log-opts='--all' .` and redacted directory scan of the implementation snapshot | 0, 0 | Gitleaks 8.30.1 scanned 17 commits and the snapshot. No findings. Git ignore checks confirmed the tested environment and key paths are excluded. |
| `bash scripts/ci/scan.sh fs <service-dir>` with manifests only | 0, 0 | Trivy 0.77.0 with DB schema 2 updated 13:00:50 UTC on 13 December. Frontend 75 packages, backend 68, no reported advisories. The GHCR mirror supplied the DB. |
| `bun audit` after temporary lockfile conversion | 0, 0 | Supplemental npm advisory check reported no vulnerabilities in 75 frontend and 68 backend packages. |
| Isolated frontend test and build failures | 1 each, as expected | Injected assertion failure propagated through the workflow's Bash pipefail semantics. Invalid source failed Vite. Both mutations were confined to a temporary copy. |
| Workflow condition and publishing simulations | 0 | 336 event/prerequisite/opt-in cases, explicit workflow cancellation, image transfer opt-in checks, and eight mocked publishing paths. Covered fresh, matching retry, conflicting commit tag, registry lookup denial, partial push, stale main, main advance during upload, and failed authentication. No real registry writes. |

A verification copy initially lacked its tracked frontend `.gitignore`, causing
Oxlint to scan `node_modules`. Repeating with the repository's ignore file led to
the clean result above. The local Playwright check used installed Chrome. Its
Ubuntu dependency installer was validated through upstream CLI documentation and
the workflow, and remains to be exercised on a hosted runner.

## Container and registry evidence

The system Docker socket returned permission denied (exit 1). A temporary rootless
Docker 29.10.1 daemon using overlayfs provided access without changing system
settings. The first build stalled in the rootless network and ended with
`rpc error: code = Unavailable desc = error reading from server: EOF` when the
daemon was stopped. Running the isolated daemon with detached network mode disabled
resolved that host-specific issue.

On 13 December 2026 at 23:26 Asia/Colombo, both amd64 images were built with
`docker compose build --pull` and started with
`docker compose up --no-build --pull never --wait --wait-timeout 60` (exit 0).
`node scripts/ci/smoke.mjs` (exit 0) checked the actual Nginx home, `/calendar`
deep link, production JavaScript response, backend modules and deadlines, and
the allowed CORS origin. Both services reached healthy and ran with non-root
UIDs 101 and 1000. `docker compose down --volumes --remove-orphans --timeout 10`
removed both containers and the Compose network (exit 0).

The scan initially found critical advisories in the original Nginx base. The
maintained Nginx base and exact Alpine package patches resolved the findings.
The first Debian backend image failed with 54 high-severity package findings
and one critical finding for bundled zlib. The complete Node Alpine image
still included vulnerable OS and package-manager files. The final backend
runtime uses a patched Alpine stage with the upstream Node binary and license,
the production application dependencies, and the required libraries.

Both final archives passed `bash scripts/ci/scan.sh image <archive>` (exit 0).
Trivy reported no vulnerabilities or secrets in either final archive.
`docker image save`, removing the test image tags, and reloading with
`docker image load` preserved both image IDs and the base revision label. Local
checksum verification accepted the original archives and rejected an isolated
tampered copy (exit 1).

| Local image | Docker image ID | Archive configuration digest | Trivy inventory |
| --- | --- | --- | --- |
| Frontend | `sha256:738768f8ea531c6d7ce51c427088d95d62f4aac91163f5c91c45c05e6ddb2b47` | `sha256:5d959e9b75ecb7663e3f21a3fe1709ccd0f30f28434d841b559d9f0e0e14c286` | 21 packages |
| Backend | `sha256:3d9f6b38c75d2cd9748af7f8497f80ef0a484c2d4688758e7706043252069dbb` | `sha256:85f83850e370a7f14e1508e52dab1d8d6c892ab4b7ea21061e60d9de742dc50e` | 88 packages |

No hosted Actions run URL or Docker Hub digest exists for this implementation
yet. The credential environment and actual registry Read/Write access through
GitHub Actions remain unverified. Verify the authorized main run after review
and configuration, then record and pull the associated digests using the
[operations guide](README.md).

## Acceptance traceability

PASS means the stated verification ran successfully. Hosted or registry evidence
is tracked independently from local or simulated evidence.

| ID | Source | Requirement | Implementation | Verification and evidence | Status | Remaining action |
| --- | --- | --- | --- | --- | --- | --- |
| 122-1 | SADC-122 | Install and run frontend/backend checks on PRs and target branch pushes | `ci.yml` frontend, backend and triggers | Local frozen installs and 24 tests passed. Trigger matrix simulated. | NOT EXECUTED | Record a GitHub PR run and a push run. |
| 122-2 | SADC-122 | Generate the frontend build and report its result | Frontend job and Vite build script | Build passed locally and produced assets. | PASS | Capture production build step in hosted run under 122-4. |
| 122-3 | SADC-122 | Test/build failures fail CI | Bash pipefail and required CI quality gate | Isolated test/build exited 1. Permanent tests cover every combination of failure, skip, cancellation and success. | NOT EXECUTED | Capture a failing run on an authorized disposable PR and a green rerun. |
| 122-4 | SADC-122 | Document CI and attach hosted evidence | CI guide and verification report | Documentation prepared. Hosted run URLs and artifacts pending. | BLOCKED | Authorize the implementation PR and attach real runs to the Jira evidence. |
| 58-1 | SADC-58 CI | Reproducible clean install and startup | Frozen Bun installs, existing lockfiles, backend binding | Both installs, frontend preview, backend startup and graceful termination passed. | PASS | Record hosted run. |
| 58-2 | SADC-58 CI | Repeatable builds and quality gates | Workflow and tests | Local Vite build and Node syntax checks passed. Hosted run pending. | NOT EXECUTED | Verify merge gate after the first hosted run. |
| 58-3 | SADC-58 CI | Verify secret exclusion | Git ignore, Docker contexts, redacted Gitleaks | Git ignore and history/directory scans passed locally. | PASS | Verify assembled image secret scans under DEV-3. |
| DEV-1 | Additional DevOps | Build independent amd64 images with health checks | Both Dockerfiles, context rules, Nginx config | Built and recorded both image IDs on a local rootless daemon. | PASS | Record results from the GitHub-hosted runner. |
| DEV-2 | Additional DevOps | Compose smoke, API and SPA routing | `compose.yml`, `smoke.mjs` | Both images healthy. SPA, APIs, CORS and cleanup verified. | PASS | Reconcile frontend API tests in PR #6 before integrating the API-backed UI. |
| DEV-3 | Additional DevOps | Source and final-image security gates | `ci.yml`, `install-tool.sh`, `scan.sh`, `check-node-runtime.sh` | Local scanner results and separate Node runtime evidence are in the remediation ZIP. | PASS | Record the hosted scans and Node release check. |
| DEV-4 | Additional DevOps | Publish only current successful push to main | Protected publish job, `publish.sh` | Main-only eligibility and stale/failed publishing paths simulated. | NOT EXECUTED | Verify no publish on PR/develop and verify approved main publication. |
| DEV-5 | Additional DevOps | Exact image transfer, tags and digests | Same-run artifact ID, checksums, OCI revision checks, digest validation | Local reload and tampering rejection verified. Permanent archive tests cover missing/corrupted inputs and identity failures. Registry writes were simulated. | NOT EXECUTED | Confirm hosted transfer and matching pulled image revisions after publish. |
| DEV-6 | Additional DevOps | Branch protection and credential isolation | Owner instructions and environment binding | GitHub reports both branches unprotected. Effective environment settings unavailable to current account. | BLOCKED | Owner configures branch rules, review and secret migration. |
| DEV-7 | Additional DevOps | Operations and review deliverables | CI guide and this report | Local documentation and review plan prepared. | PASS | Update evidence after hosted verification. |

SADC-122 remains open from an evidence standpoint. The SADC-58 scope here
covers CI only.

## Files and decisions

| File | Purpose |
| --- | --- |
| `.github/workflows/ci.yml` | Triggers, independent app and source gates, container validation, aggregate status and isolated publishing. |
| `frontend/Dockerfile`, `frontend/.dockerignore`, `frontend/nginx.conf` | Reproducible Vite build, allowlisted context, and unprivileged static runtime with SPA routing. |
| `backend/Dockerfile`, `backend/.dockerignore` | Node runtime with frozen production dependencies, restrictive context, non-root user and API readiness. |
| `backend/src/app.js`, `backend/.env.example` | Configurable bind address, direct signal handling and explicit local defaults. |
| `compose.yml`, `scripts/ci/smoke.mjs` | Shared local and CI health and route verification with loopback host ports. |
| `scripts/ci/install-tool.sh`, `scripts/ci/scan.sh` | Verified scanner downloads, package inventory, blocking severity policy and sanitized output. |
| `scripts/ci/publish.sh` | Main freshness checks, safe authentication, compare/create commit tags, digest-based promotion. |
| `.gitignore` | Root-level credential patterns, including environment files and local registry config. |
| `README.md`, `docs/ci/README.md`, `docs/ci/verification.md` | Discoverability, runbook, audit, evidence and review notes. |

The frozen Bun install reuses both committed team lockfiles. Node runs the
existing tests because the backend uses Node's module hooks. The frontend
runtime uses Nginx because the current UI is static and uses browser routing.
A reverse proxy would add configuration before the frontend uses the API.
The backend needs no database service. One Actions workflow makes validation
and publication dependencies visible in one run. Rebuilding in the publish
job would create a separate image, so the workflow transfers the already scanned
archives. The manifest check uses the archive configuration digest because
Docker Engine image IDs vary by image store. The repository-level distribution
flag guards both artifact upload and the environment-protected publishing job.
Independent review is the control
for workflow-administration changes, with concrete CODEOWNERS entries pending
team assignment.

## Proposed pull request

- **Source** `ci/SADC-122-deadline-workflow`
- **Target** `develop`
- **Title** SADC-122 — Implement CI quality gates and main-only Docker image publishing

> Implements frontend lint, tests and production build, backend syntax and
> tests, and source security gates on PRs and pushes to the integration and
> stable branches. Adds two unprivileged Linux amd64 images, shared Compose
> validation, container smoke checks, and exact-image vulnerability and
> secret scanning.
>
> A protected environment gates main-only publication to the two authorized
> public Docker Hub repositories. The workflow validates same-run artifact
> hashes and image provenance, writes commit tags first, and promotes latest
> by manifest digest after checking current main. Review the registry failure
> paths and changes to workflow and credential boundaries.
>
> Local installs, builds, 24 app tests, Compose smoke, image reloads,
> security scans, and workflow/failure simulations passed. See the
> verification tables for local evidence and the pending hosted Actions
> and registry evidence. PR #6 needs browser
> test updates for the API-backed frontend. A repository owner must set
> branch protections, migrate the token, restrict the environment, and
> enable publishing after public-distribution authorization.
>
> Tracks SADC-122 and the CI-related checks from SADC-58.

Suggested commits, grouped so each leaves a coherent change:

1. `SADC-122 build: add independently runnable deadline service images and smoke checks`
2. `SADC-122 ci: validate application and image changes and publish validated main images`
3. `SADC-122 docs: document CI operations and record verification evidence`

Group the Dockerfiles, Compose, Nginx, smoke script and container startup
changes in commit 1. Include the workflow, scanner and runtime helpers,
publishing script, frontend TAP script change, permanent tests and credential
exclusions in commit 2. Include all documentation in commit 3.
