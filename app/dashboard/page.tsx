import Link from "next/link";
import { requireHost } from "@/lib/auth";
import { listParties, when } from "@/lib/parties";
import { addParty } from "../actions";
import { Live, Submit } from "../client";
import { Nav } from "../nav";
export default async function Dashboard() {
  const host = await requireHost();
  const parties = await listParties(host.id);
  return <><Nav /><Live /><main>
    <div className="row between"><h1>Your parties</h1><form action={addParty}><Submit className="btn small">Add one myself</Submit></form></div>
    {parties.length === 0 ? <div className="empty"><p className="big">No parties yet</p>
      <p>Connect Claude, then tell it about your party. It will appear here.</p><Link className="btn" href="/connect">Connect Claude</Link></div>
    : <ul className="list">{parties.map((p) => <li key={p.id}><Link href={`/party/${p.id}`}>
        <span><b>{p.title}</b><small>{when(p.starts_at)}{p.from_claude ? ", made with Claude" : ""}</small></span>
        <span className={p.live ? "tag on" : "tag"}>{p.live ? `${p.yes} coming` : "Draft"}</span></Link></li>)}</ul>}
  </main></>;
}
