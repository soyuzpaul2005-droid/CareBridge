# CareBridge — Continuity of Care Patient Passport (Buildathon 2026)

Clean **React + Vite + Tailwind** frontend for **CareBridge** (Continuity of Care Patient Passport across Kolkata hospitals: SSKM, NRS, Calcutta Medical College, and Private Clinics) paired with a separate `backend/` workspace for cross-device team development using **Geniffy shared agent memory (Path 2)**.

## Project Structure

- [`frontend/`](frontend/) — React + Vite + Tailwind CareBridge UI with bilingual **English / বাংলা** support (`src/lib/i18n.ts`), interactive 30s Doctor Briefing (`02 / LIVE BRIEFING`), SSKM → NRS allergy clash & 30-day duplicate test alerts, Visit Timeline (`03 / VISIT TIMELINE`), and Text / Voice (`en-IN` / `bn-IN`) / Scan Prescription visit capture (`04 / ADD A VISIT`).
- [`backend/`](backend/) — Backend workspace & API contract ([`backend/README.md`](backend/README.md)) for your teammate on another device.
- [`test_geniffy.py`](test_geniffy.py) — Minimal Geniffy SDK smoke test (`save`, `wait`, `briefing`, `forget_space`).
- [`AGENTS.md`](AGENTS.md) — Buildathon rules & Path 2 shared-memory workflow.

## Quick Start

### 1. Frontend (Device 1)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 2. Backend (Device 2)
See [`backend/README.md`](backend/README.md) for the exact CareBridge endpoints (`/api/briefing`, `/api/visits`, `/api/memories/correct`, `/api/forget`, `/api/extract-prescription`).

### 3. Shared Agent Memory (Path 2)
1. Create a scoped teammate key for the shared project space (`team_carebridge`):
   ```bash
   curl -X POST https://api.geniffy.com/v1/keys \
     -H "Authorization: Bearer $GENIFFY_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"space": "team_carebridge", "name": "teammate-backend", "expires_at": "2027-01-31"}'
   ```
2. On each device, copy `.agents/mcp_config.example.json` to `.agents/mcp_config.json` (git-ignored) and paste that device's bearer key.
3. Turn on **"Approve before agents use them"** at https://geniffy.com/app/skills/review for `team_carebridge`.

## Security
- Never commit `.env`, `frontend/.env`, or `.agents/mcp_config.json`.
- `GENIFFY_API_KEY` belongs only in server/terminal environments — never in `frontend/` browser code.
