import { notFound } from "next/navigation";
import { requireHost } from "@/lib/auth";
import { origin } from "@/lib/origin";
import { getGuests, getParty, rupees, tally } from "@/lib/parties";
import { markReceived, removeParty, setLive } from "../../actions";
import { Copy, DeleteButton, EditForm, Live, Submit } from "../../client";
import { Nav } from "../../nav";
export default async function PartyPage({ params }: { params: Promise<{ id: string }> }) {
  const host = await requireHost();
  const p = await getParty(host.id, (await params).id);
  if (!p) notFound();
  const guests = await getGuests(p.id), t = tally(p, guests);
  const { id, title, details, starts_at, venue, price, upi_id, capacity, food_options } = p;
  return <><Nav /><Live /><main>
    <div className="row between"><h1>{title}</h1><span className={p.live ? "tag on" : "tag"}>{p.live ? "Live" : "Draft"}</span></div>
    {p.live ? <section className="share"><h2>Send this to your guests</h2><Copy label="Guest link" value={`${await origin()}/p/${p.slug}`} />
        <form action={setLive.bind(null, id, false)}><Submit className="link">Stop taking replies</Submit></form></section>
      : <section className="share"><p>{p.from_claude ? "Claude wrote this draft. Check it, change anything, then publish." : "Fill in the details, save, then publish."}</p>
        <form action={setLive.bind(null, id, true)}><Submit className="btn yes">Publish</Submit></form></section>}
    {(p.live || guests.length > 0) && <section>
      <dl className="stats"><div><dt>Coming</dt><dd>{t.coming}{capacity ? <small> of {capacity}</small> : null}</dd></div>
        <div><dt>Not coming</dt><dd>{t.not_coming}</dd></div>
        {Object.entries(t.food).map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{n}</dd></div>)}
        {price > 0 && <><div><dt>Received</dt><dd>{rupees(t.received)}</dd></div><div><dt>Pending</dt><dd>{rupees(t.pending)}</dd></div></>}</dl>
      {guests.length === 0 ? <p className="muted">No replies yet. They appear here as guests answer.</p> :
      <ul className="list">{guests.map((g) => <li key={g.id} className="guest"><span><b>{g.name}</b><small>{g.coming ? ["Coming", g.food].filter(Boolean).join(", ") : g.received ? "Not coming, but paid. Return their money" : "Not coming"}{g.coming && g.says_paid && !g.received ? ", says they've paid" : ""}</small></span>
        {g.coming && price > 0 && <form action={markReceived.bind(null, g.id, !g.received)}><Submit className={g.received ? "tag on" : "btn small quiet"} aria-label={g.received ? `Undo payment from ${g.name}` : `Mark ${g.name} as paid`}>{g.received ? "Paid" : "Got the money"}</Submit></form>}</li>)}</ul>}
    </section>}
    <section><h2>Party details</h2><EditForm key={p.updated_at.toISOString()} p={{ id, title, details, starts_at, venue, price, upi_id, capacity, food_options }} /></section>
    <DeleteButton action={removeParty.bind(null, id)} />
  </main></>;
}
