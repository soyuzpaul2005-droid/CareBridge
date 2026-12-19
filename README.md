# CareBridge

A continuity-of-care patient record that travels with patients across Kolkata
hospitals (SSKM, NRS, Calcutta Medical College, private clinics). Hackathon build.

```bash
npm install
npm run dev     # http://localhost:3000
```

All patients are **fictional TEST DATA**.

## The page

The frontend uses the **Everwell** design, merged from
[everwell-hospital-buildathon](https://github.com/soyuzpaul2005-droid/everwell-hospital-buildathon)
(commit 365dd3c): a cream and deep-green page with lime calls to action, one
long page in five sections. Everything on it reads and writes the real API;
nothing is simulated in the browser.

| Section | What it holds |
| --- | --- |
| Header | Section links, English / বাংলা, Demo Mode badge, **Load Hackathon Demo**, and the TEST DATA strip (sticky, so it is on every screen) |
| Hero | One record, every doctor; shortcuts to the sections |
| 01 Patient Memory | Hospital context and clinical date, patient picker, reset, consent card, then six cards: allergies, active medicines, recent labs, visits and hospitals, consent (pause sharing, delete history), language. Locked until the patient consents. After a delete, **Restore Demo Patient** brings the scripted history back |
| 02 Live Briefing | Visit reason with quick chips, proposed medicines and tests, then the 30-second briefing: red and amber alerts, three columns, Stop / Change dose |
| 03 Visit Timeline | Every visit and medicine correction, newest first; search, filters (all, allergies, lab tests, corrections), status tags (Active, Superseded, Allergy Recorded, Corrected) and **Edit / Correct** for a past visit |
| 04 Add a Visit | Text, Voice and Photo Scan tabs, Test Prescription Clash, a patient-consent box before saving, **Insert Sample Dictation** and **Simulate Sample Prescription Scan** for demos without a microphone or photo |
| 05 Guide | How it works (FAQ), then the footer |

Styles: `src/app/everwell.css` is the Everwell stylesheet (plain CSS) with the
CareBridge additions at the end. `src/app/globals.css` maps Tailwind's teal and
slate scales onto the Everwell palette, so the components written in Tailwind
take the same look; amber and red stay Tailwind's, for clinical alerts.

## Hackathon demo (one click)

Press **Load Hackathon Demo** in the top bar. It:

1. resets **Ramesh Das** (54 M, `CB-1003`) to one visit: SSKM Hospital, 4 weeks
   ago, with Lower Respiratory Tract Infection, a penicillin allergy (severe
   rash), a CBC & HbA1c blood test (HbA1c 7.4 %) and Azithromycin 500 mg (a
   3-day course, since finished);
2. switches the hospital to **NRS Medical College (Today)**, records consent
   for this test patient, and sets the visit reason to *Persistent throat
   infection & fever*;
3. proposes **Amoxicillin 500mg** and an **HbA1c Test**, so the briefing opens with
   the red **allergy clash** (Amoxicillin is a penicillin) and the amber
   **repeated test** (HbA1c done 28 days ago at SSKM).

Press it again at any time to start over. It touches only Ramesh: the other
patients and the clinical date stay as they are. "4 weeks ago" is counted from
the clinical date, so it still holds after the clock has been moved.

## Memory: Geniffy or mock

Each patient has one isolated memory space, `patient-<id>`, holding:

| File | What it is |
| --- | --- |
| `/carebridge/record.json` | The structured record, kept verbatim: the source of truth |
| `/carebridge/summary.md` | Plain-English summary of what is true now, for recall |
| `/carebridge/consent.json` | Which hospitals the patient has allowed, each for 12 hours |

- **With a key:** copy `.env.example` to `.env.local` and set `GENIFFY_API_KEY`.
  Spaces then live in Geniffy (`files.put` / `files.get` keep text exactly,
  `contextFull` recalls notes about today's visit reason, `forgetSpace` erases).
- **Without a key:** a local mock with the same interface, seeded with the demo
  history at startup. Data survives page reloads and resets when the server
  restarts. Its recall is a keyword match; Geniffy's matches by meaning.

The clinical logic (`src/lib/careRecord.ts`) is pure TypeScript and identical
for both. With Geniffy, press **Reset demo data** once to load the test history.

## API

Every patient route needs the asking hospital (`hospitalId`) to hold consent,
except granting it. In production the hospital would come from login, not the
request body.

| Method & path | Body / query | Does |
| --- | --- | --- |
| `GET /api/patients` | | Directory (names only) and live backend |
| `POST /api/patients/:id/consent` | `{ hospitalId }` | Patient consents for this hospital |
| `GET` / `DELETE /api/patients/:id/consent` | `?hospitalId=` | Check / withdraw consent |
| `POST /api/patients/:id/briefing` | `{ hospitalId, visitReason, proposedMedicines?, proposedTests? }` | 30-second briefing |
| `POST /api/patients/:id/visits` | `{ hospitalId, visit: { hospitalId?, date?, doctor, diagnoses, medicines, allergies, labTests, ... } }` | Save a visit. The top-level `hospitalId` is the hospital asking (its consent is checked); `visit.hospitalId` is where the visit happened |
| `POST /api/extract-prescription` | multipart: `patientId`, `hospitalId`, `image` (JPEG/PNG/WebP/GIF, under 5 MB), or `sample=1` instead of an image | Read a prescription or lab-report photo into fields to review (or the built-in TEST DATA sample). Saves nothing |
| `POST /api/patients/:id/clash-check` | `{ hospitalId, medicines }` | Allergy clashes, saves nothing |
| `POST /api/patients/:id/corrections` | `{ hospitalId, correction }` | Stop a medicine or change a dose |
| `GET /api/patients/:id/passport` | `?hospitalId=` | The record without a visit reason: memory cards and timeline (with statuses and corrections) |
| `POST /api/patients/:id/visits/:visitId/amendments` | `{ hospitalId, doctor?, amendment: { note, diagnoses?, date? } }` | Correct a past visit. Replaced diagnoses are retired, not erased, and the note is kept |
| `DELETE /api/patients/:id/history` | `?hospitalId=` | Erase the memory space for good |
| `POST /api/demo/reset` | | Reload the demo patients and put the clock back to today |
| `POST /api/demo/hackathon` | | Reset Ramesh Das to his SSKM visit 4 weeks ago (his consent is cleared) |
| `POST /api/demo/restore` | `{ patientId }` | Put one demo patient back to their scripted history (consent is cleared) |
| `GET /api/health` | | `{ status: "ok", backend }` |
| `GET` / `POST /api/demo/clock` | `{ date }` | Read / move forward the clinical date |

Errors are `{ error: { code, message, issues? } }` with status 400, 403
(`consent_required`), 404, 409 or 502.

### Rules

- **Medicines:** giving a medicine again at a new dose supersedes the old
  instruction; a medicine marked `stopped` retires it. A correction retires
  *every* active instruction for that medicine, so an older one from another
  hospital cannot linger. Nothing is erased; retired entries stay in history.
- **Lab tests:** the briefing shows the latest result of each test from the
  last year; one done within 30 days is flagged as a repeat risk. A *proposed*
  test is matched to recorded ones by name, ignoring filler words and common
  aliases, so "HbA1c Test" matches "CBC & HbA1c Blood Test"
  (`src/lib/clinical/labMatch.ts`).
- **Allergy clashes:** proposed and active medicines are checked against
  allergies by exact drug, drug class (with common Indian brands such as
  Augmentin, Septran, Combiflam) and penicillin/cephalosporin cross-reactivity.
  This is a small demo rule set, not a validated drug database. Alerts carry a
  `kind` and `drugClassId`, so the UI writes the message in English or Bengali.
- **Paper records:** a visit can be entered for another hospital and an earlier
  date (a slip the patient brings). It is marked as entered by the hospital that
  typed it in. An older record never replaces a newer instruction: a medicine
  already changed later is kept as history, and an old "stop" does not stop a
  medicine restarted since.
- **Clinical date (demo):** the Hospital Context bar can move "today" forward
  (+1, +2, +4 weeks or a picked date) to act out a patient coming back to
  another hospital weeks later. New visits are dated on it, lab ages and the
  30-day window follow it, and consent (12 hours) lapses as it moves. It only
  moves forward, so nothing is ever dated in the future; Reset demo data puts
  it back. The offset lives in server memory and is lost on restart.

## Recording a visit

The visit form has three tabs. **Text Entry** holds every field (hospital,
date, doctor, notes, diagnoses, medicines, allergies, lab tests), a **Test
Prescription Clash** box that checks a medicine against the patient's allergies
without saving, and the Save button, which checks for clashes once more.
**Voice Input** uses the browser's Web Speech API (`en-IN`, `bn-IN`, `bn-BD`)
to fill the notes; Chrome and Edge send the audio to their own speech service,
and Firefox has none. **Photo Scan** shrinks the photo in the browser, sends it
to `/api/extract-prescription`, and puts what was read into Text Entry for review.

Photo Scan reads the image with Claude (`claude-opus-5-5`, structured output)
when `ANTHROPIC_API_KEY` is set in `.env.local`. Without it, a clearly labelled
sample prescription comes back instead, so the flow can be shown. Either way
nothing is saved until the doctor saves the visit. With a key, the photo goes to
Anthropic, so use test documents only.

## Layout

| Path | What it does |
| --- | --- |
| `src/lib/geniffy.ts` | Server-side memory API: consent, `saveVisit`, `briefing`, `correct`, `deletePatientHistory` |
| `src/lib/careRecord.ts` | Pure record logic: applying visits and corrections, building the briefing |
| `src/lib/clinical/allergyClash.ts` | Drug classes and clash detection |
| `src/lib/clinical/labMatch.ts` | Matching a proposed test to recorded results |
| `src/lib/memory/` | Backend interface, Geniffy adapter, mock |
| `src/lib/schemas.ts` | zod validation; input types are inferred from it |
| `src/lib/api.ts` | Typed browser client for the routes |
| `src/app/api/` | Route handlers |
| `src/lib/extraction/` | Photo reading: the output schema, Claude call and sample fallback |
| `src/lib/speech.ts` | Types for the browser's speech recognition |
| `src/components/` | Dashboard (the five sections), header, consent card, session toolbar and delete dialog, visit reason, briefing, visit form (`visit/` holds its voice, photo and clash-check parts) |
| `src/components/home/` | Everwell sections: hero, memory cards, visit timeline, guide (FAQ), footer |
| `src/app/everwell.css` | The Everwell stylesheet, plus CareBridge additions |
| `docs/everwell-api-contract.md` | The Everwell backend contract, mapped to these routes |
| `test_geniffy.py` | Geniffy SDK smoke test (save, wait, briefing, forget). Needs `pip install geniffy`; reads the key from `.env.local` |
| `.agents/mcp_config.example.json` | Geniffy MCP server config for coding agents (Path 2). Copy to `.agents/mcp_config.json`, which is git-ignored |
| `AGENTS.md` | Next.js agent notes, then the Buildathon rules for coding agents |
| `frontend/`, `backend/README.md` | The original Everwell prototype (React + Vite, demo data in the browser) and its backend contract, kept as they were. Not part of the Next.js build; the app above supersedes it |
| `src/data/` | Hospitals, the TEST DATA history (dates relative to today) and the hackathon demo scenario |
