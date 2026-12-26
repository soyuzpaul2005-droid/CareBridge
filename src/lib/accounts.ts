import "server-only";

// Accounts for real users: an email and password, a session cookie, and one
// private vault each. Patients and vaults that belong to an account can only
// be read or changed while signed in to it.

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { z } from "zod";
import { CareBridgeError } from "./errors";
import type { Account } from "./types";
import { store, type Row } from "./whatsapp/store";

const COOKIE = "carevault_session";
const SESSION_DAYS = 14;
/** Vault ids that start like this belong to an account. Knowing the id opens nothing. */
const ACCOUNT_VAULT = "acct-";

interface AccountRow extends Row {
  /** _id is the email in lower case, so each email can have one account only. */
  accountId: string;
  vaultId: string;
  name: string;
  phone?: string;
  salt: string;
  hash: string;
  createdAt: string;
  /** When they agreed that CareVault keeps their health records. */
  consentedAt: string;
}

const accounts = store<AccountRow>("accounts", ["accountId"]);
/** _id is a hash of the cookie, so a leaked database cannot be used to sign in. */
const sessions = store<Row & { email: string; accountId: string }>("account_sessions", ["accountId"]);
const attempts = store<Row>("account_attempts");

const toAccount = (row: AccountRow): Account => ({
  id: row.accountId,
  email: row._id,
  name: row.name,
  vaultId: row.vaultId,
  ...(row.phone && { phone: row.phone }),
});

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .pipe(z.email("Enter a valid email address."));

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  phone: z
    .string()
    .trim()
    .transform((s) => s.replace(/[\s()-]/g, ""))
    .pipe(z.string().regex(/^(?:\+?\d{10,15})?$/, "Enter the phone number with 10 to 15 digits."))
    .optional(),
  password: z.string().min(10, "Use at least 10 characters for the password.").max(200),
  consent: z.literal(true, "Please agree before creating an account."),
});

export const signInSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) });
export const passwordSchema = z.object({ password: z.string().min(1, "Enter your password.").max(200) });

// ---------------------------------------------------------------------------
// Passwords and attempt limits
// ---------------------------------------------------------------------------

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

async function hashPassword(password: string, salt = randomBytes(16)) {
  return { salt: salt.toString("hex"), hash: (await derive(password.normalize("NFKC"), salt, 64)).toString("hex") };
}

async function isPassword(password: string, saved: { salt: string; hash: string } | null): Promise<boolean> {
  // An unknown email takes as long as a wrong password, so neither can be told apart by time.
  const { hash } = await hashPassword(password, saved ? Buffer.from(saved.salt, "hex") : undefined);
  return saved !== null && timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(saved.hash, "hex"));
}

const digest = (text: string) => createHash("sha256").update(text).digest("hex");

/** Takes one of `places` for this key, so many guesses at once do not help. */
async function limit(key: string, places: number, minutes: number): Promise<void> {
  const id = digest(key);
  const expiresAt = new Date(Date.now() + minutes * 60_000);
  for (let place = 1; place <= places; place += 1) {
    if (await attempts.insert({ _id: `${id}/${place}`, expiresAt })) return;
  }
  throw new CareBridgeError("too_many_tries", `Too many tries. Please wait ${minutes} minutes and try again.`);
}

const callerOf = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

async function checkPassword(request: Request, address: string, password: string): Promise<AccountRow> {
  await limit(`signin/${address}/${callerOf(request)}`, 10, 15);
  await limit(`signin/${address}`, 50, 15);
  const row = await accounts.get(address);
  if (!(await isPassword(password, row)) || !row) {
    throw new CareBridgeError("sign_in_required", "That email and password do not match.");
  }
  return row;
}

// ---------------------------------------------------------------------------
// Signing up, in and out
// ---------------------------------------------------------------------------

async function startSession(row: AccountRow): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sessions.insert({ _id: digest(token), email: row._id, accountId: row.accountId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function signUp(request: Request, input: z.output<typeof signUpSchema>): Promise<Account> {
  await limit(`signup/${callerOf(request)}`, 20, 60);
  const now = new Date().toISOString();
  const row: AccountRow = {
    _id: input.email,
    accountId: randomBytes(12).toString("hex"),
    vaultId: `${ACCOUNT_VAULT}${randomBytes(16).toString("hex")}`,
    name: input.name,
    ...(input.phone && { phone: input.phone }),
    ...(await hashPassword(input.password)),
    createdAt: now,
    consentedAt: now,
  };
  if (!(await accounts.insert(row))) {
    throw new CareBridgeError("conflict", "An account with this email already exists. Sign in instead.");
  }
  await startSession(row);
  return toAccount(row);
}

export async function signIn(request: Request, input: z.output<typeof signInSchema>): Promise<Account> {
  const row = await checkPassword(request, input.email, input.password);
  await signOut();
  await startSession(row);
  return toAccount(row);
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return;
  await sessions.remove({ _id: digest(token) });
  jar.delete(COOKIE);
}

/** Deletes the sign-in itself. Whoever calls this erases the records first. */
export async function removeAccount(account: Account): Promise<void> {
  await sessions.remove({ accountId: account.id });
  await accounts.remove({ _id: account.email });
  (await cookies()).delete(COOKIE);
}

/** For steps that cannot be undone: the signed-in person types their password again. */
export async function confirmPassword(request: Request, password: string): Promise<Account> {
  const account = await requireAccount();
  await checkPassword(request, account.email, password);
  return account;
}

// ---------------------------------------------------------------------------
// Who is asking
// ---------------------------------------------------------------------------

export async function currentAccount(): Promise<Account | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await sessions.get(digest(token));
  const row = session && (await accounts.get(session.email));
  return row && row.accountId === session.accountId ? toAccount(row) : null;
}

export async function requireAccount(): Promise<Account> {
  const account = await currentAccount();
  if (!account) throw new CareBridgeError("sign_in_required", "Please sign in first.");
  return account;
}

export const isAccountVault = (vaultId: string) => vaultId.startsWith(ACCOUNT_VAULT);

/** An account's vault opens only for that account. The sample and older vaults have no owner. */
export async function requireVaultAccess(vaultId: string): Promise<void> {
  if (isAccountVault(vaultId) && (await requireAccount()).vaultId !== vaultId) {
    throw new CareBridgeError("not_found", "There is no such vault in your account.");
  }
}
