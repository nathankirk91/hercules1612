import { getPrisma } from "~/lib/db.server";
import { isAllowedImageDataUrl } from "~/lib/image-data-url";
import {
  buildTankMonthCsv,
  daysInYearMonth,
  DEFAULT_TANKS,
  MAX_TANK_PHOTO_DATA_URL_CHARS,
  previousYmd,
  summarizeTankDay,
} from "~/lib/tank-levels";

export type TankRecord = {
  id: string;
  code: string;
  product: string;
  capacityKg: number;
  lowLimitKg: number | null;
  highLimitKg: number | null;
  sortOrder: number;
  isActive: boolean;
};

export type TankLevelReadingRecord = {
  id: string;
  tankId: string;
  day: string;
  levelKg: number;
  note: string | null;
  photoDataUrl: string | null;
  recordedById: string | null;
  updatedAt: Date;
};

export type TankDayRow = TankRecord & {
  levelKg: number | null;
  note: string | null;
  photoDataUrl: string | null;
  yesterdayKg: number | null;
  readingId: string | null;
  readingUpdatedAt: Date | null;
  recordedByName: string | null;
};

export type TankDaySummary = ReturnType<typeof summarizeTankDay> & {
  date: string;
};

export type TankLevelAuditRow = {
  id: string;
  tankId: string;
  tankCode: string;
  day: string;
  editedAt: Date;
  editorName: string | null;
  oldLevelKg: number | null;
  newLevelKg: number;
  oldNote: string | null;
  newNote: string | null;
};

export type TankMonthGrid = {
  year: number;
  month: number;
  days: string[];
  tanks: Array<{ id: string; code: string; product: string }>;
  /** `${day}|${tankId}` → level kg */
  levels: Map<string, number | null>;
};

async function ensureTankLevelsSchemaReady(): Promise<void> {
  const { ensureInspectionSchema } = await import("~/lib/migrate.server");
  await ensureInspectionSchema();
}

/** Upsert built-in tank roster. Does not change isActive on existing tanks. */
export async function seedDefaultTanks(): Promise<number> {
  const prisma = getPrisma();
  if (!prisma) {
    return 0;
  }

  await ensureTankLevelsSchemaReady();

  let count = 0;
  for (const tank of DEFAULT_TANKS) {
    const existing = await prisma.tank.findUnique({
      where: { code: tank.code },
      select: { id: true },
    });

    const limits = {
      lowLimitKg: tank.lowLimitKg ?? null,
      highLimitKg: tank.highLimitKg ?? null,
    };

    if (existing) {
      await prisma.tank.update({
        where: { code: tank.code },
        data: {
          product: tank.product,
          capacityKg: tank.capacityKg,
          sortOrder: tank.sortOrder,
          ...limits,
        },
      });
    } else {
      await prisma.tank.create({
        data: {
          code: tank.code,
          product: tank.product,
          capacityKg: tank.capacityKg,
          sortOrder: tank.sortOrder,
          isActive: true,
          ...limits,
        },
      });
    }
    count += 1;
  }

  return count;
}

export async function listTanks(options?: {
  activeOnly?: boolean;
}): Promise<TankRecord[]> {
  const prisma = getPrisma();
  if (!prisma) {
    return [];
  }

  await ensureTankLevelsSchemaReady();

  const rows = await prisma.tank.findMany({
    where: options?.activeOnly ? { isActive: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    select: {
      id: true,
      code: true,
      product: true,
      capacityKg: true,
      lowLimitKg: true,
      highLimitKg: true,
      sortOrder: true,
      isActive: true,
    },
  });

  return rows;
}

export async function listTankDayRows(day: string): Promise<TankDayRow[]> {
  const prisma = getPrisma();
  if (!prisma) {
    return [];
  }

  await ensureTankLevelsSchemaReady();

  const yesterday = previousYmd(day);
  const days = yesterday ? [day, yesterday] : [day];

  const tanks = await prisma.tank.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    select: {
      id: true,
      code: true,
      product: true,
      capacityKg: true,
      lowLimitKg: true,
      highLimitKg: true,
      sortOrder: true,
      isActive: true,
      readings: {
        where: { day: { in: days } },
        select: {
          id: true,
          day: true,
          levelKg: true,
          note: true,
          photoDataUrl: true,
          updatedAt: true,
          recordedBy: {
            select: { name: true, email: true },
          },
        },
      },
    },
  });

  return tanks.map((tank) => {
    const todayReading =
      tank.readings.find((reading) => reading.day === day) ?? null;
    const yesterdayReading =
      yesterday == null
        ? null
        : (tank.readings.find((reading) => reading.day === yesterday) ??
          null);
    const recordedBy = todayReading?.recordedBy;
    return {
      id: tank.id,
      code: tank.code,
      product: tank.product,
      capacityKg: tank.capacityKg,
      lowLimitKg: tank.lowLimitKg,
      highLimitKg: tank.highLimitKg,
      sortOrder: tank.sortOrder,
      isActive: tank.isActive,
      levelKg: todayReading?.levelKg ?? null,
      note: todayReading?.note ?? null,
      photoDataUrl: todayReading?.photoDataUrl ?? null,
      yesterdayKg: yesterdayReading?.levelKg ?? null,
      readingId: todayReading?.id ?? null,
      readingUpdatedAt: todayReading?.updatedAt ?? null,
      recordedByName: recordedBy
        ? (recordedBy.name?.trim() || recordedBy.email)
        : null,
    };
  });
}

export async function getTankDaySummary(day: string): Promise<TankDaySummary> {
  const prisma = getPrisma();
  if (!prisma) {
    return {
      date: day,
      ...summarizeTankDay({
        totalActive: 0,
        loggedCount: 0,
        lastUpdatedAt: null,
      }),
    };
  }

  await ensureTankLevelsSchemaReady();

  const [totalActive, readings] = await Promise.all([
    prisma.tank.count({ where: { isActive: true } }),
    prisma.tankLevelReading.findMany({
      where: {
        day,
        tank: { isActive: true },
      },
      select: { updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return {
    date: day,
    ...summarizeTankDay({
      totalActive,
      loggedCount: readings.length,
      lastUpdatedAt: readings[0]?.updatedAt ?? null,
    }),
  };
}

export async function saveTankDayLevels(args: {
  day: string;
  entries: Array<{
    tankId: string;
    levelKg: number;
    note?: string | null;
    photoDataUrl?: string | null;
  }>;
  recordedById: string;
}): Promise<{ saved: number }> {
  const prisma = getPrisma();
  if (!prisma) {
    throw new Error("Database is not configured.");
  }

  await ensureTankLevelsSchemaReady();

  if (args.entries.length === 0) {
    return { saved: 0 };
  }

  const tankIds = args.entries.map((entry) => entry.tankId);
  const activeTanks = await prisma.tank.findMany({
    where: { id: { in: tankIds }, isActive: true },
    select: { id: true },
  });
  const activeIds = new Set(activeTanks.map((tank) => tank.id));
  const eligible = args.entries.filter((entry) => activeIds.has(entry.tankId));

  if (eligible.length === 0) {
    return { saved: 0 };
  }

  const existing = await prisma.tankLevelReading.findMany({
    where: {
      day: args.day,
      tankId: { in: eligible.map((entry) => entry.tankId) },
    },
    select: {
      id: true,
      tankId: true,
      levelKg: true,
      note: true,
      photoDataUrl: true,
    },
  });
  const existingByTank = new Map(
    existing.map((row) => [row.tankId, row] as const),
  );

  await prisma.$transaction(async (tx) => {
    for (const entry of eligible) {
      const prior = existingByTank.get(entry.tankId);
      const nextNote =
        entry.note !== undefined ? entry.note : (prior?.note ?? null);
      // Empty string / null photo field means "leave existing" unless explicit clear.
      // Undefined = leave; null = clear; non-empty = set.
      let nextPhoto = prior?.photoDataUrl ?? null;
      if (entry.photoDataUrl !== undefined) {
        if (
          entry.photoDataUrl &&
          !isAllowedImageDataUrl(
            entry.photoDataUrl,
            MAX_TANK_PHOTO_DATA_URL_CHARS,
          )
        ) {
          throw new Error("Photo must be a PNG, JPEG, or WebP image.");
        }
        nextPhoto =
          entry.photoDataUrl && entry.photoDataUrl.length > 0
            ? entry.photoDataUrl
            : prior?.photoDataUrl ?? null;
      }

      const reading = await tx.tankLevelReading.upsert({
        where: {
          tankId_day: { tankId: entry.tankId, day: args.day },
        },
        create: {
          tankId: entry.tankId,
          day: args.day,
          levelKg: entry.levelKg,
          note: nextNote,
          photoDataUrl: nextPhoto,
          recordedById: args.recordedById,
        },
        update: {
          levelKg: entry.levelKg,
          note: nextNote,
          photoDataUrl: nextPhoto,
          recordedById: args.recordedById,
        },
        select: { id: true },
      });

      const levelChanged = !prior || prior.levelKg !== entry.levelKg;
      const noteChanged = (prior?.note ?? null) !== (nextNote ?? null);
      if (levelChanged || noteChanged || !prior) {
        await tx.tankLevelReadingAudit.create({
          data: {
            readingId: reading.id,
            tankId: entry.tankId,
            day: args.day,
            editedById: args.recordedById,
            oldLevelKg: prior?.levelKg ?? null,
            newLevelKg: entry.levelKg,
            oldNote: prior?.note ?? null,
            newNote: nextNote ?? null,
          },
        });
      }
    }
  });

  return { saved: eligible.length };
}

export async function listTankDayAudits(
  day: string,
): Promise<TankLevelAuditRow[]> {
  const prisma = getPrisma();
  if (!prisma) {
    return [];
  }

  await ensureTankLevelsSchemaReady();

  const rows = await prisma.tankLevelReadingAudit.findMany({
    where: { day },
    orderBy: { editedAt: "desc" },
    take: 100,
    select: {
      id: true,
      tankId: true,
      day: true,
      editedAt: true,
      oldLevelKg: true,
      newLevelKg: true,
      oldNote: true,
      newNote: true,
      tank: { select: { code: true } },
      editedBy: { select: { name: true, email: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    tankId: row.tankId,
    tankCode: row.tank.code,
    day: row.day,
    editedAt: row.editedAt,
    editorName: row.editedBy
      ? row.editedBy.name?.trim() || row.editedBy.email
      : null,
    oldLevelKg: row.oldLevelKg,
    newLevelKg: row.newLevelKg,
    oldNote: row.oldNote,
    newNote: row.newNote,
  }));
}

export async function getTankMonthGrid(args: {
  year: number;
  month: number;
}): Promise<TankMonthGrid> {
  const prisma = getPrisma();
  const days = daysInYearMonth(args.year, args.month);
  if (!prisma) {
    return {
      year: args.year,
      month: args.month,
      days,
      tanks: [],
      levels: new Map(),
    };
  }

  await ensureTankLevelsSchemaReady();

  const tanks = await prisma.tank.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    select: { id: true, code: true, product: true },
  });

  const readings = await prisma.tankLevelReading.findMany({
    where: {
      day: { in: days },
      tankId: { in: tanks.map((tank) => tank.id) },
    },
    select: { day: true, tankId: true, levelKg: true },
  });

  const levels = new Map<string, number | null>();
  for (const reading of readings) {
    levels.set(`${reading.day}|${reading.tankId}`, reading.levelKg);
  }

  return {
    year: args.year,
    month: args.month,
    days,
    tanks,
    levels,
  };
}

export function tankMonthGridToCsv(grid: TankMonthGrid): string {
  const levelByDayTank = new Map<string, number | null>();
  for (const day of grid.days) {
    for (const tank of grid.tanks) {
      levelByDayTank.set(
        `${day}|${tank.code}`,
        grid.levels.get(`${day}|${tank.id}`) ?? null,
      );
    }
  }
  return buildTankMonthCsv({
    days: grid.days,
    tanks: grid.tanks,
    levelByDayTank,
  });
}

export async function createTank(args: {
  code: string;
  product: string;
  capacityKg: number;
  lowLimitKg?: number | null;
  highLimitKg?: number | null;
  sortOrder: number;
  isActive: boolean;
}): Promise<TankRecord> {
  const prisma = getPrisma();
  if (!prisma) {
    throw new Error("Database is not configured.");
  }

  await ensureTankLevelsSchemaReady();

  try {
    return await prisma.tank.create({
      data: {
        code: args.code,
        product: args.product,
        capacityKg: args.capacityKg,
        lowLimitKg: args.lowLimitKg ?? null,
        highLimitKg: args.highLimitKg ?? null,
        sortOrder: args.sortOrder,
        isActive: args.isActive,
      },
      select: {
        id: true,
        code: true,
        product: true,
        capacityKg: true,
        lowLimitKg: true,
        highLimitKg: true,
        sortOrder: true,
        isActive: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      /unique|duplicate/i.test(error.message)
    ) {
      throw new Error(`Tank code ${args.code} already exists.`);
    }
    throw error;
  }
}

export async function updateTank(args: {
  tankId: string;
  code: string;
  product: string;
  capacityKg: number;
  lowLimitKg?: number | null;
  highLimitKg?: number | null;
  sortOrder: number;
  isActive: boolean;
}): Promise<TankRecord> {
  const prisma = getPrisma();
  if (!prisma) {
    throw new Error("Database is not configured.");
  }

  await ensureTankLevelsSchemaReady();

  try {
    return await prisma.tank.update({
      where: { id: args.tankId },
      data: {
        code: args.code,
        product: args.product,
        capacityKg: args.capacityKg,
        lowLimitKg: args.lowLimitKg ?? null,
        highLimitKg: args.highLimitKg ?? null,
        sortOrder: args.sortOrder,
        isActive: args.isActive,
      },
      select: {
        id: true,
        code: true,
        product: true,
        capacityKg: true,
        lowLimitKg: true,
        highLimitKg: true,
        sortOrder: true,
        isActive: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      /unique|duplicate/i.test(error.message)
    ) {
      throw new Error(`Tank code ${args.code} already exists.`);
    }
    throw error;
  }
}
