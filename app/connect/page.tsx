import { requireHost } from "@/lib/auth";
import { origin } from "@/lib/origin";
import { newKey } from "../actions";
import { Copy, Submit } from "../client";
import { Nav } from "../nav";
export default async function Connect() {
  const host = await requireHost();
  return <><Nav /><main className="narrow"><h1>Connect Claude</h1>
    <ol className="steps">
      <li>Copy your private link.<Copy label="Your private Claude link" value={`${await origin()}/api/mcp/${host.mcp_key}`} /></li>
      <li>In Claude, open <b>Customize</b>, then <b>Connectors</b>, and choose <b>Add custom connector</b>.</li>
      <li>Name it <b>Aaoge</b>, paste the link and add it. No sign-in is needed.</li>
      <li>Start a chat and try: <q>Plan a New Year party at my place, 9 pm, 20 people, ₹500 each. Ask veg or non-veg.</q></li>
    </ol>
    <p className="muted">Anyone with this link can change your parties, so keep it private. If it gets out, make a new one and the old one stops working.</p>
    <form action={newKey}><Submit className="link">Make a new link</Submit></form>
  </main></>;
}
