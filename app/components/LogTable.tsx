import type { LogEntry } from "@/lib/data";
import { prettyDate } from "@/lib/time";

const TEXT: Record<string, (n: string) => string> = {
  ORDER: (n) => `Lunch ordered for ${n}`,
  REMOVE_ORDER: (n) => `${n}'s lunch removed`,
  ADD_PERSON: (n) => `${n} added to the team list`,
  RESTORE_PERSON: (n) => `${n} added back to the team list`,
  REMOVE_PERSON: (n) => `${n} removed from the team list`,
};

const KIND: Record<string, "add" | "remove"> = {
  ORDER: "add",
  ADD_PERSON: "add",
  RESTORE_PERSON: "add",
  REMOVE_ORDER: "remove",
  REMOVE_PERSON: "remove",
};

const describe = (l: LogEntry) => (TEXT[l.action] ?? ((n: string) => `${l.action} ${n}`))(l.person_name ?? "");

/** Compact timeline for the order page. */
export function ActivityList({ logs, empty }: { logs: LogEntry[]; empty: string }) {
  if (!logs.length) return <p className="empty-note">{empty}</p>;
  return (
    <ol className="activity">
      {logs.map((l) => (
        <li key={l.id} className={`act act-${KIND[l.action] ?? "other"}`}>
          <time className="act-time">{l.created_at.slice(11)}</time>
          <span className="act-text">
            {describe(l)}
            {l.details && <span className="muted"> · {l.details}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Full log for the history page. A table on wide screens, stacked rows on phones. */
export default function LogTable({ logs, empty = "No changes yet." }: { logs: LogEntry[]; empty?: string }) {
  if (!logs.length) return <p className="empty-note">{empty}</p>;
  return (
    <div className="table-wrap">
      <table className="table log-table">
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Change</th>
            <th scope="col">Lunch date</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td className="c-when num nowrap">{l.created_at}</td>
              <td className="c-change">
                <span className={`dot dot-${KIND[l.action] ?? "other"}`} aria-hidden />
                {describe(l)}
                {l.details && <span className="muted"> · {l.details}</span>}
              </td>
              <td className="c-date nowrap muted">{l.order_date ? `For ${prettyDate(l.order_date)}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
