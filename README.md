# CareVault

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
CareVault additions at the end. `src/app/globals.css` maps Tailwind's teal and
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

## Accounts

Anyone can sign up at `/account` with an email and password. A new account is
empty: demo patients and the sample vault are only for visitors who are not
signed in.

- Each account has its own patients and its own vault. The server checks the
  owner on every read and write ([`src/lib/accounts.ts`](src/lib/accounts.ts),
  [`src/lib/patientsStore.ts`](src/lib/patientsStore.ts),
  [`src/lib/whatsapp/http.ts`](src/lib/whatsapp/http.ts)). Hospital records are
  kept in Geniffy, one memory space per patient.
- Passwords are stored as scrypt hashes and sessions as hashes of a random
  cookie, which lasts 14 days. Sign-in tries are limited.
- The admin sheet lists demo patients and patients added before accounts
  existed. It never shows records that belong to an account.
- Photos and PDFs of reports are kept with the report. If photo reading is not
  switched on (`ANTHROPIC_API_KEY`), people type in what the paper says. Sample
  values are never used in an account.
- **Delete my account** erases the account, its vault, files, WhatsApp link and
  Geniffy memory spaces.

Not there yet: confirming the email address and resetting a forgotten password.
Both need an email service.

## WhatsApp Vault

Patients add papers on the website or as a WhatsApp photo, then get any of them
back in WhatsApp by asking for it. Open the **DigiLocker** page (`/digilocker`)
and press **WhatsApp Vault**.

### Demo (no WhatsApp account needed)

The drawer holds a chat simulator. It runs the same agent as the real webhook
([agent.ts](src/lib/whatsapp/agent.ts)) on the vault you have open.

1. Press **Upload Rx / Lab**, then **Try Sample Lab Report (Creatinine)**, and
   save it. In the simulator send `Give my Creatinine report`. A short summary
   comes back with a link that counts down from 10 minutes and opens once.
2. Send `Give my prescription`. Several match, so the agent asks for the date
   and the doctor's name. Reply `12 Dec Dr. Sen` to get the right one.
3. Turn on **Require PIN on WhatsApp Fetch** and ask again. The chat leaves the
   results out, and the link asks for the PIN.
4. Choose **Unknown phone** to see a stranger refused. Choose **No signal** to
   see messages wait on the phone and go out later.
5. Each step appears in the **Audit Log** with the time, the masked number and
   when the link expires.

| Message | What comes back |
| --- | --- |
| `Give my <report>`, `Get <report>` | The report if exactly one matches, otherwise a question about its date and doctor |
| `12 Dec Dr. Sen` | The report with that date and doctor |
| `LIST`, `LATEST` | Numbered titles and dates, without results. Reply with a number to get one |
| A photo of a paper | It is read and saved. Its medicines join the patient's list only after they are approved on the website |
| `UNLINK` | Disconnects the phone |

All of it works in English and Bengali.

### How records stay private

| Risk | What stops it |
| --- | --- |
| A forged webhook call | `X-Hub-Signature-256` is checked over the raw body with `META_APP_SECRET`, in constant time. A call that fails gets a 401 before it is read. The old SHA-1 header is ignored ([route.ts](src/app/api/webhooks/whatsapp/route.ts), [security.ts](src/lib/whatsapp/security.ts)) |
| Another person's phone | A phone sees records only after it sends a one-time code made on the website. Numbers are kept only as a keyed SHA-256 hash, and every report is bound to the hash of its owner's phone ([vault.ts](src/lib/whatsapp/vault.ts)) |
| A forwarded link | It is signed, opens once and expires after 10 minutes. It holds no report id, and its token sits after the `#`, so it never reaches server logs |
| An unlocked phone in other hands | The 4-digit Vault PIN. It is typed on the secure page, never in the chat, and five wrong tries lock it for 15 minutes |
| Logs | Errors are logged without phone numbers, messages or report text ([http.ts](src/lib/whatsapp/http.ts)). Every request goes to the Audit Log: sent, more details needed, or refused |

Limits of this build:

- Visitors who are not signed in all share the sample vault, so a real phone
  cannot be linked to it. A vault made with **Create my private vault** opens for
  anyone who has its id. Only an account's vault is private. Use test data only.
- Photos sent to a real number are read only when `ANTHROPIC_API_KEY` is set.
  Without it the agent says so and saves nothing. The simulator saves a sample
  and says that it is one.
- The secure page shows the original photo or PDF only for reports added in an
  account. Photos sent over WhatsApp are read, but not kept.
- Without MongoDB, linked phones, PINs, links and WhatsApp audit entries live in
  server memory and are lost on restart.

### Connect a real WhatsApp number

1. In the [Meta App Dashboard](https://developers.facebook.com/apps), create an
   app with the use case **Connect with customers through WhatsApp**. Under
   **Use cases > Customize > API Setup**, copy the phone number ID into
   `WHATSAPP_PHONE_NUMBER_ID` and an access token into `WHATSAPP_ACCESS_TOKEN`.
   That token expires quickly, so use a
   [system user token](https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens#system-user-access-tokens)
   for anything longer than a short test.
2. Copy the app secret from the app's **Basic** settings into `META_APP_SECRET`,
   choose a long random text for `WHATSAPP_VERIFY_TOKEN`, put the number patients
   write to in `WHATSAPP_NUMBER`, and deploy with these set.
3. Under **Use cases > Customize > Configuration**, enter
   `https://<your site>/api/webhooks/whatsapp` and the same verify token, then
   subscribe to the **messages** field.
4. On the DigiLocker page open **WhatsApp Vault**, press **Create my private
   vault**, then **Link my phone**, and send the code from that phone.

### Test with Kapso's free number

[Kapso's test number](https://docs.kapso.ai/docs/how-to/whatsapp/use-sandbox-for-testing)
needs no Meta business portfolio and no card. It is for testing only: it answers
just the phones that are added in the Kapso project, and photos are not read.

1. Create a project on [kapso.com](https://app.kapso.ai/users/sign_up).
2. Under **WhatsApp**, **Sandbox**, add the phone's number and send the code it
   shows from that phone. Do the same for every other test phone.
3. Under **Integrations**, **API keys**, create a key. Set `KAPSO_API_KEY` to it
   and deploy.
4. Open **WhatsApp Vault** once. The website then tells Kapso where to send
   messages, and shows the number only if the key works.
5. Link the phone as in step 4 above.

Kapso signs its calls with a secret that the website makes from the key. Calls
that are not signed with it are refused with a 403
([route.ts](src/app/api/webhooks/kapso/route.ts), [kapso.ts](src/lib/whatsapp/kapso.ts)).
Each reply uses a little of the project's
[credit](https://docs.kapso.ai/docs/whatsapp/meta-message-billing#sandbox-service-messages).

### Test with 360dialog's free number

[360dialog's test number](https://docs.360dialog.com/docs/get-started/sandbox)
needs no account and no Meta business portfolio. It is for testing only: a key
answers just the phone that asked for it, sends up to 25 messages, and cannot
fetch photos.

1. In WhatsApp, send `START` to +55 11 4673 3492. The answer holds an API key.
2. Set `D360_API_KEY` to it and deploy. For more test phones, add each phone's
   key after a comma.
3. Open **WhatsApp Vault** once. The website then tells 360dialog where to send
   messages, and shows the number only if a key works.
4. Link the phone as in step 4 above.

360dialog does not sign its calls, so the address it is given holds a secret made
from the key. Calls without it are refused with a 403
([route.ts](src/app/api/webhooks/d360/route.ts), [d360.ts](src/lib/whatsapp/d360.ts)).

### Use Twilio instead of Meta

Twilio needs no Meta business portfolio for its
[test number](https://www.twilio.com/docs/whatsapp/sandbox), but the account has
to be upgraded first. A
[free trial](https://www.twilio.com/docs/usage/trials#trial-restrictions) only
sends Twilio's own templates: messages arrive here, and the replies are refused
with error 21654. Each phone has to join first and again after three days.

1. In the Twilio Console open **Send a WhatsApp message** and send the `join`
   code from your phone.
2. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_WHATSAPP_NUMBER`
   (Twilio's number, digits only), and deploy.
3. Under **Receive a message**, set the webhook to
   `https://<your site>/api/webhooks/twilio` with the method **POST**.
4. Link the phone as in step 4 above.

Calls are refused with a 403 unless `X-Twilio-Signature` matches
([route.ts](src/app/api/webhooks/twilio/route.ts)).

### Routes

| Method & path | Does |
| --- | --- |
| `POST /api/webhooks/kapso` | Incoming messages through Kapso's test number |
| `POST /api/webhooks/d360` | Incoming messages through 360dialog's test number |
| `POST /api/webhooks/twilio` | Incoming messages through Twilio |
| `GET` / `POST /api/webhooks/whatsapp` | Meta's setup check / incoming messages |
| `GET /api/whatsapp/status` | Linked phone, PIN setting, photos to review and WhatsApp audit entries of one patient |
| `POST` / `DELETE /api/whatsapp/link` | Make a one-time code / unlink the phone |
| `PUT /api/whatsapp/pin` | Turn the Vault PIN on or off |
| `POST /api/whatsapp/simulate` | One message or photo from the simulator |
| `POST /api/whatsapp/report` | Check or open the report behind a secure link |
| `DELETE /api/whatsapp/uploads` | Drop a photo that waits for review |

## Medicine Intelligence

Click a medicine on the DigiLocker page, in the pill schedule or in the doctor
brief. Its drawer explains what the medicine does, how to take it, its side
effects and where the information comes from, in English and Bengali, and can
read each tab aloud.

1. The built-in guide
   ([drugKnowledgeFallback.ts](src/data/drugKnowledgeFallback.ts)) shows at once,
   also offline. It covers eleven common medicines, among them telmisartan,
   metformin, aspirin, clopidogrel, aceclofenac, atorvastatin and pantoprazole.
2. [drugInfoService.ts](src/services/drugInfoService.ts) then asks
   [RxNorm](https://lhncbc.nlm.nih.gov/RxNav/APIs/RxNormAPIs.html) for the
   medicine's RxCUI and [openFDA](https://open.fda.gov/apis/drug/label/) for its
   official US label. Neither needs a key, and only the medicine's name is sent.
   Indian names are mapped first, such as paracetamol to acetaminophen.
3. The badge says what you are reading: `Live: openFDA + RxCUI 73494`, or
   `Saved offline copy` when there is no connection or no US label.

The `explain_medicine(generic_name, lang)` tool under **MCP Tools** uses the same
lookup. The built-in guide is general information written for this demo; no
doctor or pharmacist has reviewed it.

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
| `src/lib/digilocker/`, `src/components/digilocker/` | The DigiLocker page: family vault, uploads, safety alerts, pill schedule, consent, audit log and the WhatsApp Vault drawer |
| `src/lib/whatsapp/` | WhatsApp Vault on the server: commands, report matching, linked phones, PIN, one-time links and calls to Meta |
| `src/app/r/` | The secure page behind a report link |
| `src/services/drugInfoService.ts`, `src/components/medicine/` | Medicine Intelligence: the RxNorm and openFDA lookup, and the drawer |
| `src/app/everwell.css` | The Everwell stylesheet, plus CareVault additions |
| `docs/everwell-api-contract.md` | The Everwell backend contract, mapped to these routes |
| `test_geniffy.py` | Geniffy SDK smoke test (save, wait, briefing, forget). Needs `pip install geniffy`; reads the key from `.env.local` |
| `.agents/mcp_config.example.json` | Geniffy MCP server config for coding agents (Path 2). Copy to `.agents/mcp_config.json`, which is git-ignored |
| `AGENTS.md` | Next.js agent notes, then the Buildathon rules for coding agents |
| `frontend/`, `backend/README.md` | The original Everwell prototype (React + Vite, demo data in the browser) and its backend contract, kept as they were. Not part of the Next.js build; the app above supersedes it |
| `src/data/` | Hospitals, the TEST DATA history (dates relative to today) and the hackathon demo scenario |
