import { createRoot } from "react-dom/client";
import { createRoutesStub } from "react-router";
import { parseWithZod } from "@conform-to/zod/v4";

import "~/app.css";
import { TankLevelsDayForm } from "~/components/tank-levels-day-form";
import { tankLevelWarnings } from "~/lib/tank-levels";
import { tankDaySaveSchema } from "~/lib/tank-levels.schema";
import type { TankDayRow } from "~/lib/tank-levels.server";

const day = "2026-12-28";

function tank(id: string, code: string, extra: Partial<TankDayRow> = {}) {
  return {
    id,
    code,
    product: "DEMO · Test",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 0,
    isActive: true,
    levelKg: null,
    note: null,
    photoDataUrl: null,
    yesterdayKg: 10000,
    readingId: null,
    readingUpdatedAt: null,
    recordedByName: null,
    ...extra,
  } satisfies TankDayRow;
}

const rows: TankDayRow[] = [
  tank("cmtankone", "T1"),
  tank("cmtanktwo", "T2"),
  tank("cmtankthree", "T3", { levelKg: 10000 }),
];

const Stub = createRoutesStub([
  {
    path: "/",
    loader: () => ({ rows }),
    action: async ({ request }) => {
      const submission = parseWithZod(await request.formData(), {
        schema: tankDaySaveSchema,
      });
      if (submission.status !== "success") {
        throw new Error("Invalid submission reached the action");
      }
      const warnings: Record<string, string[]> = {};
      for (const entry of submission.value.entries) {
        const row = rows.find((item) => item.id === entry.tankId)!;
        warnings[row.id] = tankLevelWarnings({ ...row, levelKg: entry.levelKg });
      }
      return { result: submission.reply(), warnings };
    },
    Component: ({ loaderData, actionData }) => (
      <TankLevelsDayForm
        day={day}
        today={day}
        operatorName="Tester"
        rows={loaderData.rows}
        audits={[]}
        canEdit
        canManage={false}
        loggedCount={1}
        lastResult={actionData?.result}
        message={actionData ? "Submitted" : null}
        warnings={actionData?.warnings}
      />
    ),
  },
]);

createRoot(document.getElementById("root")!).render(
  <Stub initialEntries={["/"]} />,
);
