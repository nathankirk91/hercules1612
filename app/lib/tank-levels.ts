export type TankLevelsUserRole = "STANDARD" | "APPROVER" | "ADMIN";

export type DefaultTank = {
  code: string;
  product: string;
  capacityKg: number;
  /** Soft low limit for demo warnings (optional). */
  lowLimitKg?: number | null;
  /** Soft high limit for demo warnings (optional). */
  highLimitKg?: number | null;
  sortOrder: number;
};

/**
 * Built-in bulk tank roster (codes without trailing *).
 * Product labels are prefixed DEMO so seed data is obviously fake.
 */
export const DEFAULT_TANKS: DefaultTank[] = [
  {
    code: "F114",
    product: "DEMO · ZAMA1143",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 10,
  },
  {
    code: "F216A",
    product: "DEMO · GR",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 20,
  },
  {
    code: "F216B",
    product: "DEMO · GR",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 30,
  },
  {
    code: "F501",
    product: "DEMO · H2SO4 - 8Z007",
    capacityKg: 6500,
    lowLimitKg: 650,
    highLimitKg: 5850,
    sortOrder: 40,
  },
  {
    code: "F501A",
    product: "DEMO · 20 XCEL",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 50,
  },
  {
    code: "F501D",
    product: "DEMO · 20 XCEL",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 60,
  },
  {
    code: "F501E",
    product: "DEMO · Poly 973",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 70,
  },
  {
    code: "F502A",
    product: "DEMO · Poly AN04",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 80,
  },
  {
    code: "F501B",
    product: "DEMO · Crep A9925",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 90,
  },
  {
    code: "F512K",
    product: "DEMO · 16 XCEL",
    capacityKg: 80000,
    lowLimitKg: 8000,
    highLimitKg: 72000,
    sortOrder: 100,
  },
  {
    code: "F513K",
    product: "DEMO · 716LX",
    capacityKg: 80000,
    lowLimitKg: 8000,
    highLimitKg: 72000,
    sortOrder: 110,
  },
  {
    code: "T3",
    product: "DEMO · HXKD",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 120,
  },
  {
    code: "T452",
    product: "DEMO · 7397",
    capacityKg: 52000,
    lowLimitKg: 5200,
    highLimitKg: 46800,
    sortOrder: 130,
  },
  {
    code: "T453",
    product: "DEMO · 7397",
    capacityKg: 55000,
    lowLimitKg: 5500,
    highLimitKg: 49500,
    sortOrder: 140,
  },
  {
    code: "T454",
    product: "DEMO · HXHCE",
    capacityKg: 55000,
    lowLimitKg: 5500,
    highLimitKg: 49500,
    sortOrder: 150,
  },
  {
    code: "T455",
    product: "DEMO · HXHCE",
    capacityKg: 55000,
    lowLimitKg: 5500,
    highLimitKg: 49500,
    sortOrder: 160,
  },
  {
    code: "T456",
    product: "DEMO · 7396",
    capacityKg: 105000,
    lowLimitKg: 10500,
    highLimitKg: 94500,
    sortOrder: 170,
  },
  {
    code: "T458",
    product: "DEMO · Alum - 8M533",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 180,
  },
  {
    code: "F112",
    product: "DEMO · Alum - 8M533",
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    sortOrder: 190,
  },
];

/** Jump ≥ this fraction of capacity counts as a "big jump" warning. */
export const BIG_JUMP_CAPACITY_FRACTION = 0.2;

/** Max photo data-URL length (~300 KB base64) for Preview-friendly storage. */
export const MAX_TANK_PHOTO_DATA_URL_CHARS = 400_000;

/** Strip trailing * (and surrounding whitespace) from a tank code. */
export function normalizeTankCode(code: string): string {
  return code.trim().replace(/\*+$/g, "").trim().toUpperCase();
}

export function isOverCapacity(levelKg: number, capacityKg: number): boolean {
  return levelKg > capacityKg;
}

export function overCapacityWarning(
  levelKg: number,
  capacityKg: number,
): string | null {
  if (!isOverCapacity(levelKg, capacityKg)) {
    return null;
  }
  return `Over capacity (${capacityKg.toLocaleString("en-AU")} kg)`;
}

export function lowLimitWarning(
  levelKg: number,
  lowLimitKg: number | null | undefined,
): string | null {
  if (lowLimitKg == null || levelKg >= lowLimitKg) {
    return null;
  }
  return `Below low limit (${lowLimitKg.toLocaleString("en-AU")} kg)`;
}

export function highLimitWarning(
  levelKg: number,
  highLimitKg: number | null | undefined,
): string | null {
  if (highLimitKg == null || levelKg <= highLimitKg) {
    return null;
  }
  return `Above high limit (${highLimitKg.toLocaleString("en-AU")} kg)`;
}

export function bigJumpWarning(
  levelKg: number,
  yesterdayKg: number | null | undefined,
  capacityKg: number,
  fraction: number = BIG_JUMP_CAPACITY_FRACTION,
): string | null {
  if (yesterdayKg == null) {
    return null;
  }
  const delta = Math.abs(levelKg - yesterdayKg);
  const threshold = Math.max(1, Math.round(capacityKg * fraction));
  if (delta < threshold) {
    return null;
  }
  return `Big jump from yesterday (${yesterdayKg.toLocaleString("en-AU")} → ${levelKg.toLocaleString("en-AU")} kg)`;
}

/** Soft warnings for a proposed level (never hard-block submit). */
export function tankLevelWarnings(args: {
  levelKg: number;
  capacityKg: number;
  lowLimitKg?: number | null;
  highLimitKg?: number | null;
  yesterdayKg?: number | null;
}): string[] {
  const warnings: string[] = [];
  const low = lowLimitWarning(args.levelKg, args.lowLimitKg);
  const high = highLimitWarning(args.levelKg, args.highLimitKg);
  const over = overCapacityWarning(args.levelKg, args.capacityKg);
  const jump = bigJumpWarning(
    args.levelKg,
    args.yesterdayKg,
    args.capacityKg,
  );
  if (low) warnings.push(low);
  if (high) warnings.push(high);
  if (over) warnings.push(over);
  if (jump) warnings.push(jump);
  return warnings;
}

/**
 * Warnings to show for one tank on the day form. Before the operator has
 * left the field, server/saved warnings apply; afterwards the entered value
 * is checked with the same rules the action uses.
 */
export function tankLevelDisplayWarnings(args: {
  savedKg: number | null;
  /** Raw Level (kg) value captured on blur; undefined until then. */
  entered?: string;
  actionWarnings?: string[];
  capacityKg: number;
  lowLimitKg?: number | null;
  highLimitKg?: number | null;
  yesterdayKg?: number | null;
}): string[] {
  const limits = {
    capacityKg: args.capacityKg,
    lowLimitKg: args.lowLimitKg,
    highLimitKg: args.highLimitKg,
    yesterdayKg: args.yesterdayKg,
  };
  if (args.entered === undefined) {
    if (args.actionWarnings?.length) {
      return args.actionWarnings;
    }
    return args.savedKg == null
      ? []
      : tankLevelWarnings({ levelKg: args.savedKg, ...limits });
  }
  const raw = args.entered.trim();
  if (raw === "") {
    // Blank levels are skipped on save, so the saved reading stays.
    return args.savedKg == null
      ? []
      : tankLevelWarnings({ levelKg: args.savedKg, ...limits });
  }
  const levelKg = Number(raw);
  if (!Number.isInteger(levelKg) || levelKg < 0) {
    return [];
  }
  return tankLevelWarnings({ levelKg, ...limits });
}

export function canLogTankLevelsToday(_role: TankLevelsUserRole): boolean {
  return true;
}

export function canEditTankLevelsForDay(
  role: TankLevelsUserRole,
  dayYmd: string,
  todayYmd: string,
): boolean {
  if (dayYmd === todayYmd) {
    return true;
  }
  return role === "ADMIN";
}

export function canManageTanks(role: TankLevelsUserRole): boolean {
  return role === "ADMIN";
}

export type TankDaySummaryInput = {
  totalActive: number;
  loggedCount: number;
  lastUpdatedAt: Date | string | null;
};

export function summarizeTankDay(input: TankDaySummaryInput) {
  const missingCount = Math.max(0, input.totalActive - input.loggedCount);
  return {
    totalActive: input.totalActive,
    loggedCount: input.loggedCount,
    missingCount,
    complete:
      input.totalActive > 0 && input.loggedCount >= input.totalActive,
    lastUpdatedAt: input.lastUpdatedAt,
  };
}

/** Previous Melbourne civil day as YYYY-MM-DD (calendar arithmetic). */
export function previousYmd(ymd: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() - 1);
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

/** Parse YYYY-MM to { year, month } or null. */
export function parseYearMonth(
  value: string | null | undefined,
): { year: number; month: number } | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

/** All Melbourne civil days in a calendar month as YYYY-MM-DD. */
export function daysInYearMonth(year: number, month: number): string[] {
  const days: string[] = [];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= lastDay; day += 1) {
    days.push(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    );
  }
  return days;
}

/** Escape a CSV cell (Excel-friendly). */
export function csvEscape(value: string | number | null | undefined): string {
  if (value == null) {
    return "";
  }
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildTankMonthCsv(args: {
  days: string[];
  tanks: Array<{ code: string }>;
  /** Map of `${day}|${tankCode}` → level kg or null. */
  levelByDayTank: Map<string, number | null>;
}): string {
  const header = ["Date", ...args.tanks.map((tank) => tank.code)];
  const lines = [header.map(csvEscape).join(",")];
  for (const day of args.days) {
    const row = [
      day,
      ...args.tanks.map((tank) => {
        const level = args.levelByDayTank.get(`${day}|${tank.code}`);
        return level == null ? "" : String(level);
      }),
    ];
    lines.push(row.map(csvEscape).join(","));
  }
  // BOM helps Excel open UTF-8 CSV correctly.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function operatorDisplayName(user: {
  name?: string | null;
  email: string;
}): string {
  const name = user.name?.trim();
  if (name) {
    return name;
  }
  return user.email;
}
