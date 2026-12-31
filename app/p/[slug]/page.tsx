import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { q } from "@/lib/db";
import { rupees, when, type Guest, type Party } from "@/lib/parties";
import { sayPaid } from "../../actions";
import { Copy, ReplyForm, Submit } from "../../client";
type Props = { params: Promise<{ slug: string }> };
async function load(slug: string) {
  const [p] = await q<(Party & { host: string; yes: number })[]>`
    select p.*, h.name as host, (select count(*)::int from guests g where g.party_id = p.id and g.coming) as yes
    from parties p join hosts h on h.id = p.host_id where p.slug = ${slug} and p.live`;
  return p;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: `${p.title}: aaoge?`, description: `${when(p.starts_at)}. Tell ${p.host} if you're coming.`, robots: { index: false } } : {};
}
export default async function GuestPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const token = (await cookies()).get("aaoge_guest")?.value;
  const [me] = token ? await q<Guest[]>`select * from guests where party_id = ${p.id} and token = ${token}` : [];
  const full = !!p.capacity && p.yes >= p.capacity;
  const pay = p.upi_id && `upi://pay?${new URLSearchParams({ pa: p.upi_id, pn: p.host, am: String(p.price), cu: "INR", tn: p.title }).toString().replaceAll("+", "%20")}`;
  return <main className="ticket"><section className="top"><p>{p.host} is asking</p><h1>{p.title}</h1>
      <dl><div><dt>When</dt><dd>{when(p.starts_at)}</dd></div>{p.venue && <div><dt>Where</dt><dd>{p.venue}</dd></div>}
        {p.price > 0 && <div><dt>Each guest</dt><dd>{rupees(p.price)}</dd></div>}</dl>
      {p.details && <p className="details">{p.details}</p>}</section>
    <section className="stub"><h2>Aaoge?</h2>
      <p className="muted" id="full">{full ? "All the places are taken." : `${p.yes} coming so far`}{p.capacity && !full ? `, ${p.capacity - p.yes} ${p.capacity - p.yes === 1 ? "place" : "places"} left` : ""}</p>
      <ReplyForm slug={p.slug} food={p.food_options} full={full} mine={me ? { name: me.name, coming: me.coming, food: me.food } : null} />
      {me?.coming && p.price > 0 && <div className="pay">{me.received ? <p className="big">Paid. All set.</p> : me.says_paid ? <>
          <p>{p.host} will check that your {rupees(p.price)} arrived.</p><form action={sayPaid.bind(null, p.slug, false)}><Submit className="link">I haven't paid yet</Submit></form></>
        : <><p>Pay {rupees(p.price)} to {p.host}{p.upi_id ? " by UPI" : ""}</p>{pay && <><a className="btn" href={pay}>Open UPI app</a><Copy label="UPI ID" value={p.upi_id} /></>}
          <form action={sayPaid.bind(null, p.slug, true)}><Submit className="btn quiet">I've paid</Submit></form></>}</div>}
    </section></main>;
}
