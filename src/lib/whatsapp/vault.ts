import "server-only";

// What WhatsApp may reach in a CareVault vault: which phone belongs to which
// patient, the report index, the Vault PIN, one-time report links, photos that
// wait for review, and the audit trail of all of it.

import { randomUUID } from "node:crypto";
import { deleteVaultFromMongo, getVaultFromMongo } from "@/lib/digilocker/mongoRepo";
import type { AuditLogEntry, DocumentRecord, ExtractedPayload, FamilyVault } from "@/lib/digilocker/types";
import type { Lang } from "@/lib/types";
import { logFailure } from "./http";
import { reportMeta, reportMetas, type ReportMeta } from "./reportIndex";
import {
  hashOf,
  hashPin,
  isPin,
  maskSender,
  newLinkCode,
  newReportToken,
  readReportToken,
  type PinHash,
} from "./security";
import { store, type Row } from "./store";

/** One patient's records. Everything below is read and written per owner. */
export interface Owner {
  vaultId: string;
  patientId: string;
}

export const LINK_CODE_MINUTES = 10;
export const REPORT_LINK_MINUTES = 10;
const PIN_TRIES = 5;
const PIN_LOCK_MINUTES = 15;

const inMinutes = (n: number) => new Date(Date.now() + n * 60_000);
const keyOf = (o: Owner) => `${o.vaultId}/${o.patientId}`;
/** Only the two owner fields, so a longer row can be passed as a filter. */
const ownerOf = (o: Owner): Owner => ({ vaultId: o.vaultId, patientId: o.patientId });

// ---------------------------------------------------------------------------
// The vault itself
// ---------------------------------------------------------------------------

/** For servers without MongoDB, where only the browser keeps the vault. */
const copies = store<Row & { vault: FamilyVault }>("digilocker_vault_copies");

export async function findVault(vaultId: string): Promise<FamilyVault | null> {
  const { vault, mongoAvailable } = await getVaultFromMongo(vaultId);
  return mongoAvailable ? vault : ((await copies.get(vaultId))?.vault ?? null);
}

export async function findPatient(owner: Owner) {
  const vault = await findVault(owner.vaultId);
  return vault?.profiles.find((p) => p.id === owner.patientId) ?? null;
}

async function findDocument(owner: Owner, docId: string): Promise<DocumentRecord | null> {
  const patient = await findPatient(owner);
  const saved = patient?.documents.find((d) => d.id === docId);
  if (saved) return saved;
  const upload = await uploads.get(docId);
  return upload && keyOf(upload) === keyOf(owner) ? upload.doc : null;
}

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

// Kept apart from the vault, which a browser saves as a whole: an open tab
// with older data cannot erase these entries.
const audit = store<Row & AuditLogEntry & { vaultId: string }>("whatsapp_audit", ["vaultId"]);

/** For senders who belong to no patient. Not an id the website can ask for, and deleted after 90 days. */
export const NO_PATIENT: Owner = { vaultId: "-", patientId: "-" };

export async function addAudit(owner: Owner, entry: Omit<AuditLogEntry, "id" | "when" | "patientId">): Promise<void> {
  const id = `aud-wa-${randomUUID()}`;
  await audit.insert({
    _id: id,
    id,
    when: new Date().toISOString(),
    ...ownerOf(owner),
    ...entry,
    ...(owner === NO_PATIENT && { expiresAt: inMinutes(90 * 24 * 60) }),
  });
}

async function listAudit(owner: Owner): Promise<AuditLogEntry[]> {
  const rows = await audit.find(ownerOf(owner), { by: "when", limit: 100 });
  return rows.map(({ id, patientId, who, when, action, detail, maskedSender, tokenExpiry }) => ({
    id,
    patientId,
    who,
    when,
    action,
    detail,
    maskedSender,
    tokenExpiry,
  }));
}

const WEBSITE = "CareVault website";

// ---------------------------------------------------------------------------
// Linking a phone to a patient
// ---------------------------------------------------------------------------

/** Who sent a message, as given by a webhook call that Meta signed. Either can be missing. */
export interface WhatsAppSender {
  /** The phone number (wa_id), digits only. */
  phone?: string;
  /** Meta's business-scoped user id, which changes when the person changes number. */
  userId?: string;
}

interface LinkRow extends Row, Owner {
  phoneHash?: string;
  userHash?: string;
  maskedSender: string;
  linkedAt: string;
  /** The website's language when the phone was linked. */
  lang: Lang;
}

const links = store<LinkRow>("whatsapp_links", ["vaultId", "phoneHash", "userHash"]);
const codes = store<Row & Owner & { lang: Lang }>("whatsapp_link_codes", ["vaultId"]);

const ownerHash = (link: LinkRow | null | undefined) => link?.phoneHash ?? link?.userHash ?? null;

async function findLinks(sender: WhatsAppSender) {
  const phoneHash = sender.phone && (await hashOf("phone", sender.phone));
  const userHash = sender.userId && (await hashOf("user", sender.userId));
  const found = [
    ...(phoneHash ? await links.find({ phoneHash }) : []),
    ...(userHash ? await links.find({ userHash }) : []),
  ];
  return { phoneHash: phoneHash || undefined, userHash: userHash || undefined, found };
}

export type SenderCheck =
  | { status: "linked"; owner: Owner; ownerPhoneHash: string; lang: Lang }
  /** The number or the account belongs to someone else now, for example a recycled number. */
  | { status: "mismatch"; owner: Owner }
  | { status: "unknown" };

/** Which patient a verified sender is, if any. */
export async function checkSender(sender: WhatsAppSender): Promise<SenderCheck> {
  const { phoneHash, userHash, found } = await findLinks(sender);
  const link = found[0];
  if (!link) return { status: "unknown" };

  const differs = (saved?: string, now?: string) => saved !== undefined && now !== undefined && saved !== now;
  const changed = found.find((l) => differs(l.phoneHash, phoneHash) || differs(l.userHash, userHash));
  if (changed) return { status: "mismatch", owner: ownerOf(changed) };

  if (userHash && !link.userHash) await links.put({ ...link, userHash });
  return { status: "linked", owner: ownerOf(link), ownerPhoneHash: ownerHash(link) ?? "", lang: link.lang };
}

/** A code to send from the patient's own WhatsApp. It works once. */
export async function createLinkCode(owner: Owner, lang: Lang): Promise<{ code: string; expiresAt: string }> {
  const code = newLinkCode();
  const expiresAt = inMinutes(LINK_CODE_MINUTES);
  await codes.remove(ownerOf(owner));
  await codes.insert({ _id: await hashOf("code", code), ...ownerOf(owner), lang, expiresAt });
  return { code: `${code.slice(0, 4)}-${code.slice(4)}`, expiresAt: expiresAt.toISOString() };
}

/** Links the sender's phone to the patient the code was made for, in place of any earlier phone. */
export async function linkSender(
  sender: WhatsAppSender,
  code: string,
): Promise<{ status: "linked"; lang: Lang } | { status: "bad_code" | "other_patient" }> {
  const codeHash = await hashOf("code", code);
  const wanted = await codes.get(codeHash);
  if (!wanted) return { status: "bad_code" };
  const { phoneHash, userHash, found } = await findLinks(sender);
  if (!phoneHash && !userHash) return { status: "bad_code" };
  if (found.some((l) => l._id !== keyOf(wanted))) return { status: "other_patient" };
  if (!(await codes.take(codeHash))) return { status: "bad_code" };

  const owner = ownerOf(wanted);
  const { lang } = wanted;
  const maskedSender = maskSender(sender.phone ?? sender.userId ?? "");
  const linkedAt = new Date().toISOString();
  await links.put({ _id: keyOf(owner), ...owner, phoneHash, userHash, maskedSender, linkedAt, lang });
  await refreshIndex(owner.vaultId);
  await addAudit(owner, {
    who: "WhatsApp",
    action: "whatsapp_link_changed",
    detail: "Linked a phone to this vault with a one-time code",
    maskedSender,
  });
  return { status: "linked", lang };
}

export async function unlink(owner: Owner, who = WEBSITE): Promise<void> {
  const link = await links.take(keyOf(owner));
  if (!link) return;
  await refreshIndex(owner.vaultId);
  await addAudit(owner, {
    who,
    action: "whatsapp_link_changed",
    detail: "Unlinked the phone from this vault",
    maskedSender: link.maskedSender,
  });
}

// ---------------------------------------------------------------------------
// Report index
// ---------------------------------------------------------------------------

export interface ReportRow extends Row, Owner, ReportMeta {
  /** Keyed SHA-256 of the linked phone number or WhatsApp user id. Null while no phone is linked. */
  ownerPhoneHash: string | null;
}

const reports = store<ReportRow>("digilocker_report_index", ["vaultId", "ownerPhoneHash"]);
/** Photos sent over WhatsApp that the patient has not reviewed yet. */
const uploads = store<Row & Owner & { doc: DocumentRecord }>("whatsapp_uploads", ["vaultId"]);

const toRows = (owner: Owner, docs: DocumentRecord[], link: LinkRow | undefined): ReportRow[] =>
  reportMetas(docs).map((meta) => ({
    _id: `${keyOf(owner)}/${meta.docId}`,
    ...ownerOf(owner),
    ownerPhoneHash: ownerHash(link),
    ...meta,
  }));

/** Rebuilds a vault's index from its documents and the WhatsApp photos that wait for review. */
async function indexVault(vault: FamilyVault): Promise<void> {
  const { vaultId } = vault;
  const [linked, waiting] = await Promise.all([links.find({ vaultId }), uploads.find({ vaultId })]);
  const rows: ReportRow[] = [];
  for (const patient of vault.profiles) {
    const owner = { vaultId, patientId: patient.id };
    const link = linked.find((l) => l.patientId === patient.id);
    const saved = new Set(patient.documents.map((d) => d.id));
    rows.push(...toRows(owner, patient.documents, link));
    for (const upload of waiting.filter((u) => u.patientId === patient.id)) {
      if (saved.has(upload._id)) await uploads.remove({ _id: upload._id }); // Reviewed: now part of the vault.
      else rows.push(...toRows(owner, [upload.doc], link));
    }
  }
  await reports.replace({ vaultId }, rows);
}

async function refreshIndex(vaultId: string): Promise<void> {
  const vault = await findVault(vaultId);
  if (vault) await indexVault(vault);
}

/**
 * Called after the website saves a vault. Failing to erase is an error the
 * website must hear about; failing to index is not worth losing the save for.
 */
export async function vaultSaved(vault: FamilyVault, inMongo: boolean, erasedPatientIds: string[]): Promise<void> {
  if (!inMongo) await copies.put({ _id: vault.vaultId, vault });
  for (const patientId of erasedPatientIds) await erase({ vaultId: vault.vaultId, patientId });
  await indexVault(vault).catch((err) => logFailure("index", err));
}

/** @param ownerPhoneHash For WhatsApp: only rows bound to that phone are read. */
export async function listReports(owner: Owner, ownerPhoneHash?: string): Promise<ReportRow[]> {
  const match = ownerPhoneHash === undefined ? ownerOf(owner) : { ...ownerOf(owner), ownerPhoneHash };
  const rows = await reports.find(match);
  if (rows.length) return rows;
  await refreshIndex(owner.vaultId); // A vault saved before there was an index.
  return reports.find(match);
}

// ---------------------------------------------------------------------------
// Photos sent over WhatsApp
// ---------------------------------------------------------------------------

export async function saveUpload(owner: Owner, doc: DocumentRecord): Promise<void> {
  await uploads.insert({ _id: doc.id, ...ownerOf(owner), doc });
  await refreshIndex(owner.vaultId);
}

export async function discardUpload(owner: Owner, docId: string): Promise<void> {
  await uploads.remove({ _id: docId, ...ownerOf(owner) });
  await reports.remove({ ...ownerOf(owner), docId });
}

// ---------------------------------------------------------------------------
// The photo or PDF of a report, for people with an account
// ---------------------------------------------------------------------------

const files = store<Row & Owner & { dataUrl: string }>("digilocker_report_files", ["vaultId"]);

export async function saveReportFile(owner: Owner, docId: string, dataUrl: string): Promise<void> {
  await files.put({ _id: `${keyOf(owner)}/${docId}`, ...ownerOf(owner), dataUrl });
}

export async function deleteReportFile(owner: Owner, docId: string): Promise<void> {
  await files.remove({ _id: `${keyOf(owner)}/${docId}` });
}

export async function readReportFile(owner: Owner, docId: string): Promise<string | null> {
  return (await files.get(`${keyOf(owner)}/${docId}`))?.dataUrl ?? null;
}

// ---------------------------------------------------------------------------
// Vault PIN
// ---------------------------------------------------------------------------

const pins = store<Row & Owner & PinHash>("whatsapp_pins", ["vaultId"]);
const pinTries = store<Row & Owner>("whatsapp_pin_tries", ["vaultId"]);

/** Turns "Require PIN on WhatsApp Fetch" on with a 4-digit PIN, or off with null. */
export async function setPin(owner: Owner, pin: string | null): Promise<void> {
  if (pin === null) await pins.remove({ _id: keyOf(owner) });
  else await pins.put({ _id: keyOf(owner), ...ownerOf(owner), ...(await hashPin(pin)) });
  await pinTries.remove(ownerOf(owner));
  await addAudit(owner, {
    who: WEBSITE,
    action: "whatsapp_pin_changed",
    detail: `Set Require PIN on WhatsApp Fetch → ${pin === null ? "OFF" : "ON"}`,
  });
}

async function checkPin(owner: Owner, pin: string | undefined): Promise<"ok" | "pin_needed" | "pin_wrong" | "pin_locked"> {
  const saved = await pins.get(keyOf(owner));
  if (!saved) return "ok";
  if (!pin) return "pin_needed";
  // Each try first takes one of five places, so sending many guesses at once does not help.
  let place = 1;
  const take = () =>
    pinTries.insert({ _id: `${keyOf(owner)}/${place}`, ...ownerOf(owner), expiresAt: inMinutes(PIN_LOCK_MINUTES) });
  while (place <= PIN_TRIES && !(await take())) place += 1;
  if (place > PIN_TRIES) return "pin_locked";
  if (!(await isPin(pin, saved))) return "pin_wrong";
  await pinTries.remove(ownerOf(owner));
  return "ok";
}

// ---------------------------------------------------------------------------
// One-time report links
// ---------------------------------------------------------------------------

interface ReportTokenRow extends Row, Owner {
  docId: string;
  who: string;
  maskedSender: string;
}

const tokens = store<ReportTokenRow>("whatsapp_report_tokens", ["vaultId"]);

export async function createReportLink(
  owner: Owner,
  docId: string,
  sentTo: { who: string; maskedSender: string },
): Promise<{ doc: DocumentRecord; token: string; expiresAt: string; pinNeeded: boolean } | null> {
  const doc = await findDocument(owner, docId);
  if (!doc) return null;
  const expiresAt = inMinutes(REPORT_LINK_MINUTES);
  const { id, token } = await newReportToken(expiresAt);
  await tokens.insert({ _id: id, ...ownerOf(owner), docId, who: sentTo.who, maskedSender: sentTo.maskedSender, expiresAt });
  return { doc, token, expiresAt: expiresAt.toISOString(), pinNeeded: (await pins.get(keyOf(owner))) !== null };
}

export type ReportLinkState =
  /** The time left rather than a time of day, because a phone's clock can be wrong. */
  | { status: "ready"; pinNeeded: boolean; secondsLeft: number }
  /** gone: used before, or never valid. */
  | { status: "expired" | "gone" };

/** Whether a link still works. Looking does not use it up. */
export async function peekReport(token: string): Promise<ReportLinkState> {
  const link = await readReportToken(token);
  if (!link) return { status: "gone" };
  if (link.expired) return { status: "expired" };
  const row = await tokens.get(link.id);
  if (!row?.expiresAt) return { status: "gone" };
  const secondsLeft = Math.ceil((row.expiresAt.getTime() - Date.now()) / 1000);
  return { status: "ready", pinNeeded: (await pins.get(keyOf(row))) !== null, secondsLeft };
}

/** What the secure page shows. It holds no ids or file names. */
export interface SharedReport extends Pick<ReportMeta, "documentType" | "testOrTitle" | "doctorName" | "hospitalOrLab" | "recordDate"> {
  patient: string;
  isSample: boolean;
  /** The original photo or PDF, when it was kept. */
  file?: string;
  details: Pick<ExtractedPayload, "diagnoses" | "medications" | "labs" | "allergies">;
}

export type OpenedReport =
  | { status: "ok"; report: SharedReport }
  | { status: "expired" | "gone" | "pin_needed" | "pin_wrong" | "pin_locked" };

/** Opens the report behind a link and uses the link up. A wrong PIN does not. */
export async function openReport(token: string, pin?: string): Promise<OpenedReport> {
  const link = await readReportToken(token);
  if (!link) return { status: "gone" };
  if (link.expired) return { status: "expired" };
  const row = await tokens.get(link.id);
  if (!row) return { status: "gone" };

  const sender = { who: row.who, maskedSender: row.maskedSender };
  const pinCheck = await checkPin(row, pin);
  if (pinCheck !== "ok") {
    if (pinCheck !== "pin_needed") {
      await addAudit(row, {
        ...sender,
        action: "whatsapp_fetch_denied",
        detail: pinCheck === "pin_wrong" ? "Wrong Vault PIN on a secure link" : "Vault PIN locked after too many wrong tries",
      });
    }
    return { status: pinCheck };
  }

  if (!(await tokens.take(link.id))) return { status: "gone" };
  const [doc, patient, file] = await Promise.all([
    findDocument(row, row.docId),
    findPatient(row),
    readReportFile(row, row.docId),
  ]);
  if (!doc || !patient) return { status: "gone" };
  const { documentType, testOrTitle, doctorName, hospitalOrLab, recordDate } = reportMeta(doc);
  await addAudit(row, {
    ...sender,
    action: "whatsapp_report_opened",
    detail: `Opened "${testOrTitle}" from a secure link, which is now used up`,
  });
  const { diagnoses, medications, labs, allergies } = doc.extractedPayload;
  // A first name and an initial are enough for the patient to know whose report it is.
  const [first, ...others] = patient.name.split(" ");
  return {
    status: "ok",
    report: {
      documentType,
      testOrTitle,
      doctorName,
      hospitalOrLab,
      recordDate,
      patient: [first, others.at(-1)?.[0]].filter(Boolean).join(" "),
      isSample: doc.isSample === true,
      ...(file && { file }),
      details: { diagnoses, medications, labs, allergies },
    },
  };
}

// ---------------------------------------------------------------------------
// For the website
// ---------------------------------------------------------------------------

export interface VaultActivity {
  link: { maskedSender: string; linkedAt: string } | null;
  pinRequired: boolean;
  audit: AuditLogEntry[];
  uploads: DocumentRecord[];
}

export async function vaultActivity(owner: Owner): Promise<VaultActivity> {
  const [link, pin, entries, waiting] = await Promise.all([
    links.get(keyOf(owner)),
    pins.get(keyOf(owner)),
    listAudit(owner),
    uploads.find(ownerOf(owner)),
  ]);
  return {
    link: link && { maskedSender: link.maskedSender, linkedAt: link.linkedAt },
    pinRequired: pin !== null,
    audit: entries,
    uploads: waiting.map((u) => u.doc),
  };
}

/** Deletes a whole vault with everything kept beside it, when its account is deleted. */
export async function eraseVault(vaultId: string): Promise<void> {
  const match = { vaultId };
  await Promise.all([
    ...[links, codes, pins, pinTries, tokens, uploads, reports, audit, chats, files].map((s) =>
      (s as { remove(m: { vaultId: string }): Promise<void> }).remove(match),
    ),
    copies.remove({ _id: vaultId }),
    deleteVaultFromMongo(vaultId),
  ]);
}

/** Deletes everything kept for a patient outside the vault, when they are deleted or reset. */
async function erase(owner: Owner): Promise<void> {
  const match = ownerOf(owner);
  await Promise.all([
    links.remove(match),
    codes.remove(match),
    pins.remove(match),
    pinTries.remove(match),
    tokens.remove(match),
    uploads.remove(match),
    reports.remove(match),
    audit.remove(match),
    chats.remove(match),
    files.remove(match),
  ]);
}

// ---------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------

/** What the agent remembers of a chat for a few minutes, such as the question it just asked. */
export interface ChatRow extends Row, Owner {
  lang: "en" | "bn";
  /** The request it asked a date or doctor's name for, as JSON. */
  awaiting?: string;
  /** The reports in the last numbered list. */
  choices?: string[];
}

export const chats = store<ChatRow>("whatsapp_chats", ["vaultId"]);
