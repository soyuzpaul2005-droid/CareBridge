import { connection } from "next/server";
import {
  confirmPassword,
  currentAccount,
  passwordSchema,
  removeAccount,
  signIn,
  signInSchema,
  signOut,
  signUp,
  signUpSchema,
} from "@/lib/accounts";
import { eraseAccountPatients, parseOrThrow } from "@/lib/geniffy";
import { readBody, respond } from "@/lib/http";
import { eraseVault } from "@/lib/whatsapp/vault";

/** GET: who is signed in, or null. */
export async function GET() {
  await connection();
  return respond(async () => ({ account: await currentAccount() }));
}

/** POST { name, email, phone?, password, consent }: creates an account and signs in. */
export async function POST(request: Request) {
  await connection();
  return respond(async () => ({ account: await signUp(request, parseOrThrow(signUpSchema, await readBody(request))) }), 201);
}

/** PUT { email, password }: signs in. */
export async function PUT(request: Request) {
  await connection();
  return respond(async () => ({ account: await signIn(request, parseOrThrow(signInSchema, await readBody(request))) }));
}

/** DELETE: signs out. With { password }, erases the account and every record in it. */
export async function DELETE(request: Request) {
  await connection();
  return respond(async () => {
    const text = await request.text();
    if (!text) {
      await signOut();
      return { account: null };
    }
    const { password } = parseOrThrow(passwordSchema, JSON.parse(text));
    const account = await confirmPassword(request, password);
    // The sign-in goes last: if something fails, they can sign in and try again.
    await eraseAccountPatients(account.id);
    await eraseVault(account.vaultId);
    await removeAccount(account);
    return { account: null };
  });
}
