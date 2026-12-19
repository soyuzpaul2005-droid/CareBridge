# Backend Workspace & API Contract

Develop the backend inside this `backend/` folder on your branch (for example `feat/backend`) so it merges cleanly with `frontend/`.

> **Security rule:** Keep `GENIFFY_API_KEY` only in `backend/` / root `.env` (never expose it in `frontend/`).

## Endpoints Expected by `frontend/`

The frontend reads `VITE_API_URL` (default `http://localhost:8000` in `frontend/.env.example`) via `frontend/src/lib/api-client.ts`.

### 1. Health Check
- **GET** `/api/health`
- **Response (`200 OK`)**:
  ```json
  { "status": "ok" }
  ```

### 2. Submit Appointment Request
Called by `frontend/src/components/home/appointment.tsx` on form submit.
- **POST** `/api/appointments`
- **Request JSON**:
  ```json
  {
    "name": "Jane Doe",
    "email": "jane@example.com",
    "phone": "+1 555 0100",
    "specialty": "Heart care",
    "consent": true
  }
  ```
- **Response (`201 Created` or `200 OK`)**:
  ```json
  {
    "id": "appt_123",
    "status": "received",
    "message": "Your request has been saved."
  }
  ```
- **Error Responses**:
  - `422` / `400` with optional `{ "fieldErrors": { "name": "...", "email": "...", "specialty": "..." } }`
  - `429` for rate-limited requests (the frontend handles `429` specifically)

### 3. CORS
Enable CORS for the Vite dev server origin (`http://localhost:5173`) and your deployed frontend origin.

## Merging With Frontend
1. `git checkout -b feat/backend`
2. Add your backend code inside `backend/` (e.g. FastAPI, Flask, or Express).
3. Push `feat/backend` and open a PR into `main`.
