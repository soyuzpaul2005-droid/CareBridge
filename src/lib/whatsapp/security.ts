import "server-only";

// The checks that keep records from leaking over WhatsApp: Meta's signature on
// every webhook call, phone numbers kept only as keyed hashes, report links
// that are signed and expire, and the Vault PIN.

import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { store, type Row } from "./store";

function sameBytes(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// Webhook signature
// ---------------------------------------------------------------------------

/**
 * Checks Meta's X-Hub-Signature-256: an HMAC-SHA256 of the exact bytes
 * received, keyed with the app secret. Always false when no secret is set.
 */
export function isSignedByMeta(rawBody: Buffer, header: string | null, appSecret: string | undefined): boolean {
  const given = header?.match(/^sha256=([0-9a-f]{64})$/i)?.[1];
  if (!appSecret || !given) return false;
  return sameBytes(Buffer.from(given, "hex"), createHmac("sha256", appSecret).update(rawBody).digest());
}

/**
 * Checks Twilio's X-Twilio-Signature: an HMAC-SHA1 of the webhook's address
 * followed by every form field, sorted by name, keyed with the auth token.
 * Always false when no token is set.
 */
export function isSignedByTwilio(url: string, params: URLSearchParams, header: string | null, authToken: string | undefined): boolean {
  if (!authToken || !header) return false;
  const fields = [...params].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const signed = url + fields.map(([name, value]) => name + value).join("");
  return sameBytes(Buffer.from(header, "base64"), createHmac("sha1", authToken).update(signed, "utf8").digest());
}

/** Compares the verify token of the webhook setup call without leaking how much of it matched. */
export function isSameSecret(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const digest = (s: string) => createHmac("sha256", "compare").update(s).digest();
  return sameBytes(digest(given), digest(expected));
}

// ---------------------------------------------------------------------------
// The server's own key
// ---------------------------------------------------------------------------

const secrets = store<Row & { value: string }>("app_secrets");
let savedSecret: Promise<string> | null = null;

/** VAULT_LINK_SECRET, or else a random key made once and kept in the database. */
async function serverSecret(): Promise<string> {
  const fromEnv = process.env.VAULT_LINK_SECRET?.trim();
  if (fromEnv) return fromEnv;
  savedSecret ??= (async () => {
    await secrets.insert({ _id: "whatsapp-vault", value: randomBytes(32).toString("hex") });
    const row = await secrets.get("whatsapp-vault");
    if (!row) throw new Error("The server key could not be saved.");
    return row.value;
  })();
  savedSecret.catch(() => (savedSecret = null));
  return savedSecret;
}

async function keyed(purpose: string, value: string): Promise<Buffer> {
  return createHmac("sha256", await serverSecret()).update(`${purpose}:${value}`).digest();
}

/**
 * The SHA-256 a phone number, WhatsApp user id or link code is stored as. It
 * is keyed (HMAC), because a plain hash of a 10-digit phone number can be
 * reversed by trying every number.
 */
export async function hashOf(kind: "phone" | "user" | "code", value: string): Promise<string> {
  return (await keyed(kind, value)).toString("hex");
}

/** "••••3210": enough for the patient to recognise, too little to call. */
export const maskSender = (idOrNumber: string) => `••••${idOrNumber.slice(-4)}`;

// ---------------------------------------------------------------------------
// One-time values
// ---------------------------------------------------------------------------

/** No letters or digits that look alike. */
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const newLinkCode = () => Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");

/** 128 of the 256 bits are plenty for a link that lasts ten minutes, and keep it short. */
const reportSignature = async (body: string) => (await keyed("report", body)).toString("hex").slice(0, 32);

/**
 * The token in a report link: a random id, its expiry and a signature. It says
 * nothing about the report. Only letters, digits and dots, because WhatsApp
 * takes _ and * for formatting.
 */
export async function newReportToken(expiresAt: Date): Promise<{ id: string; token: string }> {
  const id = randomBytes(16).toString("hex");
  const body = `${id}.${Math.floor(expiresAt.getTime() / 1000).toString(36)}`;
  return { id, token: `${body}.${await reportSignature(body)}` };
}

export async function readReportToken(token: string): Promise<{ id: string; expired: boolean } | null> {
  const [id, expiry, signature, ...rest] = token.split(".");
  if (!id || !expiry || !signature || rest.length) return null;
  if (!sameBytes(Buffer.from(signature), Buffer.from(await reportSignature(`${id}.${expiry}`)))) return null;
  return { id, expired: Number.parseInt(expiry, 36) * 1000 <= Date.now() };
}

// ---------------------------------------------------------------------------
// Vault PIN
// ---------------------------------------------------------------------------

const derive = promisify(scrypt) as (secret: Buffer, salt: Buffer, length: number) => Promise<Buffer>;

export interface PinHash {
  salt: string;
  hash: string;
}

export async function hashPin(pin: string, salt = randomBytes(16)): Promise<PinHash> {
  // Keyed first: four digits alone could be guessed from a stolen hash.
  const hash = await derive(await keyed("pin", pin), salt, 32);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

export async function isPin(pin: string, saved: PinHash): Promise<boolean> {
  const { hash } = await hashPin(pin, Buffer.from(saved.salt, "hex"));
  return sameBytes(Buffer.from(hash, "hex"), Buffer.from(saved.hash, "hex"));
}
