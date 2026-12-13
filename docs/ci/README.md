# CI and Docker operations

## GitHub checks

The **CI** workflow runs on pull requests targeting `develop` or `main` and on pushes
to those branches. Frontend, backend, and source security jobs run in parallel.
Both application jobs use Node 24.24.0, Bun 1.4.5, and the committed
`package-lock.json` files. Bun imports these lockfiles in memory with
`--frozen-lockfile`. Each package cache is scoped by lockfile, Bun version, and
runner platform. Only dependency downloads are cached.

| Job | Required checks |
| --- | --- |
| Frontend checks | Oxlint, existing Node unit tests, Vite production build, and the existing Playwright suite in Chrome. Playwright manages its Vite server. |
| Backend checks | Node syntax checks and existing Node unit and HTTP integration tests. The API tests use isolated fixture data. |
| Source security checks | actionlint, Compose configuration, CI regression tests, Gitleaks on Git history, credential file exclusions, and Trivy for runtime and dev packages in each lockfile. |
| Container checks | Build both Linux amd64 images, wait for healthy services, check the SPA and API, verify the backend Node.js security release, and scan both Docker archives with Trivy. |
| CI quality gate | Requires all four jobs to report success, including the container job. This is the required merge check. |

In **Actions → CI → run → job**, inspect the first failing step. Test artifacts
include frontend and backend TAP with individual test results, plus Playwright
JUnit and retained failure traces. Container job failures also preserve Compose logs. These artifacts
expire after seven days. Use `bun x --bun playwright show-trace path/to/trace.zip`
from `frontend/` for browser traces. Reproduce failed commands from the job log with
a frozen install. On supported Ubuntu hosts, install Chrome and system packages
with `bun x --bun playwright install --with-deps chrome`. Failures in test, build,
scan, health, or smoke steps block the quality gate. Superseded pull-request and
`develop` runs are cancelled. Running publication jobs are allowed to finish.

Run the infrastructure regression tests from the repository root with Bun and
jq installed:

```bash
bun tests/ci/workflow-conditions.mjs
bash tests/ci/replay-publishing.sh .
bun tests/ci/artifact-verification.mjs
```

The publishing replay uses fake Docker and GitHub CLIs and a clean environment
with an explicit dummy stdin value.

## Local containers

From the repository root with Docker Engine, Buildx, and Compose v2 or later:

```bash
IMAGE_REVISION="$(git rev-parse HEAD)" docker compose up --build --wait --wait-timeout 60
node scripts/ci/smoke.mjs
docker compose logs --no-color
docker compose down --volumes --remove-orphans
```

Use `docker compose up --build` for attached logs, then press Ctrl+C and run the
same `down` command. Compose exposes the frontend at `http://localhost:8080`
and the backend at `http://127.0.0.1:5030`. Both host mappings bind to loopback.
Nginx serves `/calendar` with SPA routing and returns 404 for missing assets.
The backend exposes `/api/modules` and `/api/deadlines` with sample data. The
smoke tests check those response bodies, the frontend entry point and
production JavaScript bundle, and the backend CORS response for the frontend origin.

| Configuration | Default and use |
| --- | --- |
| `FRONTEND_PORT`, `BACKEND_PORT` | 8080 and 5030. Set these for host port conflicts. |
| `FRONTEND_ORIGIN` | `http://localhost:<FRONTEND_PORT>` in Compose. Set it to the exact browser origin for a different host name. |
| Backend `HOST`, `PORT` | Local app defaults to `127.0.0.1:5030`. The image binds to `0.0.0.0:5030`. Use `0.0.0.0` for container port mappings. |
| `SMOKE_FRONTEND_URL`, `SMOKE_BACKEND_URL` | Override the smoke URLs when using different host ports. Keep the frontend URL's origin aligned with `FRONTEND_ORIGIN`. |
| `IMAGE_REVISION` | Sets both OCI revision labels via Compose. Specify the source commit for traceable local builds. |

The current frontend reads bundled fixtures. Vite compiles browser configuration
into the assets at build time. The current application has no frontend API URL
to configure at build time or runtime. The pending integration in PR #6 currently
uses an absolute API URL. Before merging that change, make API configuration and
browser test data reproducible, then add a browser test that exercises the API
from the served frontend. Review a configurable API URL or a same-origin proxy
with that change.

Build the images independently:

```bash
revision=$(git rev-parse HEAD)
docker build --platform linux/amd64 --build-arg REVISION="$revision" -t sadcs-frontend:local frontend
docker build --platform linux/amd64 --build-arg REVISION="$revision" -t sadcs-backend:local backend
docker compose up --no-build --pull never --wait --wait-timeout 60
```

To run individual images, stop Compose first and use the same loopback port
mappings:

```bash
docker run --rm -p 127.0.0.1:8080:8080 sadcs-frontend:local
docker run --rm -p 127.0.0.1:5030:5030 -e FRONTEND_ORIGIN=http://localhost:8080 sadcs-backend:local
```

Check `docker compose ps` and `docker compose logs` when readiness fails. On a
Docker permission error, use a Docker host you are authorized to access. An
inaccessible daemon can still allow `docker compose config --quiet` to validate
the file.

## Security policy and maintenance

Gitleaks redacts all matched secret values. Confirmed secrets block CI. Rotate a
real leaked credential and follow the repository owner's incident response for
Git history. Docker contexts allow only build inputs and exclude local
credential patterns within source and public asset directories. Trivy scans
lockfile packages and the two final image archives, including their files and
image configuration for secrets. CI prints advisory IDs, affected versions,
fixed versions if provided, and a count of secret findings. Raw scan reports
are removed and kept out of artifacts.

High and critical vulnerabilities block CI, including findings without a vendor
fix. Medium, low, and unknown severities are reported for triage. Scanner,
registry and database errors block the relevant check. Start remediation by
confirming affected versions and upgrading a dependency or base image with its
compatibility checks. Any proposed exception must name the advisory, package or
image and affected version, justify applicability and compensating controls,
assign an owner, specify an expiry, and receive an independent review. Implement
an exception as a narrowly scoped, expiring policy change in the reviewed PR.
The current policy has zero exceptions.

Frontend and backend owners maintain their lockfiles and tests. QA/DevOps
maintains the workflow, base images and scanner pins. Update base tags and
matching OCI digests together after verifying the upstream amd64 manifests.
The backend copies the executable and license from the pinned upstream Node
24.24.0 Alpine amd64 image. Trivy inventories OS and application packages.
The copied executable does not appear as a Node.js runtime package in that
inventory. CI runs the executable with networking disabled, records the Node
and bundled-component versions, and checks the pinned Node version against
the latest security release in its major line using the official release index.
An older runtime or an unavailable security feed fails the container check.
For a Node patch update, review the upstream security announcement and bundled
component updates, refresh the CI version and both Node builder digests, and
rebuild and scan the images. The release check covers Node security releases.
Review upstream notices for newly disclosed bundled-component issues as well.

The current upstream Alpine and Nginx stable amd64 digests still need the
following patches:

| Exact pin | Where | Reason |
| --- | --- | --- |
| `busybox`, `busybox-binsh`, `ssl_client` at `1.37.0-r32` | Both images | Fixes `CVE-2026-140044`. |
| `zlib=1.4-r0` | Both images | Fixes `CVE-2026-4738` in the inherited `1.3.2-r1`. |
| `libcrypto3`, `libssl3` at `3.5.10-r0` | Backend | Fixes `CVE-2026-107494` and `CVE-2026-124709` in the Alpine OpenSSL libraries. |
| `libstdc++=15.2.0-r5` | Backend | Supplies the dynamically linked C++ library and pulls in its matching `libgcc` dependency. |

Alpine's stable repositories can supersede exact patch versions. If a pin
expires, check the target amd64 package index and advisory, update the related
packages together, and rebuild and rescan. Remove an override when the selected
upstream digest includes its fix. The refreshed audit found that the pinned
Alpine base already has patched musl and musl-utils, so neither needs an override.
The amd64 Node binary had no dynamic reference to libatomic, so the runtime
image does not install it.
Update action SHA pins and their version comments from official release tags.
Update scanner versions and SHA-256 checksums from release metadata. Rerun the
full gate when updating dependencies, runtime bases, actions, or scanners.
The Docker Hub owner maintains both repositories and rotates the Read/Write token
with the GitHub owner. Revoke retired credentials after confirming the replacement
through an authorized release. Do not grant Delete or Sandbox access.

## Docker Hub publishing

Both repositories are public. Obtain team authorization for public distribution
before enabling the publishing flag.

- [praveenkarunarathne/sadcs-frontend](https://hub.docker.com/r/praveenkarunarathne/sadcs-frontend)
- [praveenkarunarathne/sadcs-backend](https://hub.docker.com/r/praveenkarunarathne/sadcs-backend)

Only a successful push workflow for `refs/heads/main` can publish. Its archive
artifact is selected by ID from the same run. People with repository read
access can download the short-lived artifact. Image artifact upload and
publishing both require the public-distribution opt-in. The publishing job checks the
archive hashes, source revision, loaded image IDs and OCI revision labels. It
loads the archived images for transfer to the registry. The final publish step
authenticates with a short-lived local Docker config and passes the token over
standard input. The job serializes registry changes and checks the current
`main` SHA before authentication and again before promoting `latest`. A pending
job may be replaced by a newer queued job. If a stale rerun replaces the current
main job, rerun publication for the current eligible revision.

Both `sha-<full-commit-sha>` tags must exist and have the matching validated
image configs before either `latest` is promoted. Promotion copies the registry
manifest by digest. Review the recorded per-image digest in the job summary.
A commit tag names the source revision. A manifest digest identifies image
content. Use the digest for reproducible pulls. As registry-side defense in depth,
the Docker Hub owner can set **Specific tags are immutable** for
`^sha-[a-f0-9]{40}$` on both repositories if available, keeping `latest` mutable.
This Docker Hub setting is in beta.

Once an authorized release succeeds:

```bash
docker pull praveenkarunarathne/sadcs-frontend:latest
docker pull praveenkarunarathne/sadcs-backend:latest

# From a checkout of the published commit
tag="sha-$(git rev-parse HEAD)"
export FRONTEND_IMAGE="praveenkarunarathne/sadcs-frontend:$tag"
export BACKEND_IMAGE="praveenkarunarathne/sadcs-backend:$tag"
for image in "$FRONTEND_IMAGE" "$BACKEND_IMAGE"; do
  docker pull --platform linux/amd64 "$image"
  docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}} {{json .RepoDigests}}' "$image"
done
docker compose up --no-build --pull never --wait --wait-timeout 60
node scripts/ci/smoke.mjs
docker compose down --volumes --remove-orphans
```

Replace each `:tag` with `@sha256:<digest>` to pull the specific recorded
manifest. Use a common commit tag or the recorded digest pair if the two
`latest` references briefly diverge. Registry updates across repositories are
independent. If a release stops partway through, inspect both commit tags and
both `latest` tags, fix the reported registry or authorization problem, then
rerun **failed jobs** for the same still-current main run while the two-day image
artifact is available. A matching existing commit tag is reused. A different
image configuration is a hard failure. If the artifact expired and the build
cannot reproduce an already-published tag, use a new reviewed main revision for
the next release. Avoid overwriting an existing commit tag during recovery.

## Repository owner setup

1. In **Settings → Rules → Rulesets** create an active branch ruleset targeting
   exactly `main` and `develop`, or configure equivalent rules under
   **Settings → Branches**. Require a pull request, one independent approval,
   dismissal of stale approvals after a new commit, and conversation resolution.
   Require **CI quality gate** from GitHub Actions and up-to-date branches.
   The check becomes selectable after GitHub records a run. Block force pushes
   and deletion and restrict bypasses, including administrators where supported.
   Keep the publishing job outside required PR checks.
2. Assign independent review for `.github/workflows/`, `scripts/ci/`,
   Dockerfiles, Compose, and security policy. When the team names reviewers,
   list actual GitHub accounts in `CODEOWNERS` and enable required code-owner
   review. The ruleset applies to this public repository under current GitHub
   plans. Confirm the configured rules in Settings.
3. Under **Settings → Secrets and variables → Actions → Variables**, keep
   `DOCKERHUB_PUBLISH_ENABLED` unset or set to `false` while setting up
   publishing. In **Settings → Environments**, create `dockerhub-publish`. Under
   **Deployment branches and tags**, choose **Selected branches and tags**.
   Add a **Branch** rule for exact `main` and leave the tag allowlist empty.
   Configure independent required reviewers, prevent self-review, and disable
   administrator bypass where supported. GitHub uses environment deployment
   records for these controls. The job only publishes image manifests and layers.
4. Have the Docker Hub owner create a replacement token with Read/Write access,
   or use the current token if its owner still has it securely. In
   **Settings → Environments → dockerhub-publish → Environment secrets**, add
   the value directly as `DOCKERHUB_TOKEN`. Under **Settings → Secrets and
   variables → Actions → Secrets**, remove the repository secret of the same
   name and verify that the environment secret name remains listed. As part of the migration,
   confirm `DOCKERHUB_USERNAME` and `DOCKERHUB_NAMESPACE` remain repository
   variables with value `praveenkarunarathne`. The personal token may grant write
   access to other repositories in the account.
5. Once the team authorizes public distribution and the owner verifies the
   branch, reviewer and secret restrictions, add repository variable
   `DOCKERHUB_PUBLISH_ENABLED` with value `true` under
   **Settings → Secrets and variables → Actions → Variables**.
   This flag enables image artifacts as well as the protected publish job.
   If restrictions cannot be enforced, leave publication disabled and use a
   registry identity limited to these repositories behind an equivalent
   protected publishing process.
6. Capture the first PR and `develop` push run URLs and verify publication was
   skipped. Then capture the first authorized successful `main` run and its
   digest pair. Pull and smoke-test both images at that revision.

References

- [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
- [GitHub Actions concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
- [GitHub Actions artifact access](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)
- [Bun lockfile migration](https://bun.com/docs/pm/lockfile)
- [Playwright browser installation](https://playwright.dev/docs/browsers)
- [Docker image build practices](https://docs.docker.com/build/building/best-practices/)
- [NGINX unprivileged images](https://github.com/nginx/docker-nginx-unprivileged)
- [Alpine package management](https://docs.alpinelinux.org/user-handbook/0.1a/Working/apk.html)
- [Official Node Alpine Dockerfile](https://github.com/nodejs/docker-node/blob/main/24/alpine3.24/Dockerfile)
- [Node.js 24.24.0 security release](https://nodejs.org/en/blog/release/v24.24.0/)
- [Node.js December 2026 security advisories](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)
- [Docker Compose readiness](https://docs.docker.com/reference/cli/docker/compose/up/)
- [Docker manifest promotion](https://docs.docker.com/reference/cli/docker/buildx/imagetools/create/)
- [Docker Hub immutable tags](https://docs.docker.com/docker-hub/repos/manage/hub-images/immutable-tags/)
- [Trivy Node.js coverage](https://trivy.dev/docs/latest/coverage/language/nodejs/)
- [Trivy container image scanning](https://trivy.dev/docs/latest/target/container_image/)
