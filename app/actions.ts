"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, q } from "@/lib/db";
import { checkPassword, endSession, hashPassword, requireHost, secret, startSession } from "@/lib/auth";
import { createParty, partyFields, patchParty, type Party } from "@/lib/parties";

export type State = { error?: string; ok?: string };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function login(_: State, f: FormData): Promise<State> {
  const username = text(f, "username").toLowerCase(), pw = String(f.get("password") ?? "");
  const [h] = await q<{ id: string; pass_hash: string }[]>`select id, pass_hash from hosts where username = ${username}`;
  if (!h || !checkPassword(pw, h.pass_hash)) return { error: "That username and password don't match." };
  await startSession(h.id);
  redirect("/dashboard");
}
export async function signup(_: State, f: FormData): Promise<State> {
  const username = text(f, "username").toLowerCase(), name = text(f, "name").slice(0, 60), pw = String(f.get("password") ?? "");
  if (!name) return { error: "Enter your name." };
  if (!/^[a-z0-9_.]{3,30}$/.test(username)) return { error: "Username needs 3 to 30 letters, numbers, dots or underscores." };
  if (pw.length < 8 || pw.length > 200) return { error: "Password needs at least 8 characters." };
  const [h] = await q<{ id: string }[]>`
    insert into hosts (username, name, pass_hash, mcp_key) values (${username}, ${name}, ${hashPassword(pw)}, ${secret()})
    on conflict (username) do nothing returning id`;
  if (!h) return { error: "That username is taken. Try another." };
  await startSession(h.id);
  redirect("/dashboard");
}
export async function logout() { await endSession(); redirect("/"); }

export async function newKey() {
  const host = await requireHost();
  await q`update hosts set mcp_key = ${secret()} where id = ${host.id}`;
  revalidatePath("/connect");
}
export async function addParty() {
  const host = await requireHost();
  const p = await createParty(host.id, { title: "My party" }, false);
  redirect(`/party/${p.id}`);
}
export async function saveParty(id: string, _: State, f: FormData): Promise<State> {
  const host = await requireHost();
  const cap = text(f, "capacity");
  const r = partyFields.safeParse({
    title: text(f, "title"), details: text(f, "details"), starts_at: text(f, "starts_at"), venue: text(f, "venue"),
    price: Number(text(f, "price") || 0), upi_id: text(f, "upi_id"), capacity: cap ? Number(cap) : null,
    food_options: [...new Set(text(f, "food_options").split(",").map((s) => s.trim()).filter(Boolean))],
  });
  if (!r.success) {
    const field = String(r.error.issues[0].path[0]);
    const help: Record<string, string> = {
      title: "Give the party a name, up to 80 characters.", upi_id: "UPI ID should look like name@bank.",
      price: "Price should be a whole number, 0 or more.", capacity: "Guest limit should be a whole number, 1 or more.",
      food_options: "Use up to 6 short food choices, separated by commas.",
    };
    return { error: help[field] ?? "Check the " + field.replace("_", " ") + "." };
  }
  if (!(await patchParty(host.id, z.guid().parse(id), r.data))) return { error: "This party no longer exists." };
  revalidatePath(`/party/${id}`);
  return { ok: "Saved" };
}
export async function setLive(id: string, live: boolean) {
  const host = await requireHost();
  await q`update parties set live = ${live} where id = ${z.guid().parse(id)} and host_id = ${host.id}`;
  revalidatePath(`/party/${id}`);
}
export async function removeParty(id: string) {
  const host = await requireHost();
  await q`delete from parties where id = ${z.guid().parse(id)} and host_id = ${host.id}`;
  redirect("/dashboard");
}
export async function markReceived(guestId: string, received: boolean) {
  const host = await requireHost();
  await q`update guests g set received = ${received} from parties p
    where g.id = ${z.guid().parse(guestId)} and p.id = g.party_id and p.host_id = ${host.id}`;
  revalidatePath("/party");
}

// Guests have no account. A private cookie lets them come back and change their own reply.
export async function reply(slug: string, _: State, f: FormData): Promise<State> {
  const name = text(f, "name").slice(0, 60), coming = text(f, "coming") === "yes";
  if (!name) return { error: "Enter your name so the host knows who you are." };
  const jar = await cookies();
  const token = jar.get("aaoge_guest")?.value ?? secret();
  const sql = await db();
  const error = await sql.begin(async (tx) => {
    // Locking the party row stops two guests from taking the last place together.
    const [p] = await tx<Party[]>`select * from parties where slug = ${slug} and live for update`;
    if (!p) return "This party isn't taking replies right now.";
    const food = coming ? text(f, "food") : "";
    if (coming && p.food_options.length && !p.food_options.includes(food)) return "Pick your food.";
    if (coming && p.capacity) {
      const [{ n }] = await tx<{ n: number }[]>`
        select count(*)::int as n from guests where party_id = ${p.id} and coming and token <> ${token}`;
      if (n >= p.capacity) return "Sorry, all the places are taken.";
    }
    await tx`insert into guests (party_id, token, name, coming, food) values (${p.id}, ${token}, ${name}, ${coming}, ${food})
      on conflict (party_id, token) do update set name = excluded.name, coming = excluded.coming, food = excluded.food`;
    return undefined;
  });
  if (error) return { error };
  jar.set("aaoge_guest", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 180 * 86400 });
  revalidatePath(`/p/${slug}`);
  return { ok: "Sent" };
}
export async function sayPaid(slug: string, paid: boolean) {
  const token = (await cookies()).get("aaoge_guest")?.value;
  if (token) await q`update guests g set says_paid = ${paid} from parties p
    where p.id = g.party_id and p.slug = ${slug} and p.live and g.token = ${token} and g.coming`;
  revalidatePath(`/p/${slug}`);
}
