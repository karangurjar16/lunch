"use client";

import { useEffect, useRef, useState } from "react";
import { addMember, guestOrder, loadDay, order, removeLunch, removeMember, type Result } from "@/app/actions";
import type { Day, DayOrder } from "@/lib/data";
import { addDays, isWeekend, longDate, prettyDate, relativeLabel, shortDate, todayISO, weekStart, weekdayShort } from "@/lib/time";
import { CalendarIcon, CheckIcon, ChevronLeft, ChevronRight, PlusIcon, XIcon } from "./Icons";
import { ActivityList } from "./LogTable";

type Toast = { text: string; err?: boolean; id: number };

const nowHM = () =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());

export default function LunchApp({ initial, initialToday }: { initial: Day; initialToday: string }) {
  const [day, setDay] = useState<Day>(initial);
  const [today, setToday] = useState(initialToday);
  const [busy, setBusy] = useState(0); // number of saves in flight
  const [loadingDate, setLoadingDate] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [confirm, setConfirm] = useState<{ text: string; yes: string; run: () => void } | null>(null);
  const cache = useRef(new Map<string, Day>([[initial.date, initial]]));
  const dateRef = useRef(initial.date);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const date = day.date;

  const flash = (text: string, err = false) => {
    clearTimeout(toastTimer.current);
    setToast({ text, err, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), err ? 5000 : 2500);
  };

  const show = (d: Day) => {
    cache.current.set(d.date, d);
    if (d.date === dateRef.current) setDay(d);
  };

  /* ---------- navigation between dates: cached = instant ---------- */
  const goTo = async (next: string) => {
    if (!next || next === dateRef.current) return;
    dateRef.current = next;
    const url = next === today ? "/" : `/?date=${next}`;
    window.history.replaceState(null, "", url);
    const hit = cache.current.get(next);
    if (hit) setDay(hit);
    else setLoadingDate(next);
    try {
      const fresh = await loadDay(next);
      show(fresh);
    } catch {
      if (!hit) flash("Could not load that day. Check your connection.", true);
    } finally {
      setLoadingDate((l) => (l === next ? null : l));
    }
  };

  /* ---------- refresh when the tab comes back, so others' orders show up ---------- */
  useEffect(() => {
    const onVisible = async () => {
      if (document.visibilityState !== "visible") return;
      const t = todayISO();
      if (t !== today) setToday(t);
      try {
        show(await loadDay(dateRef.current));
      } catch {
        /* offline: keep what is on screen */
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [today]);

  /* ---------- save with an instant (optimistic) screen update ---------- */
  const save = async (optimistic: (d: Day) => Day, call: () => Promise<Result>, done?: string) => {
    const before = day;
    setDay(optimistic(before));
    setBusy((b) => b + 1);
    try {
      const r = await call();
      show(r.day);
      if (r.err) flash(r.err, true);
      else if (r.note) flash(r.note);
      else if (done) flash(done);
    } catch {
      if (dateRef.current === before.date) setDay(before);
      flash("Not saved. Check your connection and try again.", true);
    } finally {
      setBusy((b) => b - 1);
    }
  };

  const orderPerson = (id: number, name: string) =>
    save(
      (d) => ({
        ...d,
        orders: [...d.orders, { id: -id, person_id: id, name, team: d.people.find((p) => p.id === id)?.team ?? null, created_at: `${d.date} ${nowHM()}` }].sort(
          (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
        ),
      }),
      () => order(date, id),
      `Lunch ordered for ${name}`,
    );

  const removeOrder = (o: DayOrder) =>
    setConfirm({
      text: `Remove ${o.name}'s lunch for ${prettyDate(date)}?`,
      yes: "Remove lunch",
      run: () =>
        save((d) => ({ ...d, orders: d.orders.filter((x) => x.person_id !== o.person_id) }), () => removeLunch(date, o.person_id), `${o.name}'s lunch removed`),
    });

  const removePerson = (id: number, name: string) =>
    setConfirm({
      text: `Remove ${name} from the team list? Their past lunches stay in the history.`,
      yes: "Remove from list",
      run: () => save((d) => ({ ...d, people: d.people.filter((p) => p.id !== id) }), () => removeMember(date, id), `${name} removed from the list`),
    });

  const addGuest = (form: HTMLFormElement) => {
    const f = new FormData(form);
    const name = String(f.get("name") ?? "").trim();
    const team = String(f.get("team") ?? "").trim();
    if (name.length < 2) return flash("Type the person's name (at least 2 letters).", true);
    form.reset();
    save(
      (d) => ({ ...d, orders: [...d.orders, { id: -Date.now(), person_id: -1, name, team: team || null, created_at: `${d.date} ${nowHM()}` }] }),
      () => guestOrder(date, name, team),
      `Lunch ordered for ${name}`,
    );
  };

  const addPerson = (form: HTMLFormElement) => {
    const f = new FormData(form);
    const name = String(f.get("name") ?? "").trim();
    const team = String(f.get("team") ?? "").trim();
    if (name.length < 2) return flash("Type the person's name (at least 2 letters).", true);
    form.reset();
    save(
      (d) => (d.people.some((p) => p.name.toLowerCase() === name.toLowerCase()) ? d : { ...d, people: [...d.people, { id: -Date.now(), name, team: team || null }] }),
      () => addMember(date, name, team),
      `${name} added to the list`,
    );
  };

  /* ---------- derived ---------- */
  const orderedIds = new Set(day.orders.map((o) => o.person_id));
  const notOrdered = day.people.filter((p) => !orderedIds.has(p.id));
  const start = weekStart(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const thisWeek = today >= start && today <= week[6];
  const dayWord = date === today ? "today" : "this day";
  const vendorText =
    `Lunch for ${prettyDate(date)}: ${day.orders.length} ${day.orders.length === 1 ? "person" : "people"}\n` +
    day.orders.map((o, i) => `${i + 1}. ${o.name}`).join("\n");
  const weekCount = (d: string) => (d === date ? day.orders.length : (cache.current.get(d)?.orders.length ?? day.counts[d] ?? 0));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(vendorText);
      flash("List copied. Paste it to the vendor.");
    } catch {
      window.prompt("Copy this text:", vendorText);
    }
  };

  return (
    <main className="page">
      <div className={`syncbar ${busy || loadingDate ? "on" : ""}`} aria-hidden />

      {/* ---------- week strip ---------- */}
      <nav className="week" aria-label="Choose a day">
        <div className="week-bar">
          <button type="button" className="week-step" onClick={() => goTo(addDays(date, -7))} aria-label="Previous week">
            <ChevronLeft size={18} />
          </button>
          <span className="week-label">
            {thisWeek ? "This week" : "Week"} <span className="muted">· {shortDate(start)} to {shortDate(week[6])}</span>
          </span>
          <button type="button" className="week-step" onClick={() => goTo(addDays(date, 7))} aria-label="Next week">
            <ChevronRight size={18} />
          </button>
        </div>
        <ol className="week-days">
          {week.map((d) => {
            const n = weekCount(d);
            const cls = ["day", d === date && "is-selected", d === today && "is-today", isWeekend(d) && "is-weekend"].filter(Boolean).join(" ");
            return (
              <li key={d}>
                <button type="button" className={cls} onClick={() => goTo(d)} aria-current={d === date ? "date" : undefined} aria-label={`${weekdayShort(d)} ${shortDate(d)}, ${n} lunches`}>
                  <span className="day-name">{weekdayShort(d)}</span>
                  <span className="day-num">{Number(d.slice(8))}</span>
                  <span className={`day-count ${n ? "has" : ""}`}>{n || "·"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className={`layout ${loadingDate ? "is-loading" : ""}`}>
        <div className="col-main">
          {/* ---------- order: tap a name ---------- */}
          <section className="panel order" aria-labelledby="order-title">
            <div className="order-head">
              <div className="order-title-wrap">
                <p className={`eyebrow ${date < today ? "is-past" : ""}`}>{relativeLabel(date, today)}</p>
                <h1 id="order-title" className="order-date">
                  {longDate(date)}
                </h1>
              </div>
              <div className="datepick">
                {date !== today && (
                  <button type="button" className="btn btn-quiet" onClick={() => goTo(today)}>
                    Today
                  </button>
                )}
                <label className="cal-btn" title="Pick a date">
                  <CalendarIcon size={18} />
                  <span className="sr-only">Pick a date</span>
                  <input
                    id="pick-date"
                    type="date"
                    value={date}
                    onChange={(e) => goTo(e.target.value)}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        /* the browser opens it itself */
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            {notOrdered.length ? (
              <>
                <p className="hint">Tap a name to order lunch</p>
                <ul className="pick-grid">
                  {notOrdered.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="pick" disabled={p.id < 0} onClick={() => orderPerson(p.id, p.name)} aria-label={`Order lunch for ${p.name}`}>
                        <span className="pick-avatar" aria-hidden>
                          {p.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="pick-name">
                          {p.name}
                          {p.team && <span className="pick-team">{p.team}</span>}
                        </span>
                        <span className="pick-plus" aria-hidden>
                          <PlusIcon size={18} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="all-done">
                <CheckIcon size={18} />
                {day.people.length ? `Everyone on the team list has ordered for ${dayWord}.` : "The team list is empty. Add a name below."}
              </p>
            )}

            <details className="guest">
              <summary>
                <PlusIcon size={16} /> Someone from another team, or a guest?
              </summary>
              <form
                className="guest-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  addGuest(e.currentTarget);
                }}
              >
                <label className="field">
                  <span>Name</span>
                  <input id="guest-name" name="name" required minLength={2} maxLength={60} placeholder="e.g. Neha" autoComplete="off" enterKeyHint="go" />
                </label>
                <label className="field">
                  <span>Team (optional)</span>
                  <input id="guest-team" name="team" maxLength={40} placeholder="e.g. HR" autoComplete="off" enterKeyHint="go" />
                </label>
                <button type="submit" className="btn btn-primary btn-block">
                  Add and order lunch
                </button>
              </form>
            </details>
          </section>

          {/* ---------- the day's sheet ---------- */}
          <section className="panel sheet" aria-labelledby="sheet-title">
            <div className="sheet-head">
              <div className="sheet-count">
                <span className="big-num">{day.orders.length}</span>
                <div>
                  <h2 id="sheet-title">{day.orders.length === 1 ? "lunch ordered" : "lunches ordered"}</h2>
                  <p className="muted small">for {date === today ? "today" : prettyDate(date)}</p>
                </div>
              </div>
              {day.orders.length > 0 && (
                <button type="button" className="btn btn-quiet" onClick={copy}>
                  Copy for vendor
                </button>
              )}
            </div>

            {day.orders.length ? (
              <ol className="sheet-list">
                {day.orders.map((o, i) => (
                  <li key={o.id} className={o.id < 0 ? "is-pending" : ""}>
                    <span className="sheet-no num">{i + 1}</span>
                    <span className="sheet-name">
                      {o.name}
                      {o.team && <span className="tag">{o.team}</span>}
                    </span>
                    <time className="sheet-time num">{o.created_at.slice(11)}</time>
                    <button type="button" className="icon-btn" disabled={o.id < 0} onClick={() => removeOrder(o)} aria-label={`Remove ${o.name}'s lunch`}>
                      <XIcon size={18} />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="empty">
                <p className="empty-title">No lunches yet for {dayWord}</p>
                <p className="muted small">Tap a name above. Everyone sees the same list.</p>
              </div>
            )}
          </section>
        </div>

        <aside className="col-side">
          {/* ---------- activity ---------- */}
          <section className="panel" aria-labelledby="act-title">
            <details className="fold" open>
              <summary className="panel-head">
                <h2 id="act-title">Changes for {dayWord}</h2>
                <span className="count-pill num">{day.logs.length}</span>
              </summary>
              <ActivityList logs={day.logs} empty="Nothing has changed yet. Every order, removal and list change shows up here." />
            </details>
          </section>

          {/* ---------- team list ---------- */}
          <section className="panel" aria-labelledby="team-title">
            <details className="fold">
              <summary className="panel-head">
                <h2 id="team-title">Team list</h2>
                <span className="count-pill num">{day.people.length}</span>
              </summary>
              <p className="muted small">These names appear as order buttons. Anyone can add or remove them. Past lunches stay in the history.</p>

              <form
                className="add-person"
                onSubmit={(e) => {
                  e.preventDefault();
                  addPerson(e.currentTarget);
                }}
              >
                <label className="sr-only" htmlFor="add-name">
                  Name
                </label>
                <input id="add-name" name="name" required minLength={2} maxLength={60} placeholder="Name" autoComplete="off" />
                <label className="sr-only" htmlFor="add-team">
                  Team
                </label>
                <input id="add-team" name="team" maxLength={40} placeholder="Team (optional)" autoComplete="off" />
                <button type="submit" className="btn btn-secondary">
                  Add
                </button>
              </form>

              {day.people.length ? (
                <ul className="team">
                  {day.people.map((p) => (
                    <li key={p.id} className={orderedIds.has(p.id) ? "is-in" : ""}>
                      <span className="avatar" aria-hidden>
                        {p.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="team-name">
                        {p.name}
                        {p.team && <span className="muted"> · {p.team}</span>}
                      </span>
                      <span className={`status ${orderedIds.has(p.id) ? "on" : ""}`}>{orderedIds.has(p.id) ? "Ordered" : "Not yet"}</span>
                      <button type="button" className="icon-btn" disabled={p.id < 0} onClick={() => removePerson(p.id, p.name)} aria-label={`Remove ${p.name} from the team list`}>
                        <XIcon size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty-note">Nobody on the list yet.</p>
              )}
            </details>
          </section>
        </aside>
      </div>

      {/* ---------- confirm sheet (in-page, no browser popup) ---------- */}
      {confirm && (
        <div className="sheet-backdrop" onClick={() => setConfirm(null)}>
          <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-text" onClick={(e) => e.stopPropagation()}>
            <p id="confirm-text" className="confirm-text">
              {confirm.text}
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirm(null)} autoFocus>
                Keep
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  const run = confirm.run;
                  setConfirm(null);
                  run();
                }}
              >
                {confirm.yes}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div key={toast.id} className={`toast ${toast.err ? "is-err" : ""}`} role={toast.err ? "alert" : "status"} onClick={() => setToast(null)}>
          {toast.text}
        </div>
      )}
    </main>
  );
}
