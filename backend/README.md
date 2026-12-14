# Backend prototype

The backend starts with labelled sample fixtures, with three modules and five
deadlines. Since Sprint 2, lecturers can also create deadlines through
`POST /api/deadlines`. New deadlines are kept in server memory (sandbox data) and
reset when the server restarts; Firestore persistence is planned for Sprint 3.
It does not connect to live Moodle or require credentials.

With npm instead of Bun:

```bash
cd backend
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev              # http://localhost:5030
npm test
```

Install Bun and Node.js (validated with Bun 1.4.4 and Node 24.22.0), then run from
the repository root:

```bash
cd backend
bun install
bun run start
```

The API listens on `http://127.0.0.1:5030`. For automatic restarts during development,
use `bun run dev` instead. Stop the server with Ctrl+C.

Configuration is optional: copy `backend/.env.example` to `backend/.env` and set
`PORT` or `FRONTEND_ORIGIN`. Defaults are `5030` and `http://localhost:5173`.
Run backend commands from `backend/` so dotenv can load that file. Keep `.env`
and credentials out of Git.

With the server running, use another terminal to check the API:

```bash
curl http://127.0.0.1:5030/api/modules
curl http://127.0.0.1:5030/api/deadlines
curl 'http://127.0.0.1:5030/api/deadlines?moduleId=EE2101'
```

Module IDs are `CS3202`, `EE2101` and `SE3205`. Deadline responses contain
`source`, `moduleId`, `count` and `deadlines`. Omit `moduleId` or use `all` for
all records; an unknown ID returns an empty array with count 0. Empty, repeated
or bracketed `moduleId` parameters select all records. Module IDs accept
surrounding whitespace and case differences; the `all` keyword accepts case
differences but must have no surrounding whitespace.

To create a deadline (Sprint 2):

```bash
curl -X POST http://127.0.0.1:5030/api/deadlines \
  -H 'Content-Type: application/json' \
  -d '{"moduleId":"EE2101","title":"Signals Lab","type":"Lab","complexity":"Medium","date":"2026-11-19","time":"17:00"}'
```

A valid deadline returns HTTP 201 with the saved `deadline`. Invalid data, such as
an impossible date (`2026-02-30`) or an unknown module, returns HTTP 400 with a
`details` list naming each wrong field. Dates use `YYYY-MM-DD` and follow
Gregorian leap-year rules. The optional `description` must be a string when
supplied, and defaults to an empty string when omitted. A supplied non-string
value returns HTTP 400 with a `description` error. See
[the API contract](../docs/api-contract.md) for request and response examples.

Malformed JSON returns HTTP 400 with a safe JSON error. Other request-parser
errors retain their HTTP status without exposing internal error details. JSON
bodies are limited to 16 KB. Unsupported routes and methods return HTTP 404.

Run the existing automated checks from `backend/`:

```bash
bun run test
bun test tests/deadlineService.test.js
```

The first command runs the package test script using Node (service tests, the
empty-dataset API test and the create-deadline API tests); the second explicitly
runs the five service tests with Bun. GitHub Actions runs `npm test` on every push
and pull request to `develop` or `main`. No lint script is configured. See
[the backend QA report](../qa/SADC-57/backend/REPORT.md) for API regression commands
and empty-dataset HTTP coverage.
