import Header from "@/app/components/Header";
import LunchApp from "@/app/components/LunchApp";
import { getDay } from "@/lib/data";
import { isValidDate, todayISO } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  const today = todayISO();
  const day = await getDay(isValidDate(date) ? date : today);
  return (
    <>
      <Header active="order" />
      <LunchApp initial={day} initialToday={today} />
    </>
  );
}
