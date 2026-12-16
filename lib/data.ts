import { q } from "./db";
import { TZ, addDays, weekStart } from "./time";

export type Person = { id: number; name: string; team: string | null };

export type DayOrder = { id: number; person_id: number; name: string; team: string | null; created_at: string };

export type LogEntry = {
  id: number;
  created_at: string;
  action: string;
  person_name: string | null;
  order_date: string | null;
  details: string | null;
};

/** Everything the order screen shows for one date. */
export type Day = {
  date: string;
  people: Person[];
  orders: DayOrder[];
  logs: LogEntry[];
  counts: Record<string, number>; // lunches per date for that date's week
};

const ts = (col: string) => `to_char(${col} at time zone '${TZ}', 'YYYY-MM-DD HH24:MI')`;
const d = (col: string) => `to_char(${col}, 'YYYY-MM-DD')`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json = (v: any) => (typeof v === "string" ? JSON.parse(v) : v);

/* ---------- order screen: one round trip ---------- */

export async function getDay(date: string): Promise<Day> {
  const from = weekStart(date);
  const to = addDays(from, 6);
  const [r] = await q(
    `select
      (select coalesce(json_agg(x order by lower(x.name)), '[]'::json) from
         (select id, name, team from people where active) x) as people,
      (select coalesce(json_agg(x order by lower(x.name)), '[]'::json) from
         (select o.id, o.person_id, p.name, p.team, ${ts("o.created_at")} as created_at
            from lunch_orders o join people p on p.id = o.person_id
           where o.order_date = $1::date) x) as orders,
      (select coalesce(json_agg(x order by x.id desc), '[]'::json) from
         (select id, ${ts("created_at")} as created_at, action, person_name, ${d("order_date")} as order_date, details
            from change_log
           where order_date = $1::date or (created_at at time zone '${TZ}')::date = $1::date
           order by id desc limit 40) x) as logs,
      (select coalesce(json_object_agg(x.day, x.n), '{}'::json) from
         (select ${d("order_date")} as day, count(*)::int as n
            from lunch_orders where order_date between $2::date and $3::date
           group by order_date) x) as counts`,
    [date, from, to],
  );
  return { date, people: json(r.people), orders: json(r.orders), logs: json(r.logs), counts: json(r.counts) };
}

/* ---------- changes: each is one statement that also writes the log ---------- */

export async function orderFor(personId: number, date: string): Promise<void> {
  await q(
    `with ins as (
       insert into lunch_orders (person_id, order_date)
       select id, $2::date from people where id = $1
       on conflict do nothing returning person_id)
     insert into change_log (action, person_name, order_date)
     select 'ORDER', p.name, $2::date from ins join people p on p.id = ins.person_id`,
    [personId, date],
  );
}

export async function removeOrderFor(personId: number, date: string): Promise<void> {
  await q(
    `with del as (
       delete from lunch_orders where person_id = $1 and order_date = $2::date returning person_id)
     insert into change_log (action, person_name, order_date)
     select 'REMOVE_ORDER', p.name, $2::date from del join people p on p.id = del.person_id`,
    [personId, date],
  );
}

/** Adds a person, or brings back a removed one with the same name. */
export async function addPerson(name: string, team: string | null): Promise<Person & { status: "added" | "restored" | "exists" }> {
  const rows = await q(
    `with existing as (select id, name, team, active from people where lower(name) = lower($1::text)),
     upd as (
       update people set active = true, team = coalesce($2::text, team)
        where id in (select id from existing where not active) returning id, name, team),
     ins as (
       insert into people (name, team) select $1::text, $2::text
        where not exists (select 1 from existing) on conflict do nothing returning id, name, team),
     lg as (
       insert into change_log (action, person_name, details)
       select 'RESTORE_PERSON', name, team from upd
       union all select 'ADD_PERSON', name, team from ins)
     select id, name, team, 'restored' as status from upd
     union all select id, name, team, 'added' from ins
     union all select id, name, team, 'exists' from existing where active`,
    [name, team],
  );
  if (rows[0]) return rows[0] as Person & { status: "added" | "restored" | "exists" };
  // Someone added the same name at the same moment.
  const again = await q(`select id, name, team from people where lower(name) = lower($1::text)`, [name]);
  return { ...(again[0] as Person), status: "exists" };
}

/** Hides a person from the list. Their past lunches stay in the history. */
export async function removePerson(id: number): Promise<void> {
  await q(
    `with u as (update people set active = false where id = $1 and active returning name, team)
     insert into change_log (action, person_name, details) select 'REMOVE_PERSON', name, team from u`,
    [id],
  );
}

/** Lunches per date for one month (for the month calendar). */
export async function monthCounts(month: string): Promise<Record<string, number>> {
  const rows = await q(
    `select ${d("order_date")} as day, count(*)::int as n from lunch_orders
      where order_date >= $1::date and order_date < ($1::date + interval '1 month')
      group by order_date`,
    [`${month}-01`],
  );
  return Object.fromEntries(rows.map((r) => [r.day as string, r.n as number]));
}

/* ---------- history page ---------- */

export async function monthSummary(month: string): Promise<{ order_date: string; count: number; names: string }[]> {
  return (await q(
    `select ${d("o.order_date")} as order_date, count(*)::int as count,
            string_agg(p.name, ', ' order by lower(p.name)) as names
       from lunch_orders o join people p on p.id = o.person_id
      where to_char(o.order_date, 'YYYY-MM') = $1
      group by o.order_date order by o.order_date desc`,
    [month],
  )) as { order_date: string; count: number; names: string }[];
}

export async function monthPerPerson(month: string): Promise<{ name: string; team: string | null; count: number; dates: string }[]> {
  return (await q(
    `select p.name, p.team, count(*)::int as count,
            string_agg(to_char(o.order_date, 'DD'), ', ' order by o.order_date) as dates
       from lunch_orders o join people p on p.id = o.person_id
      where to_char(o.order_date, 'YYYY-MM') = $1
      group by p.id order by count desc, lower(p.name)`,
    [month],
  )) as { name: string; team: string | null; count: number; dates: string }[];
}

export async function monthOrdersFlat(month: string): Promise<{ order_date: string; name: string; team: string | null; created_at: string }[]> {
  return (await q(
    `select ${d("o.order_date")} as order_date, p.name, p.team, ${ts("o.created_at")} as created_at
       from lunch_orders o join people p on p.id = o.person_id
      where to_char(o.order_date, 'YYYY-MM') = $1
      order by o.order_date, lower(p.name)`,
    [month],
  )) as { order_date: string; name: string; team: string | null; created_at: string }[];
}

export async function getLogs(opts: { date?: string; limit?: number } = {}): Promise<LogEntry[]> {
  const params: unknown[] = [];
  let where = "";
  if (opts.date) {
    params.push(opts.date);
    where = `where order_date = $1::date or (created_at at time zone '${TZ}')::date = $1::date`;
  }
  params.push(opts.limit ?? 300);
  return (await q(
    `select id, ${ts("created_at")} as created_at, action, person_name, ${d("order_date")} as order_date, details
       from change_log ${where} order by id desc limit $${params.length}`,
    params,
  )) as LogEntry[];
}
