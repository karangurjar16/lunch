import Link from "next/link";
import { BowlIcon, HistoryIcon, Tiffin } from "./Icons";

type Tab = "order" | "history";

const TABS: { id: Tab; href: string; label: string; Icon: typeof BowlIcon }[] = [
  { id: "order", href: "/", label: "Order", Icon: BowlIcon },
  { id: "history", href: "/history", label: "History", Icon: HistoryIcon },
];

export default function Header({ active }: { active: Tab }) {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            <Tiffin />
            <span>Office Lunch</span>
          </Link>
          <nav className="nav" aria-label="Main">
            {TABS.map((t) => (
              <Link key={t.id} href={t.href} className={active === t.id ? "is-active" : ""} aria-current={active === t.id ? "page" : undefined}>
                {t.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {/* Phone: app-style tab bar at the bottom, in thumb reach */}
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <Link key={t.id} href={t.href} className={active === t.id ? "is-active" : ""} aria-current={active === t.id ? "page" : undefined}>
            <t.Icon size={22} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
