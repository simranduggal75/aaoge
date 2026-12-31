import postgres from "postgres";

type G = typeof globalThis & { __sql?: postgres.Sql; __ready?: Promise<unknown> };
const g = globalThis as G;

function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const local = /@(localhost|127\.0\.0\.1)/.test(url);
  // prepare:false keeps this working behind the Supabase connection pooler.
  return postgres(url, { prepare: false, max: 3, ssl: local ? false : "require", onnotice: () => {} });
}

// Tables are created on first use, so setup needs only DATABASE_URL.
// The advisory lock stops two cold starts from creating them at once.
async function migrate(sql: postgres.Sql) {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(420126)`;
    await tx.unsafe(`
      create table if not exists hosts (
        id uuid primary key default gen_random_uuid(),
        username text unique not null,
        name text not null,
        pass_hash text not null,
        mcp_key text unique not null,
        created_at timestamptz not null default now()
      );
      create table if not exists sessions (
        token_hash text primary key,
        host_id uuid not null references hosts(id) on delete cascade,
        expires_at timestamptz not null
      );
      create table if not exists parties (
        id uuid primary key default gen_random_uuid(),
        host_id uuid not null references hosts(id) on delete cascade,
        slug text unique not null,
        title text not null,
        details text not null default '',
        starts_at text not null default '',
        venue text not null default '',
        price integer not null default 0,
        upi_id text not null default '',
        capacity integer,
        food_options text[] not null default '{}',
        live boolean not null default false,
        from_claude boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create table if not exists guests (
        id uuid primary key default gen_random_uuid(),
        party_id uuid not null references parties(id) on delete cascade,
        token text not null,
        name text not null,
        coming boolean not null,
        food text not null default '',
        says_paid boolean not null default false,
        received boolean not null default false,
        created_at timestamptz not null default now(),
        unique (party_id, token)
      );
      create index if not exists parties_host on parties(host_id);
      alter table hosts enable row level security;
      alter table sessions enable row level security;
      alter table parties enable row level security;
      alter table guests enable row level security;
    `);
  });
}

export async function db() {
  g.__sql ??= connect();
  g.__ready ??= migrate(g.__sql).catch((e) => { g.__ready = undefined; throw e; });
  await g.__ready;
  return g.__sql;
}

/** Run one query: await q<Row[]>`select ...`. Values are always sent as parameters. */
export async function q<T extends readonly object[] = postgres.Row[]>(text: TemplateStringsArray, ...values: unknown[]): Promise<T> {
  const sql = await db();
  return (await sql(text, ...(values as postgres.ParameterOrFragment<never>[]))) as unknown as T;
}
