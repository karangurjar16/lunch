import { mkdirSync } from "node:fs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

// Default team members. Added once; if someone removes one from the list it stays removed.
export const DEFAULT_PEOPLE = ["Karan", "Heet", "Jenil", "Dhariya"];

const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;

// Everything the app needs, in ONE database round trip on a cold start.
const SETUP = `do $$ begin
  create table if not exists people (
    id serial primary key,
    name text not null,
    team text,
    active boolean not null default true,
    created_at timestamptz not null default now()
  );
  create unique index if not exists people_name_uq on people (lower(name));
  create table if not exists lunch_orders (
    id serial primary key,
    person_id integer not null references people(id),
    order_date date not null,
    created_at timestamptz not null default now(),
    unique (person_id, order_date)
  );
  create index if not exists lunch_orders_date_idx on lunch_orders (order_date);
  create table if not exists change_log (
    id serial primary key,
    created_at timestamptz not null default now(),
    done_by text,
    action text not null,
    person_name text,
    order_date date,
    details text
  );
  alter table change_log alter column done_by drop not null;
  insert into people (name) values ${DEFAULT_PEOPLE.map((n) => `(${lit(n)})`).join(", ")} on conflict do nothing;
exception when duplicate_table or duplicate_object or unique_violation then null;
end $$`;

const g = globalThis as unknown as { __lunchDb?: Promise<Runner> };

async function connect(): Promise<Runner> {
  // FORCE_LOCAL_DB=1 runs against a throwaway local database (for testing without touching Neon).
  const url = process.env.FORCE_LOCAL_DB ? "" : process.env.DATABASE_URL || process.env.POSTGRES_URL;
  let run: Runner;

  if (url) {
    // Neon serverless driver: one HTTPS request per query, ideal for Vercel functions.
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    run = async (text, params = []) => (await sql.query(text, params)) as Row[];
  } else {
    if (process.env.VERCEL) {
      throw new Error("DATABASE_URL is not set. Add it in Vercel > Settings > Environment Variables.");
    }
    const { PGlite } = await import("@electric-sql/pglite");
    mkdirSync(".data", { recursive: true });
    const db = new PGlite(".data/pglite");
    run = async (text, params = []) => (await db.query<Row>(text, params)).rows;
  }

  await run(SETUP);
  return run;
}

export async function q(text: string, params: unknown[] = []): Promise<Row[]> {
  if (!g.__lunchDb) {
    g.__lunchDb = connect().catch((e) => {
      g.__lunchDb = undefined;
      throw e;
    });
  }
  const run = await g.__lunchDb;
  return run(text, params);
}
