import { Form, Link } from "react-router";

import type { Route } from "./+types/tank-levels-month";

import { pageTitle } from "~/lib/brand";
import { AppHeader } from "~/components/app-header";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { countPendingRuns } from "~/lib/approvals.server";
import { requireUser } from "~/lib/auth.server";
import { melbourneDateYmd } from "~/lib/datetime";
import { canReviewRuns } from "~/lib/roles";
import { canManageTanks, parseYearMonth } from "~/lib/tank-levels";
import {
  getTankMonthGrid,
  seedDefaultTanks,
  tankMonthGridToCsv,
} from "~/lib/tank-levels.server";

export function meta({}: Route.MetaArgs) {
  return [
    { title: pageTitle("Tank levels · Month") },
    {
      name: "description",
      content: "Month grid and CSV/Excel export for bulk tank levels.",
    },
  ];
}

function currentYearMonth(): string {
  return melbourneDateYmd().slice(0, 7);
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request, "/tank-levels/month");
  const url = new URL(request.url);
  const monthParam =
    parseYearMonth(url.searchParams.get("month")) ??
    parseYearMonth(currentYearMonth())!;
  const format = url.searchParams.get("format");

  const summaryProbe = await getTankMonthGrid(monthParam);
  if (summaryProbe.tanks.length === 0) {
    await seedDefaultTanks();
  }

  const grid = await getTankMonthGrid(monthParam);
  const pendingCount = canReviewRuns(user.role)
    ? await countPendingRuns()
    : 0;

  if (format === "csv") {
    const csv = tankMonthGridToCsv(grid);
    const filename = `tank-levels-${monthParam.year}-${String(monthParam.month).padStart(2, "0")}.csv`;
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Serialize Map for the client.
  const levels: Record<string, number | null> = {};
  for (const [key, value] of grid.levels) {
    levels[key] = value;
  }

  return {
    user,
    pendingCount,
    canManage: canManageTanks(user.role),
    year: grid.year,
    month: grid.month,
    monthValue: `${grid.year}-${String(grid.month).padStart(2, "0")}`,
    days: grid.days,
    tanks: grid.tanks,
    levels,
  };
}

export default function TankLevelsMonthPage({
  loaderData,
}: Route.ComponentProps) {
  // CSV responses never render this component.
  if (!("days" in loaderData)) {
    return null;
  }

  const {
    user,
    pendingCount,
    canManage,
    monthValue,
    days,
    tanks,
    levels,
  } = loaderData;

  const csvHref = `/tank-levels/month?month=${encodeURIComponent(monthValue)}&format=csv`;

  return (
    <div className="app-shell">
      <AppHeader user={user} pendingCount={pendingCount} />
      <main className="app-main">
        <section className="mb-6 max-w-3xl">
          <p className="text-sm text-muted-foreground">
            <Link
              to="/tank-levels"
              className="text-brand underline-offset-4 hover:underline"
            >
              ← Tank checklist
            </Link>
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-brand-navy">
            Month view
          </h1>
          <p className="mt-2 text-muted-foreground">
            Dates down, tanks across — like the Excel monthly tabs. Export CSV
            for Excel.
          </p>
        </section>

        <Form
          method="get"
          className="mb-4 grid gap-3 rounded-xl border bg-card p-4 sm:flex sm:flex-wrap sm:items-end"
        >
          <div className="grid gap-1.5 sm:max-w-xs">
            <Label htmlFor="tank-month">Month</Label>
            <Input
              id="tank-month"
              name="month"
              type="month"
              defaultValue={monthValue}
              className="h-12 text-base"
            />
          </div>
          <Button type="submit" size="lg" className="min-h-12">
            Show month
          </Button>
          <Button asChild variant="secondary" size="lg" className="min-h-12">
            <a href={csvHref}>Download CSV / Excel</a>
          </Button>
          {canManage ? (
            <Button asChild variant="outline" size="lg" className="min-h-12">
              <Link to="/tank-levels/manage">Manage tanks</Link>
            </Button>
          ) : null}
        </Form>

        {tanks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active tanks to export.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted/60">
                  <th className="sticky left-0 z-10 bg-muted/95 px-3 py-2 text-left font-medium">
                    Date
                  </th>
                  {tanks.map((tank) => (
                    <th
                      key={tank.id}
                      className="whitespace-nowrap px-3 py-2 text-right font-medium"
                      title={tank.product}
                    >
                      {tank.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day} className="border-t border-border/60">
                    <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium tabular-nums">
                      <Link
                        to={`/tank-levels?date=${encodeURIComponent(day)}`}
                        className="text-brand underline-offset-4 hover:underline"
                      >
                        {day}
                      </Link>
                    </th>
                    {tanks.map((tank) => {
                      const level = levels[`${day}|${tank.id}`];
                      return (
                        <td
                          key={tank.id}
                          className="px-3 py-2 text-right tabular-nums text-muted-foreground"
                        >
                          {level == null ? "" : level.toLocaleString("en-AU")}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
