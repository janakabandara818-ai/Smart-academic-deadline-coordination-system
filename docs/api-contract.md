# SADCS Backend API Contract (Sprint 2)

Base URL (local): `http://localhost:5030`
All requests and responses use JSON.
Data is sandbox data kept in server memory. It resets when the server restarts (Firestore comes in Sprint 3).

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/deadlines` | List all deadlines, sorted by date |
| GET | `/api/deadlines?moduleId=EE2101` | List one module's deadlines (`All` returns every deadline) |
| GET | `/api/modules` | List modules |
| POST | `/api/deadlines` | Create a new deadline |

## POST /api/deadlines

### Request

```json
{
  "moduleId": "EE2101",
  "title": "Signals Lab",
  "type": "Lab",
  "complexity": "Medium",
  "date": "2026-11-19",
  "time": "17:00",
  "description": "Optional notes"
}
```

### Validation rules

| Field | Required | Rule |
|---|---|---|
| moduleId | Yes | Must be an existing module ID (CS3202, EE2101, SE3205) |
| title | Yes | 3 to 120 characters |
| type | Yes | Quiz, Lab, Assignment or Project |
| complexity | Yes | Low, Medium or High |
| date | Yes | Valid Gregorian calendar date in `YYYY-MM-DD` format, including leap-year rules |
| time | No | `HH:mm` (24-hour). Default `23:59` |
| description | No | String up to 500 characters after trimming. Omission defaults to `""`. An empty string is valid. |

A supplied non-string description, including `null`, returns HTTP 400 with
`description` in `details`.

### 201 Created

```json
{
  "deadline": {
    "id": "d-7530bced-0ae6-415f-9e7d-3670f048f160",
    "moduleId": "EE2101",
    "title": "Signals Lab",
    "type": "Lab",
    "complexity": "Medium",
    "date": "2026-11-19",
    "time": "17:00",
    "description": "Optional notes",
    "source": "SADCS sandbox"
  }
}
```

### 400 Bad Request

```json
{
  "error": "Invalid deadline data",
  "details": [
    { "field": "date", "message": "Must be a real date in YYYY-MM-DD format" }
  ]
}
```

Malformed JSON returns `400 { "error": "Invalid JSON body" }`.

## Why validate on the server?

Anyone can send data without the form (for example with Postman). Server validation protects the shared data.
