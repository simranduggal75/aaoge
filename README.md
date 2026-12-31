# Aaoge?

Tell Claude about a party. Aaoge turns it into one guest link, then counts replies, food and money.
There is no AI in this app and no AI keys: the host's own Claude does the thinking.

## How it fits together

1. The host asks Claude, which calls this app over MCP at `/api/mcp/<private key>`.
2. A draft appears in the app. The host edits it and publishes it.
3. Guests open `/p/<code>`, reply, choose food and say when they have paid.
4. The host confirms the money and sees the totals.

MCP actions: `create_party`, `update_party`, `list_parties`, `get_guest_replies`.

Aaoge never handles money. Guests pay the host directly by UPI.

## Put it online

1. Create a Postgres database, for example on Supabase. Copy the **transaction pooler** connection string.
2. Import this folder's GitHub repository into Vercel.
3. Add one environment variable, `DATABASE_URL`, with that string. Deploy.

Tables are created on the first visit.

## Connect it to Claude

1. Create an account in the app and open **Connect Claude**. Copy the private link.
2. In Claude: Customize > Connectors > Add custom connector. Paste the link.
3. Ask: "Plan a New Year party at my place, 9 pm, 20 people, ₹500 each. Ask veg or non-veg."

## Known limits

- The private link works like a password. You can replace it on the Connect page.
- There is no password reset yet.
- Replies are one per browser, so a guest could reply twice from two devices.
