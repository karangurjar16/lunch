"use server";

// Every action returns the fresh data for the date, so the screen updates
// without reloading the page.
import { addPerson, getDay, orderFor, removeOrderFor, removePerson, type Day } from "@/lib/data";
import { isValidDate, todayISO } from "@/lib/time";

export type Result = { day: Day; note?: string; err?: string };

const toDate = (v: unknown) => (isValidDate(v) ? v : todayISO());
const toId = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 0;
};
const toName = (v: unknown, max = 60) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function loadDay(date: string): Promise<Day> {
  return getDay(toDate(date));
}

export async function order(date: string, personId: number): Promise<Result> {
  const d = toDate(date);
  const id = toId(personId);
  if (id) await orderFor(id, d);
  return { day: await getDay(d) };
}

export async function removeLunch(date: string, personId: number): Promise<Result> {
  const d = toDate(date);
  const id = toId(personId);
  if (id) await removeOrderFor(id, d);
  return { day: await getDay(d) };
}

export async function guestOrder(date: string, name: string, team: string): Promise<Result> {
  const d = toDate(date);
  const n = toName(name);
  if (n.length < 2) return { day: await getDay(d), err: "Type the person's name (at least 2 letters)." };
  const p = await addPerson(n, toName(team, 40) || null);
  await orderFor(p.id, d);
  return { day: await getDay(d) };
}

export async function addMember(date: string, name: string, team: string): Promise<Result> {
  const d = toDate(date);
  const n = toName(name);
  if (n.length < 2) return { day: await getDay(d), err: "Type the person's name (at least 2 letters)." };
  const p = await addPerson(n, toName(team, 40) || null);
  return { day: await getDay(d), note: p.status === "exists" ? `${p.name} is already on the team list` : undefined };
}

export async function removeMember(date: string, personId: number): Promise<Result> {
  const d = toDate(date);
  const id = toId(personId);
  if (id) await removePerson(id);
  return { day: await getDay(d) };
}
