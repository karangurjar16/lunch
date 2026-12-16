import { NextRequest, NextResponse } from "next/server";
import { monthOrdersFlat } from "@/lib/data";
import { isValidMonth, thisMonth } from "@/lib/time";

export const dynamic = "force-dynamic";

function cell(v: string | null): string {
  const s = v ?? "";
  // Quote, escape quotes, and neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const m = req.nextUrl.searchParams.get("month");
  const month = isValidMonth(m) ? m : thisMonth();
  const rows = await monthOrdersFlat(month);
  const lines = [
    ["Date", "Name", "Team", "Ordered at"].map(cell).join(","),
    ...rows.map((r) => [r.order_date, r.name, r.team, r.created_at].map(cell).join(",")),
  ];
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lunch-${month}.csv"`,
    },
  });
}
