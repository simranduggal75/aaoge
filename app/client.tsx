"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { login, reply, saveParty, signup, type State } from "./actions";

export function Submit({ children, className = "btn", ...rest }: React.ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button className={className} {...rest} disabled={pending}>{children}</button>;
}
const Note = ({ s }: { s: State }) => (
  <p className={s.error ? "note bad" : "note"} role="status">{s.error ?? s.ok ?? ""}</p>
);

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [s, act] = useActionState(mode === "login" ? login : signup, {});
  return (
    <form action={act} className="stack">
      {mode === "signup" && <label>Your name<input name="name" autoComplete="name" required /></label>}
      <label>Username<input name="username" autoComplete="username" autoCapitalize="none" required /></label>
      <label>Password<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required /></label>
      <Note s={s} />
      <Submit>{mode === "login" ? "Log in" : "Create account"}</Submit>
    </form>
  );
}

type Edit = { id: string; title: string; details: string; starts_at: string; venue: string; price: number; upi_id: string; capacity: number | null; food_options: string[] };
export function EditForm({ p }: { p: Edit }) {
  const [s, act, busy] = useActionState(saveParty.bind(null, p.id), {});
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => act(f)); }}>
      <label>Party name<input name="title" defaultValue={p.title} maxLength={80} required /></label>
      <label>Note to guests<textarea name="details" rows={4} defaultValue={p.details} maxLength={1000} /></label>
      <div className="two">
        <label>Date and time<input name="starts_at" type="datetime-local" defaultValue={p.starts_at} /></label>
        <label>Guest limit<input name="capacity" type="number" min={1} defaultValue={p.capacity ?? ""} placeholder="No limit" /></label>
      </div>
      <label>Place<input name="venue" defaultValue={p.venue} maxLength={200} /></label>
      <div className="two">
        <label>Price per guest (₹)<input name="price" type="number" min={0} defaultValue={p.price} /></label>
        <label>Your UPI ID<input name="upi_id" defaultValue={p.upi_id} placeholder="name@bank" autoCapitalize="none" /></label>
      </div>
      <label>Food choices, separated by commas<input name="food_options" defaultValue={p.food_options.join(", ")} placeholder="Veg, Non-veg" /></label>
      <div className="row"><button className="btn" disabled={busy}>Save changes</button><Note s={s} /></div>
    </form>
  );
}

export function ReplyForm({ slug, food, mine, full }: { slug: string; food: string[]; full: boolean; mine: { name: string; coming: boolean; food: string } | null }) {
  const [s, act] = useActionState(reply.bind(null, slug), {});
  const [editing, setEditing] = useState(!mine);
  const [pick, setPick] = useState(mine?.food ?? "");
  useEffect(() => { if (s.ok) setEditing(false); }, [s]);
  if (!editing && mine) return (
    <div className="answer">
      <p className="big">{mine.coming ? "You're coming!" : "You can't make it"}</p>
      <p>{mine.name}{mine.coming && mine.food ? `, ${mine.food}` : ""}</p>
      <button className="link" onClick={() => setEditing(true)}>Change my reply</button>
    </div>
  );
  return (
    <form action={act} className="stack">
      <label>Your name<input name="name" defaultValue={mine?.name} maxLength={60} autoComplete="name" required /></label>
      {food.length > 0 && (
        <fieldset><legend>Food</legend><div className="chips">
          {food.map((o) => <label key={o} className="chip"><input type="radio" name="food" value={o} checked={pick === o} onChange={() => setPick(o)} /><span>{o}</span></label>)}
        </div></fieldset>
      )}
      <Note s={s} />
      <div className="two yn">
        <Submit className="btn yes" name="coming" value="yes" {...(full && !mine?.coming ? { "aria-describedby": "full" } : {})}>Coming</Submit>
        <Submit className="btn quiet" name="coming" value="no">Not coming</Submit>
      </div>
    </form>
  );
}

export function Copy({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="copy">
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} />
      <button type="button" className="btn small" onClick={async () => { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? "Copied" : "Copy"}</button>
    </div>
  );
}
export function DeleteButton({ action }: { action: () => Promise<void> }) {
  return <form action={action} onSubmit={(e) => { if (!confirm("Delete this party and all its replies? This can't be undone.")) e.preventDefault(); }}><Submit className="link danger">Delete party</Submit></form>;
}
// New replies and changes from Claude show up without reloading.
export function Live() {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) r.refresh(); }, 4000); return () => clearInterval(t); }, [r]);
  return null;
}
