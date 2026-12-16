import Link from "next/link";
import Header from "@/app/components/Header";
import { ChevronLeft, ChevronRight } from "@/app/components/Icons";
import LogTable from "@/app/components/LogTable";
import { getLogs, monthPerPerson, monthSummary } from "@/lib/data";
import { isValidDate, isValidMonth, prettyMonth, shortDate, thisMonth, todayISO, weekdayShort } from "@/lib/time";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | undefined>>;
type View = "days" | "people" | "log";

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export default async function HistoryPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const month = isValidMonth(sp.month) ? sp.month : thisMonth();
  const logDate = isValidDate(sp.logdate) ? sp.logdate : undefined;
  const view: View = sp.view === "people" || sp.view === "log" ? sp.view : logDate ? "log" : "days";
  const [days, people, logs] = await Promise.all([monthSummary(month), monthPerPerson(month), getLogs({ date: logDate })]);
  const total = days.reduce((a, d) => a + d.count, 0);
  const busiest = days.reduce((m, d) => Math.max(m, d.count), 0);
  const topPerson = people.reduce((m, p) => Math.max(m, p.count), 0);
  const today = todayISO();
  const isCurrent = month === thisMonth();

  const link = (v: View, m = month) => `/history?month=${m}${v === "days" ? "" : `&view=${v}`}`;

  return (
    <>
      <Header active="history" />
      <main className="page">
        <section className="panel month-head">
          <div className="month-nav">
            <Link className="nav-btn" href={link(view, shiftMonth(month, -1))} aria-label="Previous month">
              <ChevronLeft size={20} />
            </Link>
            <div className="month-mid">
              <h1 className="month-title">{prettyMonth(month)}</h1>
              {!isCurrent && (
                <Link className="month-back" href={link(view, thisMonth())}>
                  Go to this month
                </Link>
              )}
            </div>
            <Link className="nav-btn" href={link(view, shiftMonth(month, 1))} aria-label="Next month">
              <ChevronRight size={20} />
            </Link>
          </div>
          <dl className="figures">
            <div>
              <dt>Lunches</dt>
              <dd className="num">{total}</dd>
            </div>
            <div>
              <dt>Days</dt>
              <dd className="num">{days.length}</dd>
            </div>
            <div>
              <dt>People</dt>
              <dd className="num">{people.length}</dd>
            </div>
            <div>
              <dt>Per day</dt>
              <dd className="num">{days.length ? (total / days.length).toFixed(1) : "0"}</dd>
            </div>
          </dl>
          <a className="btn btn-secondary btn-block-phone" href={`/api/export?month=${month}`}>
            Download CSV for {prettyMonth(month)}
          </a>
        </section>

        {/* Phone: one view at a time. Wide screens: everything visible. */}
        <nav className="seg" aria-label="History views">
          <Link href={link("days")} className={view === "days" ? "is-active" : ""} aria-current={view === "days" ? "page" : undefined}>
            Day by day
          </Link>
          <Link href={link("people")} className={view === "people" ? "is-active" : ""} aria-current={view === "people" ? "page" : undefined}>
            Per person
          </Link>
          <Link href={link("log")} className={view === "log" ? "is-active" : ""} aria-current={view === "log" ? "page" : undefined}>
            Change log
          </Link>
        </nav>

        <div className="layout layout-even">
          <section className={`panel view ${view === "days" ? "is-shown" : ""}`} aria-labelledby="daywise">
            <div className="panel-head">
              <h2 id="daywise">Day by day</h2>
            </div>
            {days.length ? (
              <ol className="days">
                {days.map((d) => (
                  <li key={d.order_date}>
                    <Link href={d.order_date === today ? "/" : `/?date=${d.order_date}`} className="days-row">
                      <span className="days-date">
                        <span className="days-wd">{weekdayShort(d.order_date)}</span>
                        <span className="days-dm">{shortDate(d.order_date)}</span>
                      </span>
                      <span className="days-body">
                        <span className="bar" aria-hidden>
                          <span style={{ width: `${(d.count / busiest) * 100}%` }} />
                        </span>
                        <span className="days-names">{d.names}</span>
                      </span>
                      <span className="days-count num">{d.count}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="empty-note">No lunches were ordered in {prettyMonth(month)}.</p>
            )}
          </section>

          <section className={`panel view ${view === "people" ? "is-shown" : ""}`} aria-labelledby="perperson">
            <div className="panel-head">
              <h2 id="perperson">Per person</h2>
            </div>
            {people.length ? (
              <ul className="people-tally">
                {people.map((p) => (
                  <li key={p.name}>
                    <span className="avatar" aria-hidden>
                      {p.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="tally-body">
                      <div className="tally-top">
                        <span className="tally-name">
                          {p.name}
                          {p.team && <span className="muted"> · {p.team}</span>}
                        </span>
                        <span className="tally-count num">{p.count}</span>
                      </div>
                      <div className="bar bar-thin" aria-hidden>
                        <span style={{ width: `${(p.count / topPerson) * 100}%` }} />
                      </div>
                      <p className="muted small num">Dates: {p.dates}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">Nobody yet this month.</p>
            )}
          </section>
        </div>

        <section className={`panel view ${view === "log" ? "is-shown" : ""}`} id="log" aria-labelledby="log-title">
          <details className="fold log-fold" open={view === "log"}>
          <summary className="panel-head">
            <h2 id="log-title">Change log</h2>
            <span className="count-pill num">{logs.length >= 300 ? "300+" : logs.length}</span>
          </summary>
          <div className="panel-head panel-head-wrap">
            <span className="muted small">{logDate ? "Changes for the chosen date" : "Latest changes first"}</span>
            <form className="log-filter" action="/history" method="get">
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="view" value="log" />
              <label className="sr-only" htmlFor="logdate">
                Show changes for a date
              </label>
              <input id="logdate" type="date" name="logdate" defaultValue={logDate ?? ""} />
              <button className="btn btn-secondary" type="submit">
                Filter
              </button>
              {logDate && (
                <Link className="btn btn-quiet" href={link("log")}>
                  Show all
                </Link>
              )}
            </form>
          </div>
          <LogTable logs={logs} empty={logDate ? "No changes on that date." : "No changes yet."} />
          {logs.length >= 300 && <p className="muted small">Showing the latest 300 changes. Pick a date to see older ones.</p>}
          </details>
        </section>
      </main>
    </>
  );
}
