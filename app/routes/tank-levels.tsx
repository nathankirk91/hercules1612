import { data } from "react-router";
import { parseWithZod } from "@conform-to/zod/v4";

import type { Route } from "./+types/tank-levels";

import { pageTitle } from "~/lib/brand";
import { AppHeader } from "~/components/app-header";
import { TankLevelsDayForm } from "~/components/tank-levels-day-form";
import { countPendingRuns } from "~/lib/approvals.server";
import { requireUser } from "~/lib/auth.server";
import {
  formatMelbourneYmd,
  melbourneDateYmd,
  parseYmd,
} from "~/lib/datetime";
import { clientSafeErrorMessage } from "~/lib/client-error";
import { canReviewRuns } from "~/lib/roles";
import {
  canEditTankLevelsForDay,
  canManageTanks,
  operatorDisplayName,
  tankLevelWarnings,
} from "~/lib/tank-levels";
import { hydrateTankPhotoFields } from "~/lib/tank-levels-photos.server";
import { tankDaySaveSchema } from "~/lib/tank-levels.schema";
import {
  getTankDaySummary,
  listTankDayAudits,
  listTankDayRows,
  saveTankDayLevels,
  seedDefaultTanks,
} from "~/lib/tank-levels.server";
import { redirectWithToast } from "~/lib/toast.server";

export function meta({}: Route.MetaArgs) {
  return [
    { title: pageTitle("Tank checklist") },
    {
      name: "description",
      content: "Mobile checklist for daily bulk tank levels in kilograms.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request, "/tank-levels");
  const url = new URL(request.url);
  const day = parseYmd(url.searchParams.get("date")) ?? melbourneDateYmd();
  const today = melbourneDateYmd();
  const confirmed = url.searchParams.get("confirmed") === "1";

  const summaryBefore = await getTankDaySummary(day);
  if (summaryBefore.totalActive === 0) {
    await seedDefaultTanks();
  }

  const canManage = canManageTanks(user.role);
  const [rows, summary, pendingCount, audits] = await Promise.all([
    listTankDayRows(day),
    getTankDaySummary(day),
    canReviewRuns(user.role) ? countPendingRuns() : Promise.resolve(0),
    canManage ? listTankDayAudits(day) : Promise.resolve([]),
  ]);

  return {
    user,
    day,
    today,
    rows,
    summary,
    pendingCount,
    audits,
    confirmed,
    canEdit: canEditTankLevelsForDay(user.role, day, today),
    canManage,
    operatorName: operatorDisplayName(user),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireUser(request, "/tank-levels");
  const formData = await request.formData();

  const photoHydration = await hydrateTankPhotoFields(formData);
  if (photoHydration.error) {
    return data(
      {
        result: null,
        formError: photoHydration.error,
        message: null,
        warnings: {},
      },
      { status: 400 },
    );
  }

  const submission = parseWithZod(formData, { schema: tankDaySaveSchema });

  if (submission.status !== "success") {
    return data(
      {
        result: submission.reply(),
        formError: null,
        message: null,
        warnings: {},
      },
      { status: 400 },
    );
  }

  const today = melbourneDateYmd();
  const { day, entries, intent } = submission.value;

  if (!canEditTankLevelsForDay(user.role, day, today)) {
    return data(
      {
        result: submission.reply({
          formErrors: ["Only managers can edit previous days."],
        }),
        formError: "Only managers can edit previous days.",
        message: null,
        warnings: {},
      },
      { status: 403 },
    );
  }

  const rows = await listTankDayRows(day);
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const warnings: Record<string, string[]> = {};
  for (const entry of entries) {
    const row = rowById.get(entry.tankId);
    if (!row) {
      continue;
    }
    const list = tankLevelWarnings({
      levelKg: entry.levelKg,
      capacityKg: row.capacityKg,
      lowLimitKg: row.lowLimitKg,
      highLimitKg: row.highLimitKg,
      yesterdayKg: row.yesterdayKg,
    });
    if (list.length > 0) {
      warnings[entry.tankId] = list;
    }
  }

  if (intent === "confirm") {
    // Merge submitted levels with already-persisted ones for completeness check.
    const afterLevels = new Map(
      rows.map((row) => [row.id, row.levelKg] as const),
    );
    for (const entry of entries) {
      afterLevels.set(entry.tankId, entry.levelKg);
    }
    const missing = rows.filter((row) => afterLevels.get(row.id) == null);
    if (missing.length > 0) {
      return data(
        {
          result: submission.reply({
            formErrors: [
              `Confirm needs every tank logged — ${missing.length} still blank.`,
            ],
          }),
          formError: `Confirm needs every tank logged — ${missing.length} still blank (${missing
            .slice(0, 5)
            .map((row) => row.code)
            .join(", ")}${missing.length > 5 ? "…" : ""}).`,
          message: null,
          warnings,
        },
        { status: 400 },
      );
    }
  }

  let saved = 0;
  try {
    ({ saved } = await saveTankDayLevels({
      day,
      entries,
      recordedById: user.id,
    }));
  } catch (error) {
    console.error("Could not save tank levels", error);
    const message = clientSafeErrorMessage(error, "Could not save levels.", [
      "Photo must be a PNG, JPEG, or WebP image.",
    ]);
    return data(
      {
        result: submission.reply({
          formErrors: [message],
        }),
        formError: message,
        message: null,
        warnings,
      },
      { status: 400 },
    );
  }

  if (saved === 0 && intent !== "confirm") {
    return {
      result: submission.reply(),
      formError: null,
      message: "Nothing to save — enter at least one level.",
      warnings,
    };
  }

  const qs = new URLSearchParams({ date: day });
  if (intent === "confirm") {
    qs.set("confirmed", "1");
  }

  return redirectWithToast(`/tank-levels?${qs.toString()}`, {
    type: "success",
    title: intent === "confirm" ? "Day confirmed" : "Tank levels saved",
    description:
      intent === "confirm"
        ? `Checklist confirmed for ${formatMelbourneYmd(day) ?? day}.`
        : `Saved ${saved} tank level${saved === 1 ? "" : "s"}.`,
  });
}

export default function TankLevelsPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const {
    user,
    day,
    today,
    rows,
    summary,
    pendingCount,
    audits,
    confirmed,
    canEdit,
    canManage,
    operatorName,
  } = loaderData;

  return (
    <div className="app-shell">
      <AppHeader user={user} pendingCount={pendingCount} />
      <main className="app-main">
        <section className="mb-4 max-w-2xl sm:mb-6">
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-brand-navy sm:text-4xl">
            Tank levels
          </h1>
          <p className="mt-2 text-muted-foreground">
            One kg reading per tank per Melbourne day. Operators log today;
            managers can edit past days (audited) and export months.
          </p>
        </section>

        <TankLevelsDayForm
          day={day}
          today={today}
          operatorName={operatorName}
          rows={rows}
          audits={audits}
          canEdit={canEdit}
          canManage={canManage}
          loggedCount={summary.loggedCount}
          confirmed={confirmed}
          lastResult={actionData?.result}
          formError={actionData?.formError}
          message={actionData?.message}
          warnings={actionData?.warnings}
        />
      </main>
    </div>
  );
}
