import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db, q } from "./db";

export type Host = { id: string; username: string; name: string; mcp_key: string };
const COOKIE = "aaoge_session";
const DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const secret = (n = 24) => randomBytes(n).toString("base64url");

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
}
export function checkPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(pw, salt, 32), Buffer.from(hash, "hex"));
}
export async function startSession(hostId: string) {
  const sql = await db();
  const token = secret(32);
  await sql`insert into sessions (token_hash, host_id, expires_at)
            values (${sha(token)}, ${hostId}, now() + ${DAYS + " days"}::interval)`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES,
    path: "/", maxAge: DAYS * 86400,
  });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q`delete from sessions where token_hash = ${sha(token)}`;
  jar.delete(COOKIE);
}
export async function currentHost(): Promise<Host | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [h] = await q<Host[]>`
    select h.id, h.username, h.name, h.mcp_key from sessions s join hosts h on h.id = s.host_id
    where s.token_hash = ${sha(token)} and s.expires_at > now()`;
  return h ?? null;
}
export async function requireHost() {
  return (await currentHost()) ?? redirect("/login");
}
