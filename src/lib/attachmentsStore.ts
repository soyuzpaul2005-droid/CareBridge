import "server-only";

import { getMongoDb } from "./mongo";

export interface VisitAttachmentDoc {
  patientId: string;
  visitId: string;
  attachmentName?: string;
  imageDataUrl: string;
  createdAt: string;
}

const globalAttachments = globalThis as typeof globalThis & {
  __carebridgeVisitAttachments?: Map<string, VisitAttachmentDoc>;
};
const memoryAttachments = (globalAttachments.__carebridgeVisitAttachments ??= new Map());

export async function saveVisitAttachment(doc: VisitAttachmentDoc): Promise<void> {
  const db = await getMongoDb();
  if (db) {
    await db
      .collection<VisitAttachmentDoc>("visit_attachments")
      .updateOne(
        { patientId: doc.patientId, visitId: doc.visitId },
        { $set: doc },
        { upsert: true },
      );
  } else {
    memoryAttachments.set(`${doc.patientId}:${doc.visitId}`, doc);
  }
}

export async function listVisitAttachments(): Promise<VisitAttachmentDoc[]> {
  const db = await getMongoDb();
  if (db) {
    return db
      .collection<VisitAttachmentDoc>("visit_attachments")
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
  }
  return [...memoryAttachments.values()];
}

export async function deleteVisitAttachmentsForPatient(patientId: string): Promise<void> {
  const db = await getMongoDb();
  if (db) {
    await db.collection<VisitAttachmentDoc>("visit_attachments").deleteMany({ patientId });
  } else {
    for (const key of memoryAttachments.keys()) {
      if (key.startsWith(`${patientId}:`)) memoryAttachments.delete(key);
    }
  }
}
