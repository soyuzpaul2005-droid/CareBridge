import "server-only";

// The WhatsApp vault agent: one message in, one reply out. The Meta webhook and
// the simulator on the website both use this, so what is demonstrated is what
// runs. It decides nothing about who is asking: the caller has already checked
// the sender and passes the only patient whose records may be read.

import { randomUUID } from "node:crypto";
import { todayInKolkata } from "@/lib/dates";
import { documentType, payloadFromExtraction } from "@/lib/digilocker/fromExtraction";
import type { DocumentRecord } from "@/lib/digilocker/types";
import { extractPrescription, type ExtractionImageType } from "@/lib/extraction/extract";
import type { Lang } from "@/lib/types";
import { isBengali } from "./bengali";
import { parseCommand } from "./commands";
import { fetched, numbered, photoSaved, REPLY } from "./replies";
import { findReports, reportMeta, reportTitle, type ReportQuery } from "./reportIndex";
import {
  addAudit,
  chats,
  createReportLink,
  linkSender,
  listReports,
  NO_PATIENT,
  saveUpload,
  unlink,
  type Owner,
  type ReportRow,
  type WhatsAppSender,
} from "./vault";

export interface Chat {
  /** Names the conversation, for the short memory of what was just asked. */
  id: string;
  /** As shown in the audit log. */
  who: "WhatsApp" | "WhatsApp simulator";
  maskedSender: string;
  /** The patient this sender may see, or null for a sender who may see nothing. */
  owner: Owner | null;
  /** For WhatsApp: only index rows bound to this phone are read. */
  ownerPhoneHash?: string;
  /** Whose audit log a refusal belongs in, when that is known. */
  refusedFor?: Owner;
  /** Real senders can link their phone with a code. The simulator cannot. */
  sender?: WhatsAppSender;
  /** The patient's language on the website, used when the message itself does not show one. */
  lang: Lang;
  /** Where the secure report page is, e.g. "https://example.com". */
  baseUrl: string;
}

export interface Reply {
  text: string;
  /** Set when the text holds a secure link. */
  link?: { url: string; expiresAt: string; pinNeeded: boolean };
}

const CHAT_MINUTES = 15;
const LIST_LENGTH = 10;

export async function answerText(chat: Chat, message: string): Promise<Reply> {
  const saved = await chats.get(chat.id);
  // A new owner on the same phone must not continue the last one's conversation.
  const memory =
    saved && saved.vaultId === chat.owner?.vaultId && saved.patientId === chat.owner.patientId ? saved : null;
  const lang: Lang = isBengali(message) ? "bn" : /[a-z]{2}/i.test(message) ? "en" : (memory?.lang ?? chat.lang);
  const command = parseCommand(message, todayInKolkata());

  if (command.kind === "link" && chat.sender) {
    const result = await linkSender(chat.sender, command.code);
    if (result.status === "linked") return { text: REPLY.linked[result.lang] };
    return { text: result.status === "bad_code" ? REPLY.badCode[lang] : REPLY.otherPatient[lang] };
  }

  const { owner } = chat;
  if (!owner) return refuse(chat, lang);

  const note = (action: Parameters<typeof addAudit>[1]["action"], detail: string, tokenExpiry?: string) =>
    addAudit(owner, { who: chat.who, maskedSender: chat.maskedSender, action, detail, tokenExpiry });
  const remember = (next: { awaiting?: ReportQuery; choices?: string[] }) =>
    chats.put({
      _id: chat.id,
      vaultId: owner.vaultId,
      patientId: owner.patientId,
      lang,
      awaiting: next.awaiting && JSON.stringify(next.awaiting),
      choices: next.choices,
      expiresAt: new Date(Date.now() + CHAT_MINUTES * 60_000),
    });

  const send = async (docId: string, choices?: string[]): Promise<Reply> => {
    const link = await createReportLink(owner, docId, chat);
    if (!link) {
      await note("whatsapp_fetch_needs_details", "The report is no longer in this vault, so nothing was sent");
      return { text: `${REPLY.needDetails[lang]}\n${REPLY.orList[lang]}` };
    }
    // Browsers do not send the part after #, so the token stays out of server logs.
    const url = `${chat.baseUrl}/r${lang === "bn" ? "?lang=bn" : ""}#${link.token}`;
    await note(
      "whatsapp_fetch_sent",
      `Sent a one-time link to "${reportMeta(link.doc).testOrTitle}"${link.pinNeeded ? ", which needs the Vault PIN" : ""}`,
      link.expiresAt,
    );
    await remember({ choices });
    return {
      text: fetched(link.doc, url, link.pinNeeded, lang),
      link: { url, expiresAt: link.expiresAt, pinNeeded: link.pinNeeded },
    };
  };

  const offer = async (rows: ReportRow[], heading: string, withDoctor: boolean): Promise<Reply> => {
    const shown = rows.slice(0, LIST_LENGTH);
    await remember({ choices: shown.map((r) => r.docId) });
    return { text: [heading, numbered(shown, lang, withDoctor), REPLY.pickOne[lang]].join("\n") };
  };

  switch (command.kind) {
    case "link": // From the simulator, which is linked already.
    case "help":
      return { text: REPLY.help[lang] };
    case "pin":
      return { text: REPLY.noPinHere[lang] };
    case "unlink":
      if (!chat.sender) return { text: REPLY.help[lang] };
      await unlink(owner, chat.who);
      return { text: REPLY.unlinked[lang] };
  }

  const rows = await listReports(owner, chat.ownerPhoneHash);
  if (rows.length === 0) {
    await note("whatsapp_fetch_needs_details", "There are no reports in this vault, so nothing was sent");
    return { text: REPLY.empty[lang] };
  }

  if (command.kind === "list") {
    const newest = findReports(rows, { words: [], doctor: [] });
    await note("whatsapp_listed", `Listed ${Math.min(newest.length, LIST_LENGTH)} report titles and dates, without results`);
    return offer(newest, REPLY.list[lang], false);
  }

  const awaiting = memory?.awaiting ? (JSON.parse(memory.awaiting) as ReportQuery) : null;
  if (command.kind === "pick") {
    const docId = memory?.choices?.[command.number - 1];
    if (docId) return send(docId, memory?.choices);
    if (!awaiting) return { text: REPLY.help[lang] };
  }
  // With a question open, a lone number is the day of the month.
  const query: ReportQuery = command.kind === "pick" ? { words: [], doctor: [], day: command.number } : command.query;
  const isAnswer = awaiting !== null && !(command.kind === "get" && command.asked);

  let found = findReports(rows, isAnswer ? combine(awaiting, query) : query);
  // The first request may have named something the report does not say. The date and doctor count for more.
  if (isAnswer && found.length === 0) found = findReports(rows, query);
  if (found.length === 1) return send(found[0].docId);

  if (!isAnswer && found.length === 0 && command.kind === "get" && !command.asked) return { text: REPLY.help[lang] };

  await note(
    "whatsapp_fetch_needs_details",
    `${found.length === 0 ? "No report" : `${found.length} reports`} matched, so nothing was sent. Asked for a date or doctor's name`,
  );
  if (isAnswer && found.length > 1) return offer(found, REPLY.choose[lang], true);
  await remember({ awaiting: isAnswer ? awaiting : query });
  return { text: isAnswer ? `${REPLY.needDetails[lang]}\n${REPLY.orList[lang]}` : REPLY.needDetails[lang] };
}

/** The first request with the details that were asked for added to it. */
function combine(asked: ReportQuery, answer: ReportQuery): ReportQuery {
  return {
    type: answer.type ?? asked.type,
    words: [...asked.words, ...answer.words],
    doctor: answer.doctor.length ? answer.doctor : asked.doctor,
    day: answer.day ?? asked.day,
    month: answer.month ?? asked.month,
    year: answer.year ?? asked.year,
    newest: answer.newest ?? asked.newest,
  };
}

/** The same words for every sender who may see nothing, so a stranger learns nothing about the number. */
export async function refuse(chat: Chat, lang = chat.lang): Promise<Reply> {
  await addAudit(chat.refusedFor ?? NO_PATIENT, {
    who: chat.who,
    maskedSender: chat.maskedSender,
    action: "whatsapp_fetch_denied",
    detail: "Refused a phone that is not linked to this vault. Nothing was shared",
  });
  return { text: REPLY.notLinked[lang] };
}

/**
 * Saves a photo of a prescription, lab report or discharge slip. It can be
 * fetched straight away, but its medicines only join the patient's list after
 * they review it on the website.
 */
export async function receivePhoto(chat: Chat, photo: { data: Buffer; mediaType: ExtractionImageType }): Promise<Reply> {
  const { lang, owner } = chat;
  if (!owner) return refuse(chat);

  const { extraction, engine } = await extractPrescription(photo.data, photo.mediaType);
  // Without an AI key the reader returns a sample. That is fine to demonstrate, never to file as a patient's record.
  const isSample = engine === "mock";
  if (isSample && chat.who === "WhatsApp") return { text: REPLY.cannotReadYet[lang] };
  const type = documentType(extraction);
  if (!type) return { text: REPLY.unreadable[lang] };

  const payload = payloadFromExtraction(extraction);
  const doc: DocumentRecord = {
    id: `doc-wa-${randomUUID()}`,
    patientId: owner.patientId,
    type,
    title: reportTitle(type, payload),
    facility: payload.facility,
    date: payload.date,
    fileName: "whatsapp-photo",
    confidenceScore: isSample ? 0.85 : 0.92,
    reconciled: false,
    extractedPayload: payload,
    uploadedAt: new Date().toISOString(),
    source: "whatsapp",
    ...(isSample && { isSample }),
  };
  await saveUpload(owner, doc);
  await addAudit(owner, {
    who: chat.who,
    maskedSender: chat.maskedSender,
    action: "whatsapp_uploaded",
    detail: `Saved "${doc.title}" from a photo. It waits for review`,
  });
  return { text: photoSaved(doc, lang) };
}
