import { z } from "zod";
import { db, q } from "./db";
import { secret } from "./auth";

export type Party = {
  id: string; host_id: string; slug: string; title: string; details: string; starts_at: string; venue: string;
  price: number; upi_id: string; capacity: number | null; food_options: string[]; live: boolean;
  from_claude: boolean; updated_at: Date;
};
export type Guest = {
  id: string; name: string; coming: boolean; food: string; says_paid: boolean; received: boolean;
};

// One set of rules, used by both the edit form and the Claude connection.
export const partyFields = z.object({
  title: z.string().trim().min(1).max(80).describe("Short party name, e.g. 'New Year at Riya's'"),
  details: z.string().trim().max(1000).describe("Friendly note to guests: plan, what to bring, dress code"),
  starts_at: z.string().regex(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})?$/).describe("Local start time as YYYY-MM-DDTHH:MM"),
  venue: z.string().trim().max(200).describe("Address or place"),
  price: z.number().int().min(0).max(1000000).describe("Rupees each guest pays. 0 if free"),
  upi_id: z.string().trim().max(100).regex(/^([\w.\-]+@[\w.\-]+)?$/).describe("Host's UPI ID. Never guess: leave out if not given"),
  capacity: z.number().int().min(1).max(5000).nullable().describe("Most guests who can say yes, or null for no limit"),
  food_options: z.array(z.string().trim().min(1).max(30)).max(6).describe("Food choices, e.g. ['Veg', 'Non-veg']. Empty if not asked"),
});
export const newParty = partyFields.partial().required({ title: true });
export const partyPatch = partyFields.partial();

export async function createParty(hostId: string, p: z.infer<typeof newParty>, fromClaude: boolean) {
  const sql = await db();
  const [row] = await sql<Party[]>`
    insert into parties (host_id, slug, title, details, starts_at, venue, price, upi_id, capacity, food_options, from_claude)
    values (${hostId}, ${secret(6)}, ${p.title}, ${p.details ?? ""}, ${p.starts_at ?? ""}, ${p.venue ?? ""}, ${p.price ?? 0},
            ${p.upi_id ?? ""}, ${p.capacity ?? null}, ${p.food_options ?? []}, ${fromClaude})
    returning *`;
  return row;
}
export async function patchParty(hostId: string, id: string, p: z.infer<typeof partyPatch>) {
  const set = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
  if (!Object.keys(set).length) return getParty(hostId, id);
  const sql = await db();
  const [row] = await sql<Party[]>`
    update parties set ${sql(set)}, updated_at = now() where id = ${id} and host_id = ${hostId} returning *`;
  return row;
}
const isId = (s: string) => z.guid().safeParse(s).success;
export async function getParty(hostId: string, id: string): Promise<Party | undefined> {
  if (!isId(id)) return undefined;
  const [row] = await q<Party[]>`select * from parties where id = ${id} and host_id = ${hostId}`;
  return row;
}
export async function getGuests(partyId: string) {
  return q<Guest[]>`
    select id, name, coming, food, says_paid, received from guests where party_id = ${partyId} order by created_at desc`;
}
export async function listParties(hostId: string) {
  return q<(Party & { yes: number })[]>`
    select p.*, (select count(*)::int from guests g where g.party_id = p.id and g.coming) as yes
    from parties p where host_id = ${hostId} order by created_at desc limit 100`;
}
export function tally(party: Party, guests: Guest[]) {
  const yes = guests.filter((g) => g.coming);
  const food: Record<string, number> = {};
  for (const o of party.food_options) food[o] = 0;
  for (const g of yes) if (g.food) food[g.food] = (food[g.food] ?? 0) + 1;
  const got = yes.filter((g) => g.received).length * party.price;
  return { coming: yes.length, not_coming: guests.length - yes.length, food, received: got,
           to_check: yes.filter((g) => g.says_paid && !g.received).length, pending: yes.length * party.price - got };
}
export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
export function when(s: string) {
  if (!s) return "Date to be decided";
  return new Date(s + ":00Z").toLocaleString("en-IN", {
    timeZone: "UTC", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
