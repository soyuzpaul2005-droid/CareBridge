# Everwell API contract, and where it lives in CareBridge

This is the backend contract from the Everwell frontend
([everwell-hospital-buildathon](https://github.com/soyuzpaul2005-droid/everwell-hospital-buildathon),
`backend/README.md`, commit 365dd3c). That frontend called a separate server at
`VITE_API_URL` and fell back to demo data when it was offline.

After the merge there is no separate backend: the Everwell design runs inside
this Next.js app, and every call goes to the routes in `src/app/api/`. Nothing
falls back to demo data in the browser.

| Everwell contract | CareBridge route | Notes |
| --- | --- | --- |
| `GET /api/health` | `GET /api/health` | Also reports the live backend: `{ status, backend }` |
| `POST /api/briefing` | `POST /api/patients/:id/briefing` | Needs consent; `proposed` is split into `proposedMedicines` and `proposedTests` |
| `POST /api/visits` | `POST /api/patients/:id/visits` | Structured diagnoses, medicines, allergies and tests; the consent box is checked in the form, consent itself on the server |
| `POST /api/memories/correct` (medicine) | `POST /api/patients/:id/corrections` | Stop or change dose; the old instruction is retired, not erased |
| `POST /api/memories/correct` (visit) | `POST /api/patients/:id/visits/:visitId/amendments` | `{ note, diagnoses? }`; the original diagnosis stays on record |
| `POST /api/forget` | `DELETE /api/patients/:id/history` | Erases the patient's memory space |
| `POST /api/extract-prescription` | `POST /api/extract-prescription` | Field `image` (or `sample=1` for the built-in TEST DATA sample) |
| (patient memory cards, timeline) | `GET /api/patients/:id/passport` | The record without a visit reason |
| CORS for `localhost:5173` | not needed | Same origin |

The original contract follows, unchanged.

---

# Backend Workspace & CareBridge API Contract

Develop the backend inside this `backend/` folder on your branch (for example `feat/backend`) so it merges cleanly with `frontend/`.

> **Security rule:** Keep `GENIFFY_API_KEY` only in `backend/` or root `.env` — never send it to the browser or `frontend/`.

## Endpoints Expected by `frontend/`

The frontend reads `VITE_API_URL` (default `http://localhost:8000` in `frontend/.env.example`) via `frontend/src/lib/api-client.ts`. If the backend is offline, the frontend automatically runs in Demo Mode with synthetic Kolkata OPD data.

### 1. Health Check
- **GET** `/api/health` → `{ "status": "ok" }`

### 2. Generate 30-Second Doctor Briefing (`mem.briefing()`)
Called by `POST ${VITE_API_URL}/api/briefing`:
```json
{
  "patient_id": "demo_kolkata_patient_01",
  "hospital": "NRS Medical College",
  "reason": "Throat infection & fever",
  "proposed": "Amoxicillin 500mg, HbA1c Test"
}
```
Response (`200 OK`):
```json
{
  "hospital": "NRS Medical College",
  "reason": "Throat infection & fever",
  "proposed": "Amoxicillin 500mg, HbA1c Test",
  "allergies": [],
  "activeMeds": [],
  "recentTests": [],
  "allergyAlerts": [
    {
      "severity": "red",
      "title": "Penicillin allergy vs. \"amoxicillin\"",
      "detail": "Recorded at SSKM Hospital..."
    }
  ],
  "duplicateTestAlerts": [
    {
      "severity": "amber",
      "title": "HbA1c Test already completed 15 days ago",
      "detail": "Result at Calcutta Medical College..."
    }
  ],
  "summaryText": "..."
}
```

### 3. Save New Visit (`mem.memories.add()`)
- **POST** `/api/visits`
- Body: `{ "patient_id", "hospital", "date", "diagnosis", "medicines": [], "allergies": [], "labTests": [], "consent": true }`
- Response: `{ "id": "...", "memory_id": "..." }`

### 4. Correct Medicine Dose or Visit (`mem.memories.correct()`)
- **POST** `/api/memories/correct`
- Body: `{ "patient_id", "memory_id", "target_type": "medicine" | "visit", "target_id", "updated_text", "mark_stopped"?: boolean }`

### 5. Delete Patient History (`client.forget_space()`)
- **POST** `/api/forget`
- Body: `{ "patient_id": "demo_kolkata_patient_01" }`

### 6. Extract Prescription Photo (Optional OCR)
- **POST** `/api/extract-prescription` (`multipart/form-data` with `file`)
- Response: `{ "hospital", "diagnosis", "medicines", "allergies", "labTests" }`

### 7. CORS
Enable CORS for `http://localhost:5173` and your deployed frontend origin.
